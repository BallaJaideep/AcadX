// src/models/AIEvaluation.model.js
import mongoose from "mongoose";

const aiEvaluationSchema = new mongoose.Schema(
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
    finalSubmissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FinalSubmission",
      default: null,
    },
    evaluationVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    verdict: {
      type: String,
      enum: ["OUTSTANDING", "PROFICIENT", "ACCEPTABLE", "NEEDS_IMPROVEMENT", "INADEQUATE"],
      default: "PROFICIENT",
    },
    academicSummary: {
      type: String,
      default: "",
    },
    isFacultyReviewed: {
      type: Boolean,
      default: false,
    },
    aiRecommendedScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    categoryScores: {
      technicalImplementation: {
        score: { type: Number, default: 0 },
        max: { type: Number, default: 20 },
        reasoning: { type: String, default: "" },
      },
      milestoneCompletion: {
        score: { type: Number, default: 0 },
        max: { type: Number, default: 25 },
        reasoning: { type: String, default: "" },
      },
      submissionQuality: {
        score: { type: Number, default: 0 },
        max: { type: Number, default: 25 },
        reasoning: { type: String, default: "" },
      },
      githubConsistency: {
        score: { type: Number, default: 0 },
        max: { type: Number, default: 20 },
        reasoning: { type: String, default: "" },
      },
      timelineAdherence: {
        score: { type: Number, default: 0 },
        max: { type: Number, default: 10 },
        reasoning: { type: String, default: "" },
      },
    },
    observedEvidence: {
      type: [String],
      default: [],
    },
    aiInferences: {
      type: [String],
      default: [],
    },
    missingEvidence: {
      type: [String],
      default: [],
    },
    strengths: {
      type: [String],
      default: [],
    },
    weaknesses: {
      type: [String],
      default: [],
    },
    recommendations: {
      type: [String],
      default: [],
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.9,
    },
    evaluatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

/* ======================================================
   SAFE MODEL EXPORT (PREVENT OVERWRITE ERROR)
====================================================== */
const AIEvaluation =
  mongoose.models.AIEvaluation ||
  mongoose.model("AIEvaluation", aiEvaluationSchema);

export default AIEvaluation;
