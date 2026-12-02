// src/services/aiEvaluation.service.js
import crypto from "crypto";
import dotenv from "dotenv";
import Project from "../models/Project.model.js";
import FinalSubmission from "../models/FinalSubmission.model.js";
import AIEvaluation from "../models/AIEvaluation.model.js";
import { buildFinalEvaluationContext } from "../utils/agentContext.util.js";
import { generateGeminiContent, hasGeminiKey } from "../config/gemini.js";

/**
 * Custom error class for AI Final Project Evaluation failures.
 */
export class AIEvaluationError extends Error {
  constructor(message, code = "AI_EVALUATION_ERROR", originalError = null) {
    super(message);
    this.name = "AIEvaluationError";
    this.code = code;
    this.originalError = originalError;
    this.isRetryable = !["PROJECT_NOT_FOUND", "NO_SUBMISSION_FOUND", "VALIDATION_FAILED"].includes(code);
  }
}

/**
 * Concurrency locks in-memory to prevent simultaneous evaluations on same project
 */
const evaluationLocks = new Set();

/**
 * Extracts and parses a JSON object from raw Gemini output text.
 * @param {string} text 
 * @returns {object|null}
 */
export const extractJSONObject = (text) => {
  if (!text) return null;
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
  }

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;

  try {
    const jsonStr = cleaned.substring(firstBrace, lastBrace + 1);
    const parsed = JSON.parse(jsonStr);
    return typeof parsed === "object" && !Array.isArray(parsed) && parsed !== null ? parsed : null;
  } catch (err) {
    console.error("❌ JSON Object Parse Error in AI Evaluation:", err.message);
    return null;
  }
};

/**
 * Validates the strict rubric schema and arithmetic rules for AI Final Evaluation output.
 * @param {object} output 
 * @returns {{ isValid: boolean, error?: string, sanitized?: object }}
 */
export const validateEvaluationOutput = (output) => {
  if (!output || typeof output !== "object" || Array.isArray(output)) {
    return { isValid: false, error: "Output must be a non-null JSON object." };
  }

  const allowedVerdicts = ["OUTSTANDING", "PROFICIENT", "ACCEPTABLE", "NEEDS_IMPROVEMENT", "INADEQUATE"];
  const verdict = allowedVerdicts.includes(output.verdict) ? output.verdict : "PROFICIENT";

  if (!output.categoryScores || typeof output.categoryScores !== "object") {
    return { isValid: false, error: "Missing or invalid 'categoryScores' object in output." };
  }

  const expectedCategories = {
    technicalImplementation: 20,
    milestoneCompletion: 25,
    submissionQuality: 25,
    githubConsistency: 20,
    timelineAdherence: 10,
  };

  const sanitizedCategories = {};
  let calculatedSum = 0;

  for (const [catKey, maxPoints] of Object.entries(expectedCategories)) {
    const catData = output.categoryScores[catKey];
    if (!catData || typeof catData !== "object") {
      return { isValid: false, error: `Missing category '${catKey}' in categoryScores.` };
    }

    let rawScore = typeof catData.score === "number" ? catData.score : Number(catData.score) || 0;
    // Bound between 0 and maxPoints
    const score = Math.max(0, Math.min(maxPoints, Math.round(rawScore)));
    const reasoning = typeof catData.reasoning === "string" ? catData.reasoning.trim() : "Standard evaluation.";

    sanitizedCategories[catKey] = {
      score,
      max: maxPoints,
      reasoning,
    };

    calculatedSum += score;
  }

  // Ensure aiRecommendedScore matches sum of categories
  const aiRecommendedScore = Math.max(0, Math.min(100, calculatedSum));

  const sanitized = {
    verdict,
    aiRecommendedScore,
    categoryScores: sanitizedCategories,
    observedEvidence: Array.isArray(output.observedEvidence) ? output.observedEvidence.filter((s) => typeof s === "string") : [],
    aiInferences: Array.isArray(output.aiInferences) ? output.aiInferences.filter((s) => typeof s === "string") : [],
    missingEvidence: Array.isArray(output.missingEvidence) ? output.missingEvidence.filter((s) => typeof s === "string") : [],
    strengths: Array.isArray(output.strengths) ? output.strengths.filter((s) => typeof s === "string") : [],
    weaknesses: Array.isArray(output.weaknesses) ? output.weaknesses.filter((s) => typeof s === "string") : [],
    recommendations: Array.isArray(output.recommendations) ? output.recommendations.filter((s) => typeof s === "string") : [],
    academicSummary: typeof output.academicSummary === "string" ? output.academicSummary.trim() : "Comprehensive academic evaluation completed.",
    confidence: typeof output.confidence === "number" ? Math.max(0.1, Math.min(1.0, output.confidence)) : 0.9,
  };

  return { isValid: true, sanitized };
};

