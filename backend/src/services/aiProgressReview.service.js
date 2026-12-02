// src/services/aiProgressReview.service.js
import crypto from "crypto";
import dotenv from "dotenv";
import Project from "../models/Project.model.js";
import AIProgressReview from "../models/AIProgressReview.model.js";
import { PROJECT_STATUS } from "../constants/projectStatus.js";
import { buildProgressMonitoringContext } from "../utils/agentContext.util.js";
import { generateGeminiContent, hasGeminiKey } from "../config/gemini.js";

/**
 * Custom error class for AI Progress Monitoring Agent failures.
 */
export class AIProgressReviewError extends Error {
  constructor(message, code = "AI_PROGRESS_ERROR", originalError = null) {
    super(message);
    this.name = "AIProgressReviewError";
    this.code = code;
    this.originalError = originalError;
    this.isRetryable = !["PROJECT_NOT_FOUND", "PROJECT_NOT_ACTIVE", "VALIDATION_FAILED"].includes(code);
  }
}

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
    console.error("❌ JSON Object Parse Error in AI Progress Review:", err.message);
    return null;
  }
};

/**
 * Validates the strict schema and rules for AI Progress Review output.
 * Rejects any unsupported final score fields or invalid status/structure.
 * 
 * @param {object} output 
 * @returns {{ isValid: boolean, error?: string }}
 */
export const validateProgressReviewOutput = (output) => {
  if (!output || typeof output !== "object" || Array.isArray(output)) {
    return { isValid: false, error: "Output must be a non-null JSON object." };
  }

  // 1. FORBIDDEN FINAL EVALUATION FIELDS
  const forbiddenFields = [
    "aiRecommendedScore",
    "facultyScore",
    "finalScore",
    "finalGrade",
    "grade",
    "evaluationRubric",
    "rubricBreakdown",
  ];
  for (const field of forbiddenFields) {
    if (field in output) {
      return { isValid: false, error: `Forbidden field '${field}' found in progress review output.` };
    }
  }

  // 2. REQUIRED OVERALL STATUS
  const validStatuses = ["ON_TRACK", "AT_RISK", "DELAYED", "INSUFFICIENT_EVIDENCE"];
  if (!output.overallStatus || !validStatuses.includes(output.overallStatus)) {
    return { isValid: false, error: `Invalid or missing overallStatus: '${output.overallStatus}'. Must be one of ${validStatuses.join(", ")}.` };
  }

  // 3. PROGRESS ASSESSMENT SUMMARY & CONFIDENCE
  if (!output.progressAssessment || typeof output.progressAssessment !== "object") {
    return { isValid: false, error: "Missing progressAssessment object." };
  }
  if (!output.progressAssessment.summary || typeof output.progressAssessment.summary !== "string" || output.progressAssessment.summary.trim().length < 15) {
    return { isValid: false, error: "progressAssessment.summary must be a descriptive string of at least 15 characters." };
  }
  if (typeof output.progressAssessment.confidence !== "number" || output.progressAssessment.confidence < 0 || output.progressAssessment.confidence > 1) {
    return { isValid: false, error: "progressAssessment.confidence must be a number between 0.0 and 1.0." };
  }

  // 4. FACT VS INFERENCE ARRAYS
  if (!Array.isArray(output.observedEvidence) || output.observedEvidence.length === 0) {
    return { isValid: false, error: "observedEvidence must be a non-empty array of verified facts." };
  }
  if (!Array.isArray(output.inferences) || output.inferences.length === 0) {
    return { isValid: false, error: "inferences must be a non-empty array of derived conclusions." };
  }
  if (!Array.isArray(output.missingEvidence)) {
    return { isValid: false, error: "missingEvidence must be an array." };
  }

  // 5. RISKS & RECOMMENDATIONS
  if (!Array.isArray(output.risks)) {
    return { isValid: false, error: "risks must be an array." };
  }
  if (!Array.isArray(output.recommendations) || output.recommendations.length === 0) {
    return { isValid: false, error: "recommendations must be a non-empty array of actionable next steps." };
  }

  // 6. DETAILED ANALYSES OBJECTS
  if (!output.taskAnalysis || typeof output.taskAnalysis !== "object") {
    return { isValid: false, error: "taskAnalysis must be a valid object." };
  }
  if (!output.submissionAnalysis || typeof output.submissionAnalysis !== "object") {
    return { isValid: false, error: "submissionAnalysis must be a valid object." };
  }
  if (!output.githubActivity || typeof output.githubActivity !== "object") {
    return { isValid: false, error: "githubActivity must be a valid object." };
  }

  return { isValid: true };
};

/**
 * Computes a deterministic hash of the progress monitoring context.
 * Used for duplicate and concurrency race condition prevention.
 * 
 * @param {object} context 
 * @returns {string}
 */
export const computeContextHash = (context) => {
  const normalized = {
    projectId: context.project?.id,
    milestonesCompleted: context.milestonesSummary?.completed,
    milestonesTotal: context.milestonesSummary?.total,
    tasksCompleted: context.tasksSummary?.completed,
    tasksTotal: context.tasksSummary?.total,
    submissionsCount: context.weeklySubmissions?.length,
    commitsCount: context.githubEvidence?.totalCommitsIn30Days,
    healthScore: context.project?.currentHealthScore,
  };
  return crypto.createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
};

