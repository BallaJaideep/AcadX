// src/models/AIProjectReview.model.js
import mongoose from "mongoose";

const aiProjectReviewSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reviewVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    decision: {
      type: String,
      enum: [
        "SUITABLE_FOR_FACULTY_REVIEW",
        "NEEDS_REVISION",
        "INSUFFICIENT_INFORMATION",
      ],
      required: true,
    },
    suitabilityScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.9,
    },
    strengths: {
      type: [String],
      default: [],
    },
    concerns: {
      type: [String],
      default: [],
    },
    academicFit: {
      departmentFit: {
        score: { type: Number, default: 0 },
        reasoning: { type: String, default: "" },
      },
      semesterFit: {
        score: { type: Number, default: 0 },
        reasoning: { type: String, default: "" },
      },
      difficultyFit: {
        score: { type: Number, default: 0 },
        reasoning: { type: String, default: "" },
      },
      skillFit: {
        score: { type: Number, default: 0 },
        reasoning: { type: String, default: "" },
      },
    },
    technicalFit: {
      techStackSuitability: {
        score: { type: Number, default: 0 },
        reasoning: { type: String, default: "" },
      },
      feasibility: {
        score: { type: Number, default: 0 },
        reasoning: { type: String, default: "" },
      },
      scopeQuality: {
        score: { type: Number, default: 0 },
        reasoning: { type: String, default: "" },
      },
    },
    recommendations: {
      type: [String],
      default: [],
    },
    suggestedChanges: {
      type: [String],
      default: [],
    },
    studentFeedback: {
      type: String,
      default: "",
    },
    facultySummary: {
      type: String,
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Compound index to ensure uniqueness per project review version
aiProjectReviewSchema.index({ projectId: 1, reviewVersion: 1 }, { unique: true });

/* ======================================================
   SAFE MODEL EXPORT (PREVENT OVERWRITE ERROR)
====================================================== */
const AIProjectReview =
  mongoose.models.AIProjectReview ||
  mongoose.model("AIProjectReview", aiProjectReviewSchema);

export default AIProjectReview;