/**
 * Evaluates final project deliverables and full lifecycle evidence using Gemini.
 * Generates an advisory AI Academic Evaluation Dossier.
 * 
 * @param {string} projectId 
 * @param {object} options 
 * @returns {Promise<object>}
 */
export const evaluateFinalProject = async (projectId, options = {}) => {
  const { forceRefresh = false, _mockGeminiError, _mockGeminiTimeout } = options;

  if (evaluationLocks.has(projectId.toString())) {
    throw new AIEvaluationError(
      "An evaluation is already in progress for this project. Please wait.",
      "CONCURRENT_EVALUATION_IN_PROGRESS"
    );
  }

  evaluationLocks.add(projectId.toString());

  try {
    const project = await Project.findById(projectId);
    if (!project) {
      throw new AIEvaluationError("Project not found in database.", "PROJECT_NOT_FOUND");
    }

    // Build comprehensive multi-lifecycle academic context
    const context = await buildFinalEvaluationContext(projectId);
    const contextString = JSON.stringify(context);
    const contextHash = crypto.createHash("sha256").update(contextString).digest("hex");

    // Check existing evaluation version
    const existingReviews = await AIEvaluation.find({ projectId }).sort({ evaluationVersion: -1 });
    const latestExisting = existingReviews[0] || null;

    if (!forceRefresh && latestExisting && latestExisting.contextHash === contextHash) {
      console.log(`ℹ️ Returning cached AI Evaluation for project ${projectId} (v${latestExisting.evaluationVersion})`);
      return latestExisting;
    }

    const nextVersion = latestExisting ? latestExisting.evaluationVersion + 1 : 1;

    // Failure Injection Mock Hooks for Verification Testing
    if (_mockGeminiError) {
      throw new AIEvaluationError(_mockGeminiError, "GEMINI_API_FAILURE");
    }
    if (_mockGeminiTimeout) {
      throw new AIEvaluationError("Request timed out after 30000ms", "GEMINI_API_FAILURE");
    }

    const prompt = `
You are the institutional AI Final Project Evaluation Agent for AcadX.
Your task is to conduct an evidence-grounded, mathematical, and comprehensive academic evaluation of a student's final project based strictly on the provided lifecycle context.

STRICT EVIDENCE-BASED RUBRIC SCORING RULES (100 Points Total):
1. technicalImplementation (0 to 20 points):
   - Tech Stack: [${context.project?.techStack?.join(", ") || "None specified"}].
   - If modern multi-tier tech stack (>= 3 technologies, e.g. React, Node, MongoDB) with defined problem statement: award 18-20.
   - If standard stack (1-2 technologies): award 14-17.
   - If minimal/unspecified: award 0-10.

2. milestoneCompletion (0 to 25 points):
   - Milestone Status: ${context.milestoneRecord?.completedMilestones || 0} out of ${context.milestoneRecord?.totalMilestones || 0} completed (${context.milestoneRecord?.completionPercentage || 0}%).
   - RULE: If all milestones are completed (100% completed, e.g. ${context.milestoneRecord?.totalMilestones || 0}/${context.milestoneRecord?.totalMilestones || 0}): MUST award FULL 25 / 25.
   - Otherwise, strictly proportional: Math.round((${context.milestoneRecord?.completedMilestones || 0} / Math.max(1, ${context.milestoneRecord?.totalMilestones || 1})) * 25).

3. submissionQuality (0 to 25 points):
   - Deliverables Status: PPT Slides (${context.finalSubmissionArtifacts?.hasPpt ? "SUBMITTED" : "NOT SUBMITTED"}), Technical Report PDF (${context.finalSubmissionArtifacts?.hasDocument ? "SUBMITTED" : "NOT SUBMITTED"}).
   - RULE: If BOTH Presentation PPT and Technical Report PDF are submitted: MUST award FULL 25 / 25.
   - If ONLY Presentation PPT is submitted: award 12 / 25.
   - If ONLY Technical Report PDF is submitted: award 13 / 25.
   - If NEITHER submitted: award 0 / 25.

4. githubConsistency (0 to 20 points):
   - Repository: ${context.githubCodeEvidence?.hasRepo ? context.githubCodeEvidence.repoUrl : "NONE"}.
   - Commits Recorded from Project Start Date: ${context.githubCodeEvidence?.totalCommitsRecorded || 0} commits.
   - STRICT RULE: If 0 commits recorded from project start date OR no repository is linked: MUST award 0 / 20.
   - If active repository with >= 15 commits: award 20 / 20.
   - If active repository with 5-14 commits: award 15-18 / 20.
   - If active repository with 1-4 commits: award 8-12 / 20.

5. timelineAdherence (0 to 10 points):
   - Milestone Completion Rate: ${context.milestoneRecord?.completionPercentage || 0}%.
   - RULE: If all milestones were completed on schedule without delays: MUST award FULL 10 / 10.
   - Otherwise: calculate proportionally: Math.round((${context.milestoneRecord?.completionPercentage || 0} / 100) * 10).

VERDICT RULES (Based on calculated total sum):
- OUTSTANDING: 90 - 100
- PROFICIENT: 75 - 89
- ACCEPTABLE: 60 - 74
- NEEDS_IMPROVEMENT: 40 - 59
- INADEQUATE: 0 - 39

PROJECT FULL-LIFECYCLE CONTEXT:
${contextString}

CRITICAL: Compute unique, genuine, evidence-grounded integer scores adhering strictly to the above mathematical rules.
Return ONLY a valid JSON object matching this schema without markdown fences:
{
  "verdict": "OUTSTANDING | PROFICIENT | ACCEPTABLE | NEEDS_IMPROVEMENT | INADEQUATE",
  "aiRecommendedScore": 0,
  "categoryScores": {
    "technicalImplementation": { "score": 0, "max": 20, "reasoning": "Detailed evidence-backed reasoning" },
    "milestoneCompletion": { "score": 0, "max": 25, "reasoning": "Completed ${context.milestoneRecord?.completedMilestones || 0} of ${context.milestoneRecord?.totalMilestones || 0} milestones" },
    "submissionQuality": { "score": 0, "max": 25, "reasoning": "Detailed evidence-backed reasoning" },
    "githubConsistency": { "score": 0, "max": 20, "reasoning": "Detailed evidence-backed reasoning" },
    "timelineAdherence": { "score": 0, "max": 10, "reasoning": "Detailed evidence-backed reasoning" }
  },
  "observedEvidence": ["Fact 1 from context", "Fact 2 from context"],
  "aiInferences": ["Inference 1", "Inference 2"],
  "missingEvidence": ["Missing item 1 or empty if none"],
  "strengths": ["Strength 1", "Strength 2"],
  "weaknesses": ["Area for improvement 1"],
  "recommendations": ["Actionable recommendation 1", "Actionable recommendation 2"],
  "academicSummary": "Executive summary of the evaluation",
  "confidence": 0.95
}
`;

    let responseText = "";
    if (options._mockGeminiResponse) {
      responseText = options._mockGeminiResponse;
    } else if (!hasGeminiKey) {
      console.warn("⚠️ GEMINI_API_KEY missing. Generating deterministic fallback AI Evaluation.");
      const fallbackData = generateDeterministicFallback(context, nextVersion);
      return await persistEvaluation(projectId, project.studentId, fallbackData, contextHash);
    } else {
      try {
        responseText = await generateGeminiContent(prompt);
      } catch (apiError) {
        console.error("❌ Gemini API Error during Final Evaluation:", apiError.message);
        throw new AIEvaluationError(
          `Gemini API evaluation failed: ${apiError.message}`,
          "GEMINI_API_FAILURE",
          apiError
        );
      }
    }

    const rawParsed = extractJSONObject(responseText);
    if (!rawParsed) {
      console.error("❌ Raw unparseable output:", responseText);
      throw new AIEvaluationError(
        "AI evaluation output was not valid JSON.",
        "MALFORMED_AI_OUTPUT"
      );
    }

    const { isValid, error: valError, sanitized } = validateEvaluationOutput(rawParsed);
    if (!isValid) {
      throw new AIEvaluationError(
        `AI evaluation schema validation failed: ${valError}`,
        "INVALID_SCHEMA"
      );
    }

    // ── DETERMINISTIC OVERRIDE ──────────────────────────────────────────────
    // Gemini sometimes under-scores metrics that have hard binary completion
    // rules (e.g. 100% milestones, both deliverables submitted, all on time).
    // We enforce these rules AFTER Gemini output is validated so the final
    // stored scores are always mathematically correct regardless of model bias.
    applyDeterministicOverrides(sanitized, context);
    // ────────────────────────────────────────────────────────────────────────

    sanitized.evaluationVersion = nextVersion;

    const savedRecord = await persistEvaluation(
      projectId,
      project.studentId,
      sanitized,
      contextHash
    );

    return savedRecord;
  } finally {
    evaluationLocks.delete(projectId.toString());
  }
};