/**
 * Evaluates the ongoing progress of an active project using multiple verified evidence sources.
 * 
 * @param {string} projectId 
 * @param {object} options { forceRefresh: boolean }
 * @returns {Promise<object>} Persisted AIProgressReview document
 */
export const evaluateProjectProgress = async (projectId, options = {}) => {
  const { forceRefresh = false } = options;

  // 1. Fetch Project and check status
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AIProgressReviewError("Project not found.", "PROJECT_NOT_FOUND");
  }

  const eligibleStatuses = [
    PROJECT_STATUS.FACULTY_APPROVED,
    "faculty_approved",
    PROJECT_STATUS.SUITABLE_FOR_FACULTY,
    "suitable_for_faculty",
    PROJECT_STATUS.FACULTY_REVIEW,
    "faculty_review",
    PROJECT_STATUS.MILESTONES_GENERATED,
    "milestones_generated",
    PROJECT_STATUS.IN_PROGRESS,
    "in_progress",
    PROJECT_STATUS.ACTIVE,
    "active",
    PROJECT_STATUS.COMPLETED,
    "completed",
    PROJECT_STATUS.FINAL_SUBMITTED,
    "final_submitted",
    PROJECT_STATUS.DRAFT,
    "draft",
  ];

  if (!eligibleStatuses.includes(project.status)) {
    throw new AIProgressReviewError(
      `Progress monitoring is only available for active projects. Current status: '${project.status}'.`,
      "PROJECT_NOT_ACTIVE"
    );
  }

  // 2. Build multi-source factual evidence context
  const context = await buildProgressMonitoringContext(projectId);
  const contextHash = computeContextHash(context);

  // 3. Check for recent cached / duplicate review (Idempotency Guard)
  if (!forceRefresh) {
    const recentReview = await AIProgressReview.findOne({
      projectId,
      contextHash,
    }).sort({ reviewVersion: -1 });

    if (recentReview) {
      console.log(`ℹ️ Project ${projectId} already has an up-to-date AI progress review (v${recentReview.reviewVersion}). Returning cached review.`);
      return recentReview;
    }
  }

  // 4. Ensure Gemini API Key is available
  if (!hasGeminiKey) {
    throw new AIProgressReviewError(
      "Gemini API key is not configured in backend environment.",
      "GEMINI_CONFIG_ERROR"
    );
  }

  // 5. Formulate strict Gemini system prompt
  const systemInstruction = `You are the AcadX Senior AI Project Progress Monitoring Agent.
Your task is to analyze the ongoing progress of an engineering project using multiple verified evidence sources.

CORE DIRECTIVES & SAFETY RULES:
1. USE ONLY SUPPLIED EVIDENCE: Base every observation and conclusion exclusively on the provided factual context. Never invent data, technologies, or milestones.
2. STRICT SEPARATION OF FACT VS INFERENCE:
   - "observedEvidence": Direct facts recorded in the database (e.g. "Milestone 2 was marked completed on 2026-09-12", "5 out of 8 tasks completed").
   - "inferences": Derived conclusions (e.g. "The project is currently experiencing minor schedule delay due to pending backend tasks").
   - "missingEvidence": Missing or unconnected data sources (e.g. "No GitHub repository connected", "No weekly demo videos uploaded yet").
3. GITHUB SAFETY RULE:
   - GitHub metrics (commits, PRs, issues) represent ACTIVITY EVIDENCE ONLY.
   - You MAY state: "Repository recorded 15 commits over the past 30 days."
   - You MUST NEVER make claims about code quality, correctness, architecture elegance, runtime performance, or maintainability based solely on commit/PR counts.
4. NO FINAL ACADEMIC SCORE:
   - DO NOT output any final scores, 100-point grades, or fields named "aiRecommendedScore", "facultyScore", or "finalScore".
   - This is an ongoing progress health assessment, not a final grading evaluation.
5. PREVENT RELIANCE ON Project.progress ALONE:
   - Synthesize milestones adherence, task velocity, weekly submission evidence, and roadblocks alongside progress percentages.
6. OUTPUT FORMAT:
   - Return STRICT, VALID JSON ONLY. Do not enclose in markdown code blocks if possible, or provide valid JSON that can be parsed.`;

  const prompt = `Evaluate the following multi-source project evidence and return a structured progress monitoring assessment in strict JSON.

PROJECT CONTEXT:
${JSON.stringify(context, null, 2)}

REQUIRED JSON OUTPUT SCHEMA:
{
  "overallStatus": "ON_TRACK" | "AT_RISK" | "DELAYED" | "INSUFFICIENT_EVIDENCE",
  "progressAssessment": {
    "summary": "<Concise 2-3 sentence executive progress summary based on evidence>",
    "confidence": <Float between 0.0 and 1.0>
  },
  "observedEvidence": [
    "<Factual observation 1 verified directly from context>",
    "<Factual observation 2 verified directly from context>"
  ],
  "inferences": [
    "<AI derived conclusion 1 with clear rationale>",
    "<AI derived conclusion 2 with clear rationale>"
  ],
  "missingEvidence": [
    "<Explicitly identified missing evidence source 1, if any>"
  ],
  "milestoneAnalysis": [
    {
      "milestoneId": "<Milestone ID>",
      "weekNumber": <Number>,
      "title": "<Milestone Title>",
      "status": "<todo | in_progress | completed>",
      "scheduleStatus": "<ON_TIME | DELAYED | PENDING | OVERDUE>",
      "observations": "<Observations regarding this milestone's progress>"
    }
  ],
  "taskAnalysis": {
    "totalTasks": <Number>,
    "completedTasks": <Number>,
    "pendingTasks": <Number>,
    "completionRate": <Number percentage 0-100>,
    "observations": "<Analysis of task completion velocity and priority distribution>"
  },
  "submissionAnalysis": {
    "totalSubmissions": <Number>,
    "observations": "<Analysis of weekly demo links, document links, and faculty feedback>"
  },
  "githubActivity": {
    "status": "<AVAILABLE | NOT_CONNECTED | NO_RECENT_ACTIVITY>",
    "commitsCount": <Number>,
    "prsCount": <Number>,
    "issuesCount": <Number>,
    "activitySummary": "<Factual telemetry summary strictly without unsupported code quality claims>"
  },
  "risks": [
    "<Identified technical or timeline risk 1>",
    "<Identified technical or timeline risk 2>"
  ],
  "recommendations": [
    "<Actionable next step recommendation 1 for student and faculty mentor>",
    "<Actionable next step recommendation 2 for student and faculty mentor>"
  ],
  "confidence": <Float between 0.0 and 1.0>
}`;

  let rawResponseText = "";
  try {
    if (options._mockGeminiError) {
      throw new Error(options._mockGeminiError);
    }
    if (options._mockGeminiTimeout) {
      throw new Error("Request timed out after 30000ms");
    }

    rawResponseText = await generateGeminiContent(`${systemInstruction}\n\n${prompt}`, {
      modelConfig: {
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 8192,
        }
      }
    });
  } catch (apiErr) {
    console.error("❌ Gemini API Error during Progress Review:", apiErr.message);
    throw new AIProgressReviewError(
      `Gemini AI processing failed: ${apiErr.message}`,
      "GEMINI_API_FAILURE",
      apiErr
    );
  }

  // 6. Parse JSON Object
  const parsedJson = extractJSONObject(rawResponseText);
  if (!parsedJson) {
    console.error("❌ Malformed Gemini JSON in Progress Review:", rawResponseText);
    throw new AIProgressReviewError(
      "AI service returned a malformed response that could not be parsed as JSON.",
      "MALFORMED_AI_OUTPUT"
    );
  }

  // 7. Validate Output Schema strictly
  const validation = validateProgressReviewOutput(parsedJson);
  if (!validation.isValid) {
    console.error("❌ AI Progress Review Schema Validation Failed:", validation.error);
    throw new AIProgressReviewError(
      `AI response failed strict schema validation: ${validation.error}`,
      "INVALID_SCHEMA"
    );
  }

  // 8. Determine reviewVersion
  const previousReviewCount = await AIProgressReview.countDocuments({ projectId });
  const reviewVersion = previousReviewCount + 1;

  // 9. Persist AIProgressReview in MongoDB
  try {
    const reviewDoc = await AIProgressReview.create({
      projectId,
      studentId: project.studentId,
      mentorId: project.mentorId || null,
      reviewVersion,
      overallStatus: parsedJson.overallStatus,
      progressAssessment: {
        summary: parsedJson.progressAssessment.summary,
        confidence: parsedJson.progressAssessment.confidence ?? 0.85,
      },
      observedEvidence: parsedJson.observedEvidence || [],
      inferences: parsedJson.inferences || [],
      missingEvidence: parsedJson.missingEvidence || [],
      milestoneAnalysis: parsedJson.milestoneAnalysis || [],
      taskAnalysis: parsedJson.taskAnalysis || {},
      submissionAnalysis: parsedJson.submissionAnalysis || {},
      githubActivity: parsedJson.githubActivity || {},
      risks: parsedJson.risks || [],
      recommendations: parsedJson.recommendations || [],
      confidence: parsedJson.confidence ?? parsedJson.progressAssessment.confidence ?? 0.85,
      contextHash,
      reviewedAt: new Date(),
    });

    console.log(`🤖 AI Progress Review completed for project ${projectId} (v${reviewVersion}, Status: ${reviewDoc.overallStatus}).`);
    return reviewDoc;
  } catch (dbErr) {
    console.error("❌ Database persistence error saving AIProgressReview:", dbErr.message);
    throw new AIProgressReviewError(
      `Failed to save AI Progress Review to database: ${dbErr.message}`,
      "DB_PERSISTENCE_ERROR",
      dbErr
    );
  }
};
