// src/routes/certificate.routes.js
import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  generateProjectCertificate,
  verifyCertificate,
} from "../controllers/certificate.controller.js";

const router = Router();

// Public verification endpoint
router.get("/verify/:serialNumber", verifyCertificate);

// Authenticated certificate generation
router.post("/generate/:projectId", authenticate, generateProjectCertificate);

export default router;