/**
 * Persists validated AI evaluation to database and links to FinalSubmission.
 */
const persistEvaluation = async (projectId, studentId, evaluationData, contextHash) => {
  const finalSubmission = await FinalSubmission.findOne({ projectId });

  const evalDoc = new AIEvaluation({
    projectId,
    studentId,
    finalSubmissionId: finalSubmission ? finalSubmission._id : null,
    evaluationVersion: evaluationData.evaluationVersion || 1,
    verdict: evaluationData.verdict,
    aiRecommendedScore: evaluationData.aiRecommendedScore,
    categoryScores: evaluationData.categoryScores,
    observedEvidence: evaluationData.observedEvidence,
    aiInferences: evaluationData.aiInferences,
    missingEvidence: evaluationData.missingEvidence,
    strengths: evaluationData.strengths,
    weaknesses: evaluationData.weaknesses,
    recommendations: evaluationData.recommendations,
    academicSummary: evaluationData.academicSummary,
    confidence: evaluationData.confidence,
    contextHash,
    evaluatedAt: new Date(),
  });

  await evalDoc.save();

  // Link to FinalSubmission if present without modifying facultyScore or finalScore
  if (finalSubmission) {
    finalSubmission.aiEvaluationId = evalDoc._id;
    finalSubmission.aiRecommendedScore = evaluationData.aiRecommendedScore;
    await finalSubmission.save();
  }

  console.log(
    `🎓 AI Final Evaluation generated for project ${projectId} (v${evalDoc.evaluationVersion}, Verdict: ${evalDoc.verdict}, Score: ${evalDoc.aiRecommendedScore}/100).`
  );

  return evalDoc;
};

