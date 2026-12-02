// src/services/aiProjectReview.service.js
import dotenv from "dotenv";
import AIProjectReview from "../models/AIProjectReview.model.js";
import Project from "../models/Project.model.js";
import { PROJECT_STATUS } from "../constants/projectStatus.js";
import { buildProjectReviewContext } from "../utils/agentContext.util.js";
import { generateGeminiContent, hasGeminiKey } from "../config/gemini.js";

/**
 * Custom error class for AI Project Review failures (network, timeout, malformed JSON).
 * Distinguishes system/API failures from data-level validation issues.
 */
export class AIReviewError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = "AIReviewError";
    this.details = details;
    this.isRetryable = true;
  }
}

/**
 * Extracts and safely parses JSON object from Gemini response text.
 * @param {string} text 
 * @returns {object|null}
 */
const extractJSON = (text) => {
  if (!text) return null;
  const clean = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  const firstBrace = clean.indexOf("{");
  const lastBrace = clean.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;

  try {
    const jsonStr = clean.substring(firstBrace, lastBrace + 1);
    const parsed = JSON.parse(jsonStr);

    // Normalize numeric fields in case LLM returned numbers as strings
    if (parsed.suitabilityScore !== undefined) {
      parsed.suitabilityScore = Number(parsed.suitabilityScore);
    }
    if (parsed.confidence !== undefined) {
      parsed.confidence = Number(parsed.confidence);
    }
    if (parsed.academicFit && typeof parsed.academicFit === "object") {
      for (const k of Object.keys(parsed.academicFit)) {
        if (parsed.academicFit[k] && parsed.academicFit[k].score !== undefined) {
          parsed.academicFit[k].score = Number(parsed.academicFit[k].score);
        }
      }
    }
    if (parsed.technicalFit && typeof parsed.technicalFit === "object") {
      for (const k of Object.keys(parsed.technicalFit)) {
        if (parsed.technicalFit[k] && parsed.technicalFit[k].score !== undefined) {
          parsed.technicalFit[k].score = Number(parsed.technicalFit[k].score);
        }
      }
    }

    return parsed;
  } catch (err) {
    console.error("❌ JSON Parse Error in AI Project Review:", err.message);
    return null;
  }
};

/**
 * Evaluates whether project proposal is missing essential student/project parameters.
 * @param {object} context 
 * @returns {string|null} Missing fields description or null
 */
const checkMissingInformation = (context) => {
  const { student, project } = context;
  const missing = [];

  const title = (project.title || "").trim();
  const ps = (project.problemStatement || project.description || "").trim();
  const domain = (project.domain || "").trim();
  const techStack = Array.isArray(project.techStack) ? project.techStack : [];

  if (!title || title.length < 3) missing.push("Project Title");
  if (!ps || ps.length < 15) missing.push("Problem Statement / Description");
  if (!domain) missing.push("Domain");
  if (techStack.length === 0) missing.push("Tech Stack");

  if (missing.length > 0) {
    return `Missing required project information: ${missing.join(", ")}. Please complete these details before requesting review.`;
  }
  return null;
};

/**
 * Validates the complete structured schema returned by Gemini.
 * @param {object} aiData 
 * @returns {boolean}
 */
export const validateAIReviewOutput = (aiData) => {
  if (!aiData || typeof aiData !== "object") return false;

  // 1. Validate decision
  const validDecisions = ["SUITABLE_FOR_FACULTY_REVIEW", "NEEDS_REVISION", "INSUFFICIENT_INFORMATION"];
  if (!validDecisions.includes(aiData.decision)) return false;

  // 2. Validate suitabilityScore
  if (typeof aiData.suitabilityScore !== "number" || isNaN(aiData.suitabilityScore) || aiData.suitabilityScore < 0 || aiData.suitabilityScore > 100) return false;

  // 3. Validate academicFit object
  if (!aiData.academicFit || typeof aiData.academicFit !== "object") return false;
  const academicKeys = ["departmentFit", "semesterFit", "difficultyFit", "skillFit"];
  for (const k of academicKeys) {
    if (!aiData.academicFit[k] || typeof aiData.academicFit[k].score !== "number" || isNaN(aiData.academicFit[k].score) || !aiData.academicFit[k].reasoning) {
      return false;
    }
  }

  // 4. Validate technicalFit object
  if (!aiData.technicalFit || typeof aiData.technicalFit !== "object") return false;
  const techKeys = ["techStackSuitability", "feasibility", "scopeQuality"];
  for (const k of techKeys) {
    if (!aiData.technicalFit[k] || typeof aiData.technicalFit[k].score !== "number" || isNaN(aiData.technicalFit[k].score) || !aiData.technicalFit[k].reasoning) {
      return false;
    }
  }

  // 5. Validate lists and feedback
  if (!Array.isArray(aiData.strengths) || !Array.isArray(aiData.concerns)) return false;
  if (!aiData.studentFeedback || typeof aiData.studentFeedback !== "string" || aiData.studentFeedback.trim().length < 10) return false;
  if (!aiData.facultySummary || typeof aiData.facultySummary !== "string" || aiData.facultySummary.trim().length < 5) return false;

  return true;
};

