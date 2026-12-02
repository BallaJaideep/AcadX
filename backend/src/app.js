import express from "express";
import cors from "cors";
import compression from "compression";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

/* ======================
   ROUTE IMPORTS
====================== */
import authRoutes from "./routes/auth.routes.js";
import projectRoutes from "./routes/projects.routes.js";
import mentorRequestRoutes from "./routes/mentorRequests.routes.js";
import userRoutes from "./routes/users.routes.js";
import ideaRoutes from "./routes/ideas.routes.js";
import milestoneRoutes from "./routes/milestones.routes.js";
import taskRoutes from "./routes/tasks.routes.js";
import submissionsRoutes from "./routes/submissions.routes.js";
import gamificationRoutes from "./routes/gamification.routes.js";
import facultyRoutes from "./routes/faculty.routes.js";
import hodRoutes from "./routes/hod.routes.js";
import hodComplaintsRoutes from "./routes/hodComplaints.routes.js";
import portfolioRoutes from "./routes/portfolio.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import finalSubmissionRoutes from "./routes/finalSubmission.routes.js";
import aiProjectRoutes from "./routes/aiProject.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import certificateRoutes from "./routes/certificate.routes.js";
import resumeStudioRoutes from "./routes/resumeStudio.routes.js";

dotenv.config();

const app = express();

/* ======================================================
   GLOBAL MIDDLEWARES
====================================================== */

// CORS
app.use(
  cors({
    origin: process.env.CLIENT_URL || "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  })
);

// High-performance gzip/deflate compression for all API responses (reduces KB by 70-85% for low internet)
app.use(compression());

// Body parsers
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsPath = path.resolve(__dirname, "..", "uploads");

// High-Visibility Static File Server
app.get("/uploads/*", (req, res) => {
  // req.params[0] will contain the path after /uploads/
  const fileSubPath = req.params[0];
  const absolutePath = path.join(uploadsPath, fileSubPath);
  
  if (fs.existsSync(absolutePath)) {
    if (req.query.download === "true" || req.query.download === "1") {
      return res.download(absolutePath, path.basename(absolutePath));
    }
    return res.sendFile(absolutePath);
  } else {
    if (req.accepts('html')) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Deliverable Not Found</title>
          <style>
            body { font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #0f172a; color: #f8fafc; }
            .card { background: #1e293b; padding: 32px; border-radius: 12px; border: 1px solid #334155; max-width: 500px; text-align: center; box-shadow: 0 10px 25px rgba(0,0,0,0.3); }
            h2 { color: #f87171; margin-top: 0; }
            p { color: #94a3b8; line-height: 1.6; font-size: 14px; }
            .path { font-family: monospace; background: #0f172a; padding: 8px; border-radius: 6px; color: #e2e8f0; word-break: break-all; margin: 12px 0; font-size: 12px; }
            .btn { display: inline-block; margin-top: 16px; padding: 10px 20px; background: #6366f1; color: white; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; cursor: pointer; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>📄 File Not Found on Disk</h2>
            <p>The requested deliverable is not found on this server.</p>
            <div class="path">${req.originalUrl}</div>
            <p>If you recently restarted the server or uploaded on a previous session, please re-upload the files from your student project dashboard.</p>
            <button onclick="window.close()" class="btn">Close Window</button>
          </div>
        </body>
        </html>
      `);
    }
    return res.status(404).json({
      message: "File not found on disk",
      requestedPath: req.originalUrl,
      resolvedPath: absolutePath
    });
  }
});

// Request logger (DEV)
app.use((req, res, next) => {
  console.log(`➡ ${req.method} ${req.originalUrl}`);
  next();
});

/* ======================================================
   HEALTH CHECK
====================================================== */
app.get("/", (req, res) => {
  res.json({
    status: "OK",
    message: "ELOR backend is running ✅",
  });
});

/* ======================================================
   API ROUTES
====================================================== */

// Auth
app.use("/api/auth", authRoutes);

// Core modules
app.use("/api/projects", projectRoutes);
app.use("/api/mentor-requests", mentorRequestRoutes);
app.use("/api/users", userRoutes);
app.use("/api/ideas", ideaRoutes);

// Milestones + AI + complaints
app.use("/api/milestones", milestoneRoutes);

// Tasks
app.use("/api/tasks", taskRoutes);

// Submissions
app.use("/api/submissions", submissionsRoutes);

// Gamification
app.use("/api/gamification", gamificationRoutes);

// Faculty
app.use("/api/faculty", facultyRoutes);

// ✅ PORTFOLIO (THIS FIXES YOUR 404)
app.use("/api/portfolio", portfolioRoutes);

// HOD
app.use("/api/hod", hodRoutes);
app.use("/api/hod-complaints", hodComplaintsRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/final-submission", finalSubmissionRoutes);
// Analytics & Health Monitoring
app.use("/api/analytics", analyticsRoutes);
// Verifiable Project Certificates
app.use("/api/certificate", certificateRoutes);

// Resume Studio (AI Resume Builder + ATS Career Agent)
app.use("/api/resume-studio", resumeStudioRoutes);

// AI Project Recommendations
app.use("/api/ai/project", aiProjectRoutes);

/* ======================================================
   404 HANDLER (MUST BE LAST)
====================================================== */
app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
    path: req.originalUrl,
  });
});

export default app;