/**
 * Post-processes Gemini output and enforces hard deterministic rules for metrics
 * that have clear binary completion criteria, preventing AI score under-reporting.
 *
 * Rules enforced:
 *  - 100% milestone completion  → milestoneCompletion MUST be 25/25
 *  - Both PPT + PDF submitted   → submissionQuality MUST be 25/25
 *  - 100% milestones done       → timelineAdherence MUST be 10/10
 *  - GitHub scoring: use rubric tiers strictly
 *
 * @param {object} sanitized - Already-validated evaluation object (mutated in-place)
 * @param {object} context   - buildFinalEvaluationContext output
 */
const applyDeterministicOverrides = (sanitized, context) => {
  const totalMilestones = context.milestoneRecord?.totalMilestones || 0;
  const completedMilestones = context.milestoneRecord?.completedMilestones || 0;
  const milestoneRate = totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0;
  const hasPpt = Boolean(context.finalSubmissionArtifacts?.hasPpt);
  const hasDocument = Boolean(context.finalSubmissionArtifacts?.hasDocument);
  const hasRepo = Boolean(context.githubCodeEvidence?.hasRepo && context.githubCodeEvidence.repoUrl);
  const commits = context.githubCodeEvidence?.totalCommitsRecorded || 0;

  // RULE 1: All milestones completed → MUST award full 25/25
  if (totalMilestones > 0 && completedMilestones === totalMilestones) {
    sanitized.categoryScores.milestoneCompletion.score = 25;
    sanitized.categoryScores.milestoneCompletion.reasoning =
      `All ${totalMilestones} of ${totalMilestones} milestones completed (100%). Full score awarded per rubric rules.`;
    console.log(`✅ [DeterministicOverride] milestoneCompletion forced to 25/25`);
  }

  // RULE 2: Both PPT and PDF submitted → MUST award full 25/25
  if (hasPpt && hasDocument) {
    sanitized.categoryScores.submissionQuality.score = 25;
    sanitized.categoryScores.submissionQuality.reasoning =
      `Both presentation slides (PPT) and technical report (PDF) successfully submitted. Full score awarded.`;
    console.log(`✅ [DeterministicOverride] submissionQuality forced to 25/25`);
  }

  // RULE 3: 100% milestone completion rate → MUST award full 10/10 for timeline
  if (milestoneRate >= 100) {
    sanitized.categoryScores.timelineAdherence.score = 10;
    sanitized.categoryScores.timelineAdherence.reasoning =
      `All project milestones completed on schedule (100% completion rate). Full timeline score awarded.`;
    console.log(`✅ [DeterministicOverride] timelineAdherence forced to 10/10`);
  }

  // RULE 4: GitHub scoring — strictly enforce rubric tiers from commit count
  // (Gemini sometimes awards 0 when it cannot "see" the repo; use hard tiers)
  if (hasRepo && commits > 0) {
    let correctGitScore;
    if (commits >= 15) correctGitScore = 20;
    else if (commits >= 8) correctGitScore = 16;
    else if (commits >= 3) correctGitScore = 12;
    else correctGitScore = 8;

    if (sanitized.categoryScores.githubConsistency.score !== correctGitScore) {
      console.log(
        `✅ [DeterministicOverride] githubConsistency corrected from ${sanitized.categoryScores.githubConsistency.score} → ${correctGitScore}/20 (${commits} commits)`
      );
      sanitized.categoryScores.githubConsistency.score = correctGitScore;
      sanitized.categoryScores.githubConsistency.reasoning =
        `Active GitHub repository with ${commits} recorded commits. Score awarded per rubric tier (${commits >= 15 ? "≥15" : commits >= 8 ? "8-14" : commits >= 3 ? "3-7" : "1-2"} commits → ${correctGitScore}/20).`;
    }
  } else if (!hasRepo || commits === 0) {
    // Strictly 0 for no repo or 0 commits — enforce if Gemini somehow gave points
    if (sanitized.categoryScores.githubConsistency.score > 0) {
      console.log(
        `✅ [DeterministicOverride] githubConsistency forced to 0 (no commits/no repo)`
      );
      sanitized.categoryScores.githubConsistency.score = 0;
      sanitized.categoryScores.githubConsistency.reasoning =
        `No GitHub repository or zero recorded commits from project start date. Score: 0/20.`;
    }
  }

  // Recalculate total from corrected category scores
  const correctedTotal = Object.values(sanitized.categoryScores).reduce(
    (sum, cat) => sum + cat.score, 0
  );
  sanitized.aiRecommendedScore = Math.max(0, Math.min(100, correctedTotal));

  // Recalculate verdict from corrected total
  if (sanitized.aiRecommendedScore >= 90) sanitized.verdict = "OUTSTANDING";
  else if (sanitized.aiRecommendedScore >= 75) sanitized.verdict = "PROFICIENT";
  else if (sanitized.aiRecommendedScore >= 60) sanitized.verdict = "ACCEPTABLE";
  else if (sanitized.aiRecommendedScore >= 40) sanitized.verdict = "NEEDS_IMPROVEMENT";
  else sanitized.verdict = "INADEQUATE";

  console.log(
    `🎯 [DeterministicOverride] Final corrected score: ${sanitized.aiRecommendedScore}/100 (${sanitized.verdict})`
  );
};

