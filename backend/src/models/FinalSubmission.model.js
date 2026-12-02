import mongoose from "mongoose";

const finalSubmissionSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      unique: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    pptPath: String,
    documentPath: String,

    status: {
      type: String,
      enum: ["submitted", "approved", "rejected", "changes_requested"],
      default: "submitted",
    },

    remarks: {
      type: String,
      default: "",
    },

    // --- AI Evaluation & Score Auditability ---
    aiEvaluationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AIEvaluation",
      default: null,
    },

    aiRecommendedScore: {
      type: Number,
      default: null,
    },

    facultyScore: {
      type: Number,
      default: null,
    },

    finalScore: {
      type: Number,
      default: null,
    },

    facultyCategoryScores: {
      technicalImplementation: { type: Number, min: 0, max: 20, default: null },
      milestoneCompletion: { type: Number, min: 0, max: 25, default: null },
      submissionQuality: { type: Number, min: 0, max: 25, default: null },
      githubConsistency: { type: Number, min: 0, max: 20, default: null },
      timelineAdherence: { type: Number, min: 0, max: 10, default: null },
    },

    facultyEdited: {
      type: Boolean,
      default: false,
    },

    facultyRemarks: {
      type: String,
      default: "",
    },

    marksAdministered: {
      type: Boolean,
      default: false,
    },

    pointsAwarded: {
      type: Number,
      default: 0,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    reviewedAt: Date,
  },
  { timestamps: true }
);

/* ======================================================
   SAFE MODEL EXPORT (PREVENT OVERWRITE ERROR)
====================================================== */
const FinalSubmission =
  mongoose.models.FinalSubmission ||
  mongoose.model("FinalSubmission", finalSubmissionSchema);

export default FinalSubmission;

