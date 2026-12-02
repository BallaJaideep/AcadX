// src/models/Certificate.model.js
import mongoose from "mongoose";
import crypto from "crypto";

const certificateSchema = new mongoose.Schema(
  {
    serialNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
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
      index: true,
    },
    mentorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    projectTitle: {
      type: String,
      required: true,
    },
    studentName: {
      type: String,
      required: true,
    },
    mentorName: {
      type: String,
      default: "Faculty Mentor",
    },
    department: {
      type: String,
      default: "Computer Science & Engineering",
    },
    finalScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    verdict: {
      type: String,
      default: "OUTSTANDING",
    },
    categoryScores: {
      type: Object,
      default: {},
    },
    verificationHash: {
      type: String,
      required: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Helper method to generate deterministic certificate serial & hash
certificateSchema.statics.createCertificateData = function (project, student, mentor, submission) {
  const serial = `ACADX-${new Date().getFullYear()}-${project._id.toString().substring(18).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const hashPayload = `${student._id}-${project._id}-${submission.finalScore}-${new Date().toISOString()}`;
  const verificationHash = crypto.createHash("sha256").update(hashPayload).digest("hex");

  return {
    serialNumber: serial,
    projectId: project._id,
    studentId: student._id,
    mentorId: mentor ? mentor._id : null,
    projectTitle: project.title,
    studentName: student.name,
    mentorName: mentor ? mentor.name : "Presiding Faculty Board",
    department: student.department || project.department || "Engineering",
    finalScore: submission.finalScore,
    verdict: submission.finalScore >= 90 ? "OUTSTANDING" : submission.finalScore >= 75 ? "PROFICIENT" : "ACCEPTABLE",
    categoryScores: submission.facultyCategoryScores || {},
    verificationHash,
    issuedAt: new Date(),
  };
};

const Certificate =
  mongoose.models.Certificate ||
  mongoose.model("Certificate", certificateSchema);

export default Certificate;
