// src/routes/portfolio.routes.js
import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  getMyPortfolio,
  generatePortfolio,
  getStudentPortfolio,
  getATSAnalysis,
} from "../controllers/portfolio.controller.js";

const router = Router();

router.use(authenticate);

router.get("/me", getMyPortfolio);
router.post("/generate", generatePortfolio);
router.get("/ats-analysis", getATSAnalysis);
router.get("/:studentId", getStudentPortfolio);

export default router;
