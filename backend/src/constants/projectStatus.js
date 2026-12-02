// src/constants/projectStatus.js
export const PROJECT_STATUS = {
  // Proposal & Review Phase
  DRAFT: "draft",
  SUBMITTED_TO_AI: "submitted_to_ai",
  AI_REVIEWING: "ai_reviewing",
  NEEDS_REVISION: "needs_revision",
  INSUFFICIENT_INFORMATION: "insufficient_information",
  SUITABLE_FOR_FACULTY: "suitable_for_faculty",

  // Faculty Mentorship & Approval Phase
  FACULTY_REVIEW: "faculty_review",
  FACULTY_APPROVED: "faculty_approved",
  FACULTY_REJECTED: "faculty_rejected",

  // Execution Phase
  MILESTONES_GENERATED: "milestones_generated",
  IN_PROGRESS: "in_progress",

  // Evaluation & Finalization Phase
  COMPLETED: "completed",
  AI_EVALUATED: "ai_evaluated",
  FACULTY_EVALUATED: "faculty_evaluated",
  FINALIZED: "finalized",

  // Legacy compatibility statuses
  ON_HOLD: "on_hold",
  ACTIVE: "active",
  PENDING: "pending",
  REJECTED: "rejected",
  REJECTED_RECREATE: "rejected_recreate",
};

