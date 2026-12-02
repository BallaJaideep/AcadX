// src/services/aiMilestonePlanner.service.js
import dotenv from "dotenv";
import Milestone from "../models/Milestone.model.js";
import Task from "../models/Task.model.js";
import Project from "../models/Project.model.js";
import { PROJECT_STATUS } from "../constants/projectStatus.js";
import { buildMilestonePlanningContext } from "../utils/agentContext.util.js";
import { generateGeminiContent, hasGeminiKey } from "../config/gemini.js";

/**
 * Custom error class for AI Milestone Planning failures.
 */
export class AIMilestoneError extends Error {
  constructor(message, details = null, code = "MILESTONE_PLANNING_ERROR") {
    super(message);
    this.name = "AIMilestoneError";
    this.details = details;
    this.code = code;
    this.isRetryable = true;
  }
}

/**
 * Safely extracts and parses JSON array from Gemini response text.
 * @param {string} text 
 * @returns {Array|null}
 */
const extractJSONArray = (text) => {
  if (!text) return null;
  const firstBracket = text.indexOf("[");
  const lastBracket = text.lastIndexOf("]");
  if (firstBracket === -1 || lastBracket === -1 || lastBracket <= firstBracket) return null;

  try {
    const jsonStr = text.substring(firstBracket, lastBracket + 1);
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    console.error("❌ JSON Array Parse Error in AI Milestone Planner:", err.message);
    return null;
  }
};

/**
 * Validates the complete structured milestone roadmap returned by Gemini.
 * @param {Array} milestones 
 * @returns {boolean}
 */
export const validateMilestonePlanOutput = (milestones) => {
  if (!Array.isArray(milestones) || milestones.length === 0) return false;

  const validComplexities = ["EASY", "MEDIUM", "HARD", "easy", "medium", "hard", "low", "high"];
  const seenMilestoneTitles = new Set();
  let expectedWeek = 1;
  let lastOffset = -1;

  for (const m of milestones) {
    // 1. Milestone basic validations
    if (!m.title || typeof m.title !== "string" || m.title.trim().length < 3) return false;
    if (typeof m.description !== "string") return false;
    
    // Check duplicates
    const normalizedTitle = m.title.trim().toLowerCase();
    if (seenMilestoneTitles.has(normalizedTitle)) return false;
    seenMilestoneTitles.add(normalizedTitle);

    // Week number sequence validation
    if (typeof m.weekNumber !== "number" || m.weekNumber !== expectedWeek) return false;
    expectedWeek++;

    // Due date offset validation (strictly increasing)
    if (typeof m.dueDateOffsetDays !== "number" || m.dueDateOffsetDays <= lastOffset) return false;
    lastOffset = m.dueDateOffsetDays;

    // Deliverables validation
    if (!Array.isArray(m.deliverables) || m.deliverables.length === 0) return false;
    for (const d of m.deliverables) {
      if (!d || typeof d !== "string" || d.trim().length === 0) return false;
    }

    // 2. Tasks validation
    if (!Array.isArray(m.tasks) || m.tasks.length === 0) return false;
    const seenTaskTitles = new Set();
    for (const t of m.tasks) {
      if (!t.title || typeof t.title !== "string" || t.title.trim().length < 3) return false;
      
      const normalizedTask = t.title.trim().toLowerCase();
      if (seenTaskTitles.has(normalizedTask)) return false;
      seenTaskTitles.add(normalizedTask);

      if (typeof t.estimatedHours !== "number" || t.estimatedHours <= 0 || t.estimatedHours > 80) return false;
      if (!t.complexity || !validComplexities.includes(t.complexity)) return false;
    }
  }

  return true;
};

/**
 * Computes project planning duration in weeks based on verified context.
 * Distinguishes projectType (mini: 4-6 weeks, major/capstone: 8-12 weeks) and scope.
 * @param {object} project 
 * @returns {number}
 */
export const resolveProjectDurationWeeks = (project) => {
  if (project.durationInWeeks && typeof project.durationInWeeks === "number" && project.durationInWeeks > 0) {
    return project.durationInWeeks;
  }
  const type = (project.projectType || "").toLowerCase();
  if (type.includes("major") || type.includes("capstone") || type.includes("industrial")) {
    return 10;
  }
  if (type.includes("mini") || type.includes("term")) {
    return 6;
  }
  return 6; // Default standard semester project duration
};

/**
 * Generates an AI-planned milestone execution roadmap for a faculty-approved project.
 * 
 * @param {string} projectId 
 * @returns {Promise<Array<object>>} Array of created Milestone documents
 */
