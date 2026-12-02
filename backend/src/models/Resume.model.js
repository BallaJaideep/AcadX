// src/models/Resume.model.js
import mongoose from "mongoose";

const resumeSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      default: "Untitled Resume",
    },

    targetRole: {
      type: String,
      default: "",
      trim: true,
    },

    jobDescription: {
      type: String,
      default: "",
    },

    jobAnalysis: {
      requiredSkills: { type: [String], default: [] },
      preferredSkills: { type: [String], default: [] },
      responsibilities: { type: [String], default: [] },
      keywords: { type: [String], default: [] },
      qualifications: { type: [String], default: [] },
      experience: { type: String, default: "" },
      analyzedAt: { type: Date },
    },

    template: {
      type: String,
      enum: ["executive-ats", "modern-professional", "graduate-ats", "software-engineer"],
      default: "modern-professional",
    },

    personalInfo: {
      fullName: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      location: { type: String, default: "" },
      linkedin: { type: String, default: "" },
      github: { type: String, default: "" },
      portfolioUrl: { type: String, default: "" },
    },

    summary: {
      type: String,
      default: "",
    },

    education: [
      {
        institution: { type: String, default: "" },
        degree: { type: String, default: "" },
        department: { type: String, default: "" },
        startYear: { type: String, default: "" },
        endYear: { type: String, default: "" },
        grade: { type: String, default: "" },
      },
    ],

    skills: {
      technical: { type: [String], default: [] },
      languages: { type: [String], default: [] },
      frameworks: { type: [String], default: [] },
      tools: { type: [String], default: [] },
      soft: { type: [String], default: [] },
    },

    projects: [
      {
        projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
        title: { type: String, default: "" },
        role: { type: String, default: "Lead Developer" },
        domain: { type: String, default: "" },
        techStack: { type: [String], default: [] },
        githubUrl: { type: String, default: "" },
        liveUrl: { type: String, default: "" },
        bullets: { type: [String], default: [] },
        isVerified: { type: Boolean, default: false },
        academicScore: { type: Number, default: null },
      },
    ],

    experience: [
      {
        title: { type: String, default: "" },
        company: { type: String, default: "" },
        location: { type: String, default: "" },
        startDate: { type: String, default: "" },
        endDate: { type: String, default: "" },
        current: { type: Boolean, default: false },
        bullets: { type: [String], default: [] },
      },
    ],

    certifications: [
      {
        name: { type: String, default: "" },
        issuer: { type: String, default: "" },
        date: { type: String, default: "" },
        credentialId: { type: String, default: "" },
        serialNumber: { type: String, default: "" },
        isInstitutional: { type: Boolean, default: false },
      },
    ],

    achievements: {
      type: [String],
      default: [],
    },

    atsScore: {
      type: Number,
      default: 65,
    },

    atsDiagnostics: {
      structureScore: { type: Number, default: 80 },
      keywordScore: { type: Number, default: 60 },
      skillsAlignmentScore: { type: Number, default: 70 },
      contentClarityScore: { type: Number, default: 75 },
      formattingScore: { type: Number, default: 90 },
      matchedKeywords: { type: [String], default: [] },
      missingKeywords: { type: [String], default: [] },
      feedback: { type: [String], default: [] },
      checks: [
        {
          name: String,
          category: String,
          passed: Boolean,
          message: String,
        },
      ],
    },

    aiCoachFeedback: {
      overallAssessment: { type: String, default: "" },
      strengths: { type: [String], default: [] },
      improvements: [
        {
          section: String,
          title: String,
          advice: String,
          why: String,
        },
      ],
      lastEvaluatedAt: { type: Date },
    },
  },
  { timestamps: true }
);

const Resume = mongoose.models.Resume || mongoose.model("Resume", resumeSchema);

export default Resume;