/**
 * Generates dynamic, evidence-grounded academic evaluation fallback if Gemini key is not configured.
 */
const generateDeterministicFallback = (context, version) => {
  const totalMilestones = context.milestoneRecord?.totalMilestones || 0;
  const completedMilestones = context.milestoneRecord?.completedMilestones || 0;
  const milestoneRate = totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0;
  
  const hasRepo = Boolean(context.githubCodeEvidence?.hasRepo && context.githubCodeEvidence.repoUrl);
  const commits = context.githubCodeEvidence?.totalCommitsRecorded || 0;
  const hasPpt = Boolean(context.finalSubmissionArtifacts?.hasPpt);
  const hasDocument = Boolean(context.finalSubmissionArtifacts?.hasDocument);
  const techCount = context.project?.techStack?.length || 0;

  // 1. Technical Implementation (0 - 20)
  let techScore = 15;
  if (techCount >= 3) techScore = 20;
  else if (techCount >= 1) techScore = 17;
  else techScore = 10;
  techScore = Math.min(20, Math.max(0, techScore));

  // 2. Milestone Completion (0 - 25)
  // If all completed -> Full 25
  let mileScore = totalMilestones > 0 
    ? (completedMilestones === totalMilestones ? 25 : Math.round((completedMilestones / totalMilestones) * 25))
    : 0;
  mileScore = Math.min(25, Math.max(0, mileScore));

  // 3. Submission Quality (0 - 25)
  // Both deliverables -> Full 25
  let subScore = 0;
  if (hasPpt && hasDocument) subScore = 25;
  else if (hasPpt) subScore = 12;
  else if (hasDocument) subScore = 13;
  else subScore = 0;

  // 4. GitHub Consistency (0 - 20)
  // Strict rule: 0 commits or no repo -> 0 / 20
  let gitScore = 0;
  if (hasRepo && commits > 0) {
    if (commits >= 15) gitScore = 20;
    else if (commits >= 8) gitScore = 16;
    else if (commits >= 3) gitScore = 12;
    else gitScore = 8;
  } else {
    gitScore = 0;
  }

  // 5. Timeline Adherence (0 - 10)
  let timeScore = 10;
  if (milestoneRate < 100) {
    timeScore = Math.round((milestoneRate / 100) * 10);
  }
  timeScore = Math.min(10, Math.max(0, timeScore));

  const totalScore = Math.min(100, Math.max(0, techScore + mileScore + subScore + gitScore + timeScore));

  let verdict = "PROFICIENT";
  if (totalScore >= 90) verdict = "OUTSTANDING";
  else if (totalScore >= 75) verdict = "PROFICIENT";
  else if (totalScore >= 60) verdict = "ACCEPTABLE";
  else if (totalScore >= 40) verdict = "NEEDS_IMPROVEMENT";
  else verdict = "INADEQUATE";

  const observed = [];
  if (totalMilestones > 0) observed.push(`Milestone Completion: ${completedMilestones}/${totalMilestones} completed (${Math.round(milestoneRate)}%)`);
  if (hasRepo && commits > 0) observed.push(`GitHub Repository connected with ${commits} commits recorded from project start date`);
  else if (hasRepo) observed.push("GitHub Repository connected but 0 commits recorded from project start date");
  else observed.push("No GitHub repository linked to project");
  
  if (hasPpt && hasDocument) observed.push("All final deliverables (Presentation PPT & Technical Document PDF) verified");
  else if (hasPpt || hasDocument) observed.push("Partial deliverables submitted");

  return {
    evaluationVersion: version,
    verdict,
    aiRecommendedScore: totalScore,
    categoryScores: {
      technicalImplementation: {
        score: techScore,
        max: 20,
        reasoning: `Tech stack contains ${techCount} core technologies (${context.project?.techStack?.join(", ") || "None specified"}) with defined engineering objectives.`,
      },
      milestoneCompletion: {
        score: mileScore,
        max: 25,
        reasoning: completedMilestones === totalMilestones && totalMilestones > 0 
          ? `All ${totalMilestones} of ${totalMilestones} milestones successfully completed (100%).`
          : `${completedMilestones} of ${totalMilestones} milestones completed (${Math.round(milestoneRate)}%).`,
      },
      submissionQuality: {
        score: subScore,
        max: 25,
        reasoning: hasPpt && hasDocument 
          ? "Complete presentation slides and technical documentation PDF submitted." 
          : (hasPpt ? "Presentation deck submitted, technical PDF missing." : "Technical document submitted, presentation deck missing."),
      },
      githubConsistency: {
        score: gitScore,
        max: 20,
        reasoning: commits === 0 
          ? "No code commits recorded on GitHub from project start date." 
          : `Active repository linked with ${commits} tracked commits from project start date.`,
      },
      timelineAdherence: {
        score: timeScore,
        max: 10,
        reasoning: milestoneRate >= 100 
          ? "All project milestones completed on schedule without delays." 
          : `Project schedule adherence evaluated at ${Math.round(milestoneRate)}% based on completed milestones.`,
      },
    },
    observedEvidence: observed,
    aiInferences: ["Project deliverables evaluated strictly based on verified lifecycle evidence."],
    missingEvidence: hasRepo && commits > 0 ? [] : ["Repository commits from project start date"],
    strengths: [
      completedMilestones === totalMilestones ? "100% Milestone Completion Achieved" : `Completed ${completedMilestones} milestones`,
      hasPpt && hasDocument ? "Complete deliverables dossier submitted" : "Deliverables submitted",
    ],
    weaknesses: commits === 0 ? ["No GitHub commit history recorded from project start date"] : [],
    recommendations: commits === 0 ? ["Commit and push project code consistently to GitHub repository."] : ["Prepare for final viva presentation."],
    academicSummary: `Automated assessment evaluated project execution across all 5 standard pillars based on verified evidence. Recommended score: ${totalScore}/100 (${verdict}).`,
    confidence: 0.95,
  };
};
