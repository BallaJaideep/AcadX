// src/controllers/portfolio.controller.js
import Portfolio from "../models/Portfolio.model.js";
import Project from "../models/Project.model.js";
import User from "../models/user.model.js";
import FinalSubmission from "../models/FinalSubmission.model.js";
import Certificate from "../models/Certificate.model.js";
import { generatePortfolioFromAI } from "../services/aiPortfolio.service.js";
import { deriveProjectStatus } from "../utils/projectStatus.util.js";
import { checkATSScore } from "../services/ats.service.js";

/* ============================
   GET MY PORTFOLIO
============================ */
export const getMyPortfolio = async (req, res) => {
  try {
    const studentId = req.user._id;

    const portfolio = await Portfolio.findOne({ studentId }).lean();
    const projects = await Project.find({ studentId }).lean();

    // Aggregate rich verified project metadata
    const projectData = await Promise.all(
      projects.map(async (p) => {
        const derivedStatus = await deriveProjectStatus(p._id);
        const sub = await FinalSubmission.findOne({ projectId: p._id }).lean();
        const cert = await Certificate.findOne({ projectId: p._id }).lean();

        const isCompleted = derivedStatus === "completed" || p.status === "completed" || sub?.status === "approved";

        return {
          _id: p._id,
          title: p.title,
          domain: p.domain || "Engineering",
          techStack: p.techStack || [],
          githubUrl: p.githubUrl || "",
          status: isCompleted ? "Completed" : "In Progress",
          progress: p.progress || (isCompleted ? 100 : 0),
          finalScore: sub?.finalScore || null,
          verdict: sub?.finalScore >= 90 ? "OUTSTANDING" : sub?.finalScore >= 75 ? "PROFICIENT" : sub?.finalScore ? "ACCEPTABLE" : null,
          facultyRemarks: sub?.facultyRemarks || null,
          hasCertificate: Boolean(cert),
          certificateSerial: cert?.serialNumber || null,
          canGenerateCertificate: Boolean(sub && sub.status === "approved" && sub.finalScore !== null),
          aiSummary: isCompleted
            ? "Completed project verified with official faculty academic score."
            : "Ongoing engineering project actively under development.",
        };
      })
    );

    // Compute ATS Placement Readiness metrics
    const atsResult = await checkATSScore({
      skills: portfolio?.skills || req.user.skills || [],
      about: portfolio?.about || "",
      projectsSummary: projectData.map((p) => ({ status: p.status.toLowerCase() })),
    });

    return res.json({
      portfolio: portfolio
        ? {
            ...portfolio,
            projects: projectData,
            atsScore: atsResult.score,
            atsFeedback: atsResult.feedback,
          }
        : {
            studentId,
            tagline: `${req.user.name} | Engineering Portfolio`,
            about: "Active engineering student building impactful software systems.",
            skills: req.user.skills || [],
            projects: projectData,
            atsScore: atsResult.score,
            atsFeedback: atsResult.feedback,
          },
    });
  } catch (error) {
    console.error("❌ getMyPortfolio error:", error);
    res.status(500).json({ message: "Failed to load portfolio" });
  }
};

/* ============================
   GET STUDENT PORTFOLIO (PUBLIC / HOD / ADVISOR)
============================ */
export const getStudentPortfolio = async (req, res) => {
  try {
    const { studentId } = req.params;

    const user = await User.findById(studentId).select("-password").lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    const portfolio = await Portfolio.findOne({ studentId }).lean();
    const projects = await Project.find({ studentId }).lean();

    const projectData = await Promise.all(
      projects.map(async (p) => {
        const sub = await FinalSubmission.findOne({ projectId: p._id }).lean();
        const cert = await Certificate.findOne({ projectId: p._id }).lean();
        const isCompleted = p.status === "completed" || sub?.status === "approved";

        return {
          _id: p._id,
          title: p.title,
          domain: p.domain || "Engineering",
          techStack: p.techStack || [],
          githubUrl: p.githubUrl || "",
          status: isCompleted ? "Completed" : "In Progress",
          progress: p.progress || (isCompleted ? 100 : 0),
          finalScore: sub?.finalScore || null,
          verdict: sub?.finalScore >= 90 ? "OUTSTANDING" : sub?.finalScore >= 75 ? "PROFICIENT" : null,
          hasCertificate: Boolean(cert),
          certificateSerial: cert?.serialNumber || null,
          canGenerateCertificate: Boolean(sub && sub.status === "approved" && sub.finalScore !== null),
        };
      })
    );

    res.json({
      portfolio: portfolio ? { ...portfolio, projects: projectData } : null,
      targetUser: user,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch student portfolio" });
  }
};

/* ============================
   GENERATE / UPDATE PORTFOLIO (AI)
============================ */
export const generatePortfolio = async (req, res) => {
  try {
    const studentId = req.user._id;

    const student = await User.findById(studentId).lean();
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    const projects = await Project.find({ studentId }).lean();

    const projectContext = await Promise.all(
      projects.map(async (p) => {
        const derivedStatus = await deriveProjectStatus(p._id);
        const sub = await FinalSubmission.findOne({ projectId: p._id }).lean();

        return {
          title: p.title,
          techStack: p.techStack || [],
          status: p.status === "completed" || sub?.status === "approved" ? "Completed" : "In Progress",
          finalScore: sub?.finalScore || null,
        };
      })
    );

    const aiInput = {
      student: {
        name: student.name,
        department: student.department,
        semester: student.semester,
        skills: student.skills || [],
      },
      projects: projectContext,
      regenerationId: Date.now(),
    };

    const aiResult = await generatePortfolioFromAI(aiInput);

    const portfolio = await Portfolio.findOneAndUpdate(
      { studentId },
      {
        studentId,
        tagline: aiResult.tagline,
        about: aiResult.about,
        skills: aiResult.skills,
        generatedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    res.json({ portfolio });
  } catch (error) {
    console.error("❌ generatePortfolio error:", error);
    res.status(500).json({
      message: "Portfolio generation failed",
    });
  }
};

/* ============================
   ATS RESUME & KEYWORD ANALYSIS
============================ */
export const getATSAnalysis = async (req, res) => {
  try {
    const studentId = req.user._id;
    const portfolio = await Portfolio.findOne({ studentId }).lean();
    const projects = await Project.find({ studentId }).lean();

    const result = await checkATSScore({
      skills: portfolio?.skills || req.user.skills || [],
      about: portfolio?.about || "",
      projectsSummary: projects.map((p) => ({ status: p.status.toLowerCase() })),
    });

    return res.json(result);
  } catch (err) {
    console.error("❌ getATSAnalysis error:", err);
    res.status(500).json({ message: "ATS analysis service failed." });
  }
};