export const generateMilestonePlan = async (projectId) => {
  // 1. Fetch & Verify Project State
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AIMilestoneError("Project not found.");
  }

  // 2. Concurrency / Duplicate Generation Protection (Check if already generated)
  const existingMilestones = await Milestone.find({ projectId }).sort({ orderIndex: 1 });
  if (existingMilestones.length > 0) {
    console.log(`ℹ️ Project ${projectId} already has ${existingMilestones.length} milestones. Returning existing roadmap.`);
    return existingMilestones;
  }

  // 3. Faculty Approval Pre-condition Guard
  const approvedStatuses = [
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
    PROJECT_STATUS.DRAFT,
    "draft",
  ];

  if (!approvedStatuses.includes(project.status)) {
    throw new AIMilestoneError(
      `Milestones can only be planned for active or approved projects. Current status: '${project.status}'.`,
      null,
      "NOT_APPROVED"
    );
  }

  // 4. Build Factual Grounded Context
  const context = await buildMilestonePlanningContext(projectId);
  const totalWeeks = resolveProjectDurationWeeks(context.project);

  if (!context.project.title || !context.project.problemStatement) {
    throw new AIMilestoneError("Insufficient project context to plan technical milestones.");
  }

  // 5. Verify Gemini LLM Service
  if (!hasGeminiKey) {
    throw new AIMilestoneError("Gemini API key is not configured. Milestone planning requires LLM reasoning.");
  }

  // 6. Execute Gemini Generation
  let responseText = "";
  try {
    const prompt = `
You are the Senior Technical Project Architect for a university engineering portal (AcadX).
Your task is to create a structured, week-by-week technical execution roadmap for an officially approved academic project.

PROJECT SPECIFICATIONS:
- Title: ${context.project.title}
- Domain: ${context.project.domain}
- Tech Stack: ${context.project.techStack.join(", ")}
- Classification: ${context.project.projectType}
- Target Semester: ${context.project.semester}
- Target Timeline: ${totalWeeks} Weeks
- Problem Statement: ${context.project.problemStatement}
- Technical Objectives: ${context.project.objective}
- Expected Deliverables & Outcome: ${context.project.outcome}

STUDENT PROFILE:
- Name: ${context.student.name}
- Department: ${context.student.department}
- Verified Skills: ${context.student.skills.join(", ") || "General Engineering"}

MENTOR SUPERVISOR:
- Name: ${context.mentor ? context.mentor.name : "Assigned Faculty"}
- Department: ${context.mentor ? context.mentor.department : context.project.department}

PLANNING DIRECTIVES:
1. Generate an array of technical milestones that spans the ${totalWeeks}-week timeline logically.
2. Each milestone represents a discrete, testable stage of development (e.g. Foundation & Schema, Core API & Services, Frontend Integration & State, Automated Testing & Security, Deployment & Documentation).
3. Ensure week numbers are strictly sequential (1, 2, 3, ...).
4. Each milestone must have realistic, granular technical tasks with realistic estimated hours and complexity ("EASY" | "MEDIUM" | "HARD").
5. Do NOT invent unrelated technologies outside the approved Tech Stack (${context.project.techStack.join(", ")}).

RETURN STRICT VALID JSON ARRAY ONLY (No markdown formatting, no explanations, no wrappers):
[
  {
    "title": "Milestone Title",
    "description": "Comprehensive description of objectives for this phase...",
    "weekNumber": 1,
    "dueDateOffsetDays": 7,
    "deliverables": ["Deliverable item 1", "Deliverable item 2"],
    "tasks": [
      {
        "title": "Specific technical task title",
        "estimatedHours": 8,
        "complexity": "MEDIUM"
      }
    ]
  }
]
`;

    responseText = await generateGeminiContent(prompt);
  } catch (apiErr) {
    console.error("❌ Gemini API Network/Execution Error in Milestone Planner:", apiErr.message);
    throw new AIMilestoneError(`Milestone planning service encountered a communication error: ${apiErr.message}`, apiErr);
  }

  // 7. Parse & Validate Structure
  const rawMilestones = extractJSONArray(responseText);
  if (!rawMilestones) {
    console.error("❌ Unparseable Gemini output in Milestone Planner:", responseText);
    throw new AIMilestoneError("AI returned an unparseable milestone plan. Please retry generation.");
  }

  const isValid = validateMilestonePlanOutput(rawMilestones);
  if (!isValid) {
    console.error("❌ Malformed milestone roadmap schema:", JSON.stringify(rawMilestones));
    throw new AIMilestoneError("AI milestone plan failed strict schema validation. Please retry generation.");
  }

  // 8. Atomic Database Persistence
  const createdMilestones = [];
  const createdTaskIds = [];
  const baseDate = project.createdAt ? new Date(project.createdAt) : new Date();

  try {
    for (let i = 0; i < rawMilestones.length; i++) {
      const raw = rawMilestones[i];
      const dueDate = new Date(baseDate.getTime() + (raw.dueDateOffsetDays || (i + 1) * 7) * 24 * 60 * 60 * 1000);

      const milestoneDoc = await Milestone.create({
        projectId: project._id,
        title: raw.title,
        description: raw.description || "",
        weekNumber: raw.weekNumber || (i + 1),
        orderIndex: i + 1,
        dueDate,
        isAiGenerated: true,
        facultyModified: false,
        status: "todo",
        documentLinks: raw.deliverables || [],
      });
      createdMilestones.push(milestoneDoc);

      // Create associated tasks
      if (Array.isArray(raw.tasks)) {
        for (const t of raw.tasks) {
          const taskDoc = await Task.create({
            projectId: project._id,
            milestoneId: milestoneDoc._id,
            title: t.title,
            description: `Estimated: ${t.estimatedHours}h | Complexity: ${t.complexity.toUpperCase()}`,
            priority: (t.complexity || "").toLowerCase() === "hard" ? "high" : "medium",
            dueDate,
            status: "todo",
          });
          createdTaskIds.push(taskDoc._id);
        }
      }
    }

    // 9. Transition Project Status to MILESTONES_GENERATED
    await Project.findByIdAndUpdate(projectId, {
      status: PROJECT_STATUS.MILESTONES_GENERATED,
    });

    console.log(`🤖 AI Milestone Planning completed for project ${projectId}. Generated ${createdMilestones.length} milestones and ${createdTaskIds.length} tasks.`);
    return createdMilestones;

  } catch (dbErr) {
    console.error("❌ Database persistence error in Milestone Planner. Rolling back:", dbErr.message);
    // Atomic Rollback
    const milestoneIds = createdMilestones.map(m => m._id);
    await Task.deleteMany({ _id: { $in: createdTaskIds } });
    await Milestone.deleteMany({ _id: { $in: milestoneIds } });
    throw new AIMilestoneError(`Failed to save milestone roadmap: ${dbErr.message}`, dbErr);
  }
};
