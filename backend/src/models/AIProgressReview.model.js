import mongoose from "mongoose";

const aiProgressReviewSchema = new mongoose.Schema(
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
    mentorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    overallStatus: {
      type: String,
      enum: ["ON_TRACK", "AT_RISK", "DELAYED", "INSUFFICIENT_EVIDENCE"],
      required: true,
    },
    progressAssessment: {
      summary: { type: String, required: true },
      confidence: { type: Number, min: 0, max: 1, default: 0.85 },
    },
    observedEvidence: {
      type: [String],
      default: [],
    },
    inferences: {
      type: [String],
      default: [],
    },
    missingEvidence: {
      type: [String],
      default: [],
    },
    milestoneAnalysis: [
      {
        milestoneId: { type: String, default: "" },
        weekNumber: { type: Number, default: 0 },
        title: { type: String, default: "" },
        status: { type: String, default: "" },
        scheduleStatus: { type: String, default: "" },
        observations: { type: String, default: "" },
      },
    ],
    taskAnalysis: {
      totalTasks: { type: Number, default: 0 },
      completedTasks: { type: Number, default: 0 },
      pendingTasks: { type: Number, default: 0 },
      completionRate: { type: Number, default: 0 },
      observations: { type: String, default: "" },
    },
    submissionAnalysis: {
      totalSubmissions: { type: Number, default: 0 },
      observations: { type: String, default: "" },
    },
    githubActivity: {
      status: { type: String, default: "NOT_CONNECTED" },
      commitsCount: { type: Number, default: 0 },
      prsCount: { type: Number, default: 0 },
      issuesCount: { type: Number, default: 0 },
      activitySummary: { type: String, default: "" },
    },
    risks: {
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
      default: 0.85,
    },
    contextHash: {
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

const AIProgressReview =
  mongoose.models.AIProgressReview ||
  mongoose.model("AIProgressReview", aiProgressReviewSchema);

export default AIProgressReview;