/**
 * Executes AI Project Review Agent workflow.
 * Analyzes proposal against student profile, determines suitability, persists versioned review, and updates project status.
 * 
 * @param {string} projectId 
 * @param {string} studentId 
 * @returns {Promise<object>} The saved AIProjectReview document
 */
export const reviewProjectProposal = async (projectId, studentId) => {
  // 1. Build Factual Context
  const context = await buildProjectReviewContext(projectId, studentId);

  // 2. Check for Genuine Missing Information (Data-level check)
  const missingInfo = checkMissingInformation(context);
  const reviewCount = await AIProjectReview.countDocuments({ projectId });
  const nextVersion = reviewCount + 1;

  if (missingInfo) {
    const reviewRecord = await AIProjectReview.create({
      projectId,
      studentId: context.student.id,
      reviewVersion: nextVersion,
      decision: "INSUFFICIENT_INFORMATION",
      suitabilityScore: 30,
      confidence: 1.0,
      strengths: [],
      concerns: [missingInfo],
      academicFit: {
        departmentFit: { score: 0, reasoning: "Incomplete project proposal data." },
        semesterFit: { score: 0, reasoning: "Incomplete project proposal data." },
        difficultyFit: { score: 0, reasoning: "Incomplete project proposal data." },
        skillFit: { score: 0, reasoning: "Incomplete project proposal data." },
      },
      technicalFit: {
        techStackSuitability: { score: 0, reasoning: "Incomplete project proposal data." },
        feasibility: { score: 0, reasoning: "Incomplete project proposal data." },
        scopeQuality: { score: 0, reasoning: "Incomplete project proposal data." },
      },
      recommendations: ["Complete all required project parameters and resubmit."],
      suggestedChanges: [missingInfo],
      studentFeedback: missingInfo,
      facultySummary: `Proposal incomplete: ${missingInfo}`,
    });

    await Project.findByIdAndUpdate(projectId, {
      status: PROJECT_STATUS.INSUFFICIENT_INFORMATION,
      latestAiReview: reviewRecord._id,
    });

    return reviewRecord;
  }

  // 3. Verify Gemini API Key
  if (!hasGeminiKey) {
    throw new AIReviewError("Gemini API key is not configured. AI Project Review cannot execute without LLM service.");
  }

  // 4. Gemini Reasoning Execution
  let responseText = "";
  try {
    const effectiveProblemStatement = context.project.problemStatement || context.project.description || "";
    const prompt = `
You are the Senior Academic Project Review Agent for an institutional university portal (AcadX).
Your responsibility is to thoroughly analyze a student's proposed project against their academic profile and previous review history.

STUDENT PROFILE:
- Department: ${context.student.department}
- Current Semester: ${context.student.semester}
- Student Skills: ${context.student.skills.join(", ") || "General Engineering Skills"}

PROJECT PROPOSAL:
- Title: ${context.project.title}
- Domain: ${context.project.domain}
- Tech Stack: ${context.project.techStack.join(", ")}
- Project Classification: ${context.project.projectType}
- Target Semester: ${context.project.semester}
- Problem Statement / Description:
"""
${effectiveProblemStatement}
"""
- Technical Objectives: ${context.project.objective || "Engineering production-ready deliverable."}
- Expected Deliverable Outcome: ${context.project.outcome || "Verified operational deliverable."}
- Estimated Resource/Budget: ${context.project.budget || "Minimal standard cloud breakdown."}

PREVIOUS REVIEW HISTORY:
${JSON.stringify(context.reviewHistory, null, 2)}

EVALUATION DIRECTIVES & SCORING RULES:
1. REVISION & SUGGESTION INCORPORATION:
   - Carefully inspect whether the student's Problem Statement / Description addresses recommendations, incorporates suggestion steps, or demonstrates deeper technical elaboration.
   - If the student has incorporated recommended suggestion steps or provided a detailed technical problem statement (> 50 words) with clear architectural intent, REWARD THIS DIRECTLY:
     * Award suitabilityScore between 82 and 96.
     * Score academicFit and technicalFit rubrics high (80-95).
     * Set decision to "SUITABLE_FOR_FACULTY_REVIEW".
     * In "strengths", explicitly cite how well the student incorporated guidance and clarified implementation steps.
2. ACADEMIC & CURRICULUM FIT:
   - Verify alignment with ${context.student.department} and Semester ${context.student.semester} coursework.
   - Mini/Major projects are undergraduate deliverables; judge against realistic, ambitious academic standards.
3. DECISION CRITERIA:
   - "SUITABLE_FOR_FACULTY_REVIEW": The proposal is technically coherent, realistically scoped, and ready for faculty mentor evaluation.
   - "NEEDS_REVISION": Only if the proposal contains fundamental technical contradictions, or is completely generic/superficial.
   - "INSUFFICIENT_INFORMATION": Only if the problem statement is literally blank or under 15 characters.

RETURN ONLY VALID PARSEABLE JSON (Strict JSON, no markdown backticks, no trailing characters):
{
  "decision": "SUITABLE_FOR_FACULTY_REVIEW",
  "suitabilityScore": 88,
  "confidence": 0.95,
  "strengths": ["Comprehensive problem statement incorporating clear implementation steps", "Appropriate tech stack for semester level"],
  "concerns": ["Any minor remaining risk or empty list if none"],
  "academicFit": {
    "departmentFit": { "score": 90, "reasoning": "Strong alignment with department curriculum" },
    "semesterFit": { "score": 88, "reasoning": "Appropriate depth for current semester" },
    "difficultyFit": { "score": 85, "reasoning": "Rigorous yet achievable engineering challenge" },
    "skillFit": { "score": 86, "reasoning": "Matches student technical background" }
  },
  "technicalFit": {
    "techStackSuitability": { "score": 92, "reasoning": "Modern, production-ready stack" },
    "feasibility": { "score": 87, "reasoning": "Realistic 6-8 week milestone roadmap" },
    "scopeQuality": { "score": 89, "reasoning": "Clear boundaries and quantifiable targets" }
  },
  "recommendations": ["Recommended next step 1", "Recommended next step 2"],
  "suggestedChanges": [],
  "studentFeedback": "Actionable, encouraging feedback highlighting the student's revisions and next milestones.",
  "facultySummary": "Executive summary for the faculty mentor certifying technical depth and scope suitability."
}
`;

    responseText = await generateGeminiContent(prompt);
  } catch (apiErr) {
    console.error("❌ Gemini API Network/Execution Error:", apiErr.message);
    throw new AIReviewError(`AI Project Review service encountered a communication error: ${apiErr.message}`, apiErr);
  }

  // 5. Extract & Validate Structured JSON
  const aiData = extractJSON(responseText);
  if (!aiData) {
    console.error("❌ Raw unparseable AI response:", responseText);
    throw new AIReviewError("AI returned an unparseable response format. Please retry review.");
  }

  const isValidSchema = validateAIReviewOutput(aiData);
  if (!isValidSchema) {
    console.error("❌ Incomplete AI Output Schema:", JSON.stringify(aiData));
    throw new AIReviewError("AI response was missing required evaluation schema fields. Please retry review.", aiData);
  }

  // 6. Persist Validated AI Review
  const reviewRecord = await AIProjectReview.create({
    projectId,
    studentId: context.student.id,
    reviewVersion: nextVersion,
    decision: aiData.decision,
    suitabilityScore: Math.max(0, Math.min(100, Number(aiData.suitabilityScore))),
    confidence: Math.max(0, Math.min(1, Number(aiData.confidence) || 0.9)),
    strengths: aiData.strengths,
    concerns: aiData.concerns,
    academicFit: {
      departmentFit: {
        score: aiData.academicFit.departmentFit.score,
        reasoning: aiData.academicFit.departmentFit.reasoning,
      },
      semesterFit: {
        score: aiData.academicFit.semesterFit.score,
        reasoning: aiData.academicFit.semesterFit.reasoning,
      },
      difficultyFit: {
        score: aiData.academicFit.difficultyFit.score,
        reasoning: aiData.academicFit.difficultyFit.reasoning,
      },
      skillFit: {
        score: aiData.academicFit.skillFit.score,
        reasoning: aiData.academicFit.skillFit.reasoning,
      },
    },
    technicalFit: {
      techStackSuitability: {
        score: aiData.technicalFit.techStackSuitability.score,
        reasoning: aiData.technicalFit.techStackSuitability.reasoning,
      },
      feasibility: {
        score: aiData.technicalFit.feasibility.score,
        reasoning: aiData.technicalFit.feasibility.reasoning,
      },
      scopeQuality: {
        score: aiData.technicalFit.scopeQuality.score,
        reasoning: aiData.technicalFit.scopeQuality.reasoning,
      },
    },
    recommendations: aiData.recommendations,
    suggestedChanges: aiData.suggestedChanges,
    studentFeedback: aiData.studentFeedback,
    facultySummary: aiData.facultySummary,
  });

  // 7. Transition Project Status based on Authoritative Decision
  let newProjectStatus = PROJECT_STATUS.NEEDS_REVISION;
  if (aiData.decision === "SUITABLE_FOR_FACULTY_REVIEW") {
    newProjectStatus = PROJECT_STATUS.SUITABLE_FOR_FACULTY;
  } else if (aiData.decision === "INSUFFICIENT_INFORMATION") {
    newProjectStatus = PROJECT_STATUS.INSUFFICIENT_INFORMATION;
  }

  await Project.findByIdAndUpdate(projectId, {
    status: newProjectStatus,
    latestAiReview: reviewRecord._id,
  });

  console.log(`🤖 AI Project Review #${nextVersion} completed for project ${projectId}. Decision: ${aiData.decision}`);
  return reviewRecord;
};

