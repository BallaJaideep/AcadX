import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import { resumeUpload } from "../config/resumeUpload.js";
import {
  getMyResumes,
  getResumeById,
  createResume,
  updateResume,
  duplicateResume,
  deleteResume,
  analyzeJobDescription,
  runAICoach,
  runATSAnalysis,
  analyzeExistingResume,
  importExistingResume,
  exportResumePDF,
} from "../controllers/resumeStudio.controller.js";

const router = Router();

// Protect all Resume Studio routes with authentication
router.use(authenticate);

// Student Resume Management
router.get("/my", getMyResumes);
router.get("/:id", getResumeById);
router.post("/", createResume);
router.put("/:id", updateResume);
router.post("/:id/duplicate", duplicateResume);
router.delete("/:id", deleteResume);

// Native Vector ATS PDF Export (Immediate Download)
router.get("/:id/export-pdf", exportResumePDF);
router.post("/:id/export-pdf", exportResumePDF);

// AI & ATS Operations
router.post("/:id/analyze-job", analyzeJobDescription);
router.post("/:id/ai-coach", runAICoach);
router.post("/:id/ats-diagnostic", runATSAnalysis);

// Existing Resume Analysis & Import (Upload or Raw Text)
router.post("/analyze-existing", resumeUpload.single("resumeFile"), analyzeExistingResume);
router.post("/import-existing", importExistingResume);

export default router;
