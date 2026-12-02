// src/models/Project.model.js
import mongoose from "mongoose";
import { PROJECT_STATUS } from "../constants/projectStatus.js";

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    problemStatement: {
      type: String,
      default: "",
    },

    suggestionSteps: {
      type: String,
      default: "",
    },

    objective: {
      type: String,
      default: "",
    },

    outcome: {
      type: String,
      default: "",
    },

    budget: {
      type: String,
      default: "Minimal",
    },

    department: {
      type: String,
      default: "",
    },

    domain: {
      type: String, // e.g. "Web Development", "AI/ML", "IoT"
      default: "",
    },

    techStack: {
      type: [String], // ["React", "Node.js", "MongoDB"]
      default: [],
    },

    // project owner
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // optional team members
    teamMembers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    mentorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    status: {
      type: String,
      enum: Object.values(PROJECT_STATUS),
      default: PROJECT_STATUS.DRAFT,
    },

    semester: {
      type: Number,
      min: 1,
      max: 8,
      default: 1,
    },

    projectType: {
      type: String, // "mini", "major", etc.
      default: "mini",
    },

    ideaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Idea",
      default: null,
    },

    // --- AI Agent Review Reference ---
    latestAiReview: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AIProjectReview",
      default: null,
    },

    // --- Progress Tracking ---
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    // --- Developer Analytics / Project Health ---
    githubUrl: {
      type: String,
      default: "",
      trim: true,
    },
    currentHealthScore: {
      type: Number,
      default: 100, // Range: 0 to 100
      min: 0,
      max: 100,
    },
    healthStatus: {
      type: String,
      enum: ["Healthy", "Warning", "Critical"],
      default: "Healthy",
    },
    // --- Direct Communication Thread ---
    messages: [
      {
        sender: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true
        },
        text: {
          type: String,
          required: true
        },
        createdAt: {
          type: Date,
          default: Date.now
        }
      }
    ],
    // --- Faculty Interventions & Guidance (Phase 10) ---
    facultyInterventions: [
      {
        facultyId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        type: {
          type: String,
          enum: ["COMMENT", "CORRECTIVE_ACTION", "ACKNOWLEDGE_BLOCKER"],
          default: "COMMENT",
        },
        message: {
          type: String,
          required: true,
          trim: true,
        },
        actionRequired: {
          type: String,
          default: "",
          trim: true,
        },
        blockerRef: {
          type: String,
          default: "",
          trim: true,
        },
        isConfidential: {
          type: Boolean,
          default: false,
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

/* ======================================================
   SAFE MODEL EXPORT (PREVENT OVERWRITE ERROR)
 ====================================================== */
const Project =
  mongoose.models.Project ||
  mongoose.model("Project", projectSchema);

export default Project;
