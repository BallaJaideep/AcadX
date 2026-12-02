// src/routes/projects.routes.js

import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorizeRoles } from "../middlewares/role.middleware.js";

import {
  createProject,
  getMyProjects,
  getProjectById,
  deleteProject,
  downloadProjectReport,
  updateProject,
  addProjectMessage,
  submitProjectForReview,
  getProjectAiReview,
  getProjectAiReviewHistory,
  requestProgressReview,
  getLatestProgressReview,
  getProgressReviewHistory,
  addFacultyIntervention,
  requestFinalEvaluation,
  getLatestFinalEvaluation,
  getFinalEvaluationHistory,
} from "../controllers/projects.controller.js";

const router = Router();

/* ======================================================
   ALL PROJECT ROUTES REQUIRE AUTH
====================================================== */
router.use(authenticate);

/* ======================================================
   CREATE PROJECT
   POST /api/projects
====================================================== */
router.post(
  "/",
  authorizeRoles("student"),
  createProject
);

/* ======================================================
   GET MY PROJECTS
   GET /api/projects/my
====================================================== */
router.get(
  "/my",
  authorizeRoles("student"),
  getMyProjects
);

/* ======================================================
   GET PROJECT DETAILS
   GET /api/projects/:id
====================================================== */
router.get(
  "/:id",
  authorizeRoles("student", "faculty", "hod", "admin"),
  getProjectById
);

/* ======================================================
   DELETE PROJECT
   DELETE /api/projects/:id
====================================================== */
router.delete(
  "/:id",
  authorizeRoles("student"),
  deleteProject
);

/* ======================================================
   UPDATE / REGENERATE PROJECT
   PUT /api/projects/:id
====================================================== */
router.put(
  "/:id",
  authorizeRoles("student"),
  updateProject
);

/* ======================================================
   DOWNLOAD PDF REPORT (BACKEND)
   GET /api/projects/:id/download
====================================================== */
router.get(
  "/:id/download",
  authorizeRoles("student", "faculty", "hod", "admin"),
  downloadProjectReport
);

/* ======================================================
   POST PROJECT MESSAGE
   POST /api/projects/:id/message
====================================================== */
router.post(
  "/:id/message",
  authorizeRoles("student", "faculty", "hod", "admin"),
  addProjectMessage
);

/* ======================================================
   SUBMIT PROJECT FOR AI REVIEW
   POST /api/projects/:id/submit-for-review
====================================================== */
router.post(
  "/:id/submit-for-review",
  authorizeRoles("student"),
  submitProjectForReview
);

/* ======================================================
   GET LATEST AI REVIEW
   GET /api/projects/:id/ai-review
====================================================== */
router.get(
  "/:id/ai-review",
  authorizeRoles("student", "faculty", "hod", "admin"),
  getProjectAiReview
);

/* ======================================================
   GET AI REVIEW HISTORY
   GET /api/projects/:id/ai-review/history
====================================================== */
router.get(
  "/:id/ai-review/history",
  authorizeRoles("student", "faculty", "hod", "admin"),
  getProjectAiReviewHistory
);

/* ======================================================
   REQUEST AI PROGRESS REVIEW (ON-DEMAND)
   POST /api/projects/:id/progress-review
====================================================== */
router.post(
  "/:id/progress-review",
  authorizeRoles("student", "faculty", "hod", "admin"),
  requestProgressReview
);

/* ======================================================
   GET LATEST AI PROGRESS REVIEW
   GET /api/projects/:id/progress-review
====================================================== */
router.get(
  "/:id/progress-review",
  authorizeRoles("student", "faculty", "hod", "admin"),
  getLatestProgressReview
);

/* ======================================================
   GET AI PROGRESS REVIEW HISTORY
   GET /api/projects/:id/progress-review/history
====================================================== */
router.get(
  "/:id/progress-review/history",
  authorizeRoles("student", "faculty", "hod", "admin"),
  getProgressReviewHistory
);

/* ======================================================
   FACULTY INTERVENTION / GUIDANCE LOGGING
   POST /api/projects/:id/interventions
====================================================== */
router.post(
  "/:id/interventions",
  authorizeRoles("faculty", "hod", "admin"),
  addFacultyIntervention
);

/* ======================================================
   REQUEST AI FINAL PROJECT EVALUATION (ON-DEMAND)
   POST /api/projects/:id/final-evaluation
====================================================== */
router.post(
  "/:id/final-evaluation",
  authorizeRoles("student", "faculty", "hod", "admin"),
  requestFinalEvaluation
);

/* ======================================================
   GET LATEST AI FINAL PROJECT EVALUATION
   GET /api/projects/:id/final-evaluation
====================================================== */
router.get(
  "/:id/final-evaluation",
  authorizeRoles("student", "faculty", "hod", "admin"),
  getLatestFinalEvaluation
);

/* ======================================================
   GET AI FINAL PROJECT EVALUATION HISTORY
   GET /api/projects/:id/final-evaluation/history
====================================================== */
router.get(
  "/:id/final-evaluation/history",
  authorizeRoles("student", "faculty", "hod", "admin"),
  getFinalEvaluationHistory
);

export default router;
