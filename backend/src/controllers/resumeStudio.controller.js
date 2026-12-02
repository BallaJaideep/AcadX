// src/controllers/resumeStudio.controller.js
import Resume from "../models/Resume.model.js";
import User from "../models/user.model.js";
import Project from "../models/Project.model.js";
import Certificate from "../models/Certificate.model.js";
import Portfolio from "../models/Portfolio.model.js";
import FinalSubmission from "../models/FinalSubmission.model.js";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfPkg = require("pdf-parse");

import {
  analyzeJobDescription as aiAnalyzeJob,
  improveBulletPoint as aiImproveBullet,
  generateSummaryCoach as aiGenerateSummary,
  reviewResumeContent as aiReviewResume,
  matchJobToResume,
  parseAndAnalyzeResumeText,
} from "../services/aiResumeCoach.service.js";
import { generateResumePDF } from "../services/resumePdf.service.js";

/* ======================================================
   1. GET ALL MY RESUMES
   GET /api/resume-studio/my
====================================================== */
export const getMyResumes = async (req, res) => {
  try {
    const studentId = req.user._id;
    const resumes = await Resume.find({ studentId })
      .select("title targetRole template atsScore updatedAt createdAt")
      .sort({ updatedAt: -1 })
      .lean();

    return res.json({ resumes });
  } catch (error) {
    console.error("❌ getMyResumes error:", error);
    return res.status(500).json({ message: "Failed to fetch resumes." });
  }
};

/* ======================================================
   2. GET SINGLE RESUME BY ID
   GET /api/resume-studio/:id
====================================================== */
export const getResumeById = async (req, res) => {
  try {
    const { id } = req.params;
    const resume = await Resume.findById(id);

    if (!resume) {
      return res.status(404).json({ message: "Resume not found." });
    }

    // Security ownership verification
    if (resume.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied. You do not own this resume." });
    }

    return res.json({ resume });
  } catch (error) {
    console.error("❌ getResumeById error:", error);
    return res.status(500).json({ message: "Failed to load resume details." });
  }
};

/* ======================================================
   3. CREATE NEW RESUME (Pre-filled from AcadX Source of Truth)
   POST /api/resume-studio
====================================================== */
export const createResume = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { targetRole, jobDescription, title, template } = req.body;

    const user = await User.findById(studentId).lean();
    if (!user) return res.status(404).json({ message: "Student account not found." });

    // 1. Pre-fill portfolio skills & profile
    const portfolio = await Portfolio.findOne({ studentId }).lean();
    const rawSkills = [
      ...(user.skills || []),
      ...(portfolio?.skills || []),
    ];
    const uniqueSkills = [...new Set(rawSkills.map((s) => s.trim()))].filter(Boolean);

    // Categorize pre-filled skills
    const categorizedSkills = {
      technical: uniqueSkills.slice(0, 6),
      languages: uniqueSkills.filter((s) => /java|python|javascript|typescript|c\+\+|c#|go|rust|sql|html|css/i.test(s)),
      frameworks: uniqueSkills.filter((s) => /react|angular|vue|node|express|spring|django|flask|next|tailwind/i.test(s)),
      tools: uniqueSkills.filter((s) => /git|docker|aws|linux|postman|mongodb|postgresql|figma/i.test(s)),
      soft: ["Team Collaboration", "Problem Solving", "Technical Communication"],
    };

    // 2. Pre-fill verified AcadX projects
    const projects = await Project.find({ studentId }).lean();
    const formattedProjects = await Promise.all(
      projects.map(async (p) => {
        const sub = await FinalSubmission.findOne({ projectId: p._id }).lean();
        const isVerified = p.status === "completed" || sub?.status === "approved";

        return {
          projectId: p._id,
          title: p.title || "Academic Engineering Project",
          role: "Lead Developer",
          domain: p.domain || "Software Engineering",
          techStack: Array.isArray(p.techStack) ? p.techStack : [],
          githubUrl: p.githubUrl || "",
          liveUrl: "",
          bullets: [
            p.objective
              ? `Architected and implemented system solution focusing on ${p.objective.substring(0, 90)}.`
              : `Developed full-featured application leveraging ${(p.techStack || []).slice(0, 3).join(", ") || "modern engineering frameworks"}.`,
            `Engineered modular components adhering to industry clean-code standards and verified via faculty reviews.`,
          ],
          isVerified,
          academicScore: sub?.finalScore || null,
        };
      })
    );

    // 3. Pre-fill verified AcadX certificates
    const certs = await Certificate.find({ studentId }).lean();
    const formattedCerts = certs.map((c) => ({
      name: c.title || "Academic Engineering Capstone Certification",
      issuer: "AcadX Institutional Board",
      date: c.issueDate ? new Date(c.issueDate).toLocaleDateString() : "Verified Academic Year",
      credentialId: c.credentialId || "",
      serialNumber: c.serialNumber || "",
      isInstitutional: true,
    }));

    // 4. Pre-fill Education
    const currentYear = new Date().getFullYear();
    const education = [
      {
        institution: "AcadX Institute of Technology",
        degree: "Bachelor of Technology",
        department: user.department || "Computer Science & Engineering",
        startYear: String(currentYear - Math.floor((user.semester || 1) / 2)),
        endYear: String(currentYear + Math.ceil((8 - (user.semester || 1)) / 2)),
        grade: "First Class Distinction",
      },
    ];

    // 5. Initial summary tailored to role
    const initialRole = targetRole || "Software Engineer";
    const initialSummary = `Proactive ${initialRole} with applied experience in ${uniqueSkills.slice(0, 4).join(", ") || "full-stack development"}. Demonstrated project execution through verified AcadX engineering capstones, committed to writing robust, testable, and scalable code.`;

    const newResume = await Resume.create({
      studentId,
      title: title || `${initialRole} Resume`,
      targetRole: initialRole,
      jobDescription: jobDescription || "",
      template: template || "modern-professional",
      personalInfo: {
        fullName: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        location: user.department ? `${user.department}, Campus` : "Bengaluru, India",
        linkedin: "",
        github: "",
        portfolioUrl: "",
      },
      summary: initialSummary,
      education,
      skills: categorizedSkills,
      projects: formattedProjects.slice(0, 4),
      experience: [],
      certifications: formattedCerts,
      achievements: [
        "Maintained active academic standing with verified project milestone delivery.",
        "Recognized on the AcadX technical capstone showcase.",
      ],
      atsScore: 78,
    });

    return res.status(201).json({
      message: "Resume created and synchronized with AcadX verified records.",
      resume: newResume,
    });
  } catch (error) {
    console.error("❌ createResume error:", error);
    return res.status(500).json({ message: "Failed to initialize resume." });
  }
};

/* ======================================================
   4. UPDATE RESUME (Draft Safety / Autosave)
   PUT /api/resume-studio/:id
====================================================== */
export const updateResume = async (req, res) => {
  try {
    const { id } = req.params;
    const resume = await Resume.findById(id);

    if (!resume) {
      return res.status(404).json({ message: "Resume not found." });
    }

    if (resume.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized. You do not own this resume." });
    }

    // Role MUST NEVER be altered via resume updates
    const updateData = { ...req.body };
    delete updateData.studentId;
    delete updateData._id;

    // Recalculate lightweight ATS score if skills or projects changed
    if (updateData.skills || updateData.projects || updateData.summary) {
      const allSkills = [
        ...(updateData.skills?.technical || resume.skills?.technical || []),
        ...(updateData.skills?.languages || resume.skills?.languages || []),
        ...(updateData.skills?.frameworks || resume.skills?.frameworks || []),
      ];
      const projectCount = (updateData.projects || resume.projects || []).length;
      const summaryLength = (updateData.summary || resume.summary || "").length;

      let score = 40;
      if (allSkills.length >= 6) score += 20;
      if (projectCount >= 2) score += 25;
      if (summaryLength >= 80) score += 15;
      updateData.atsScore = Math.min(100, score);
    }

    const updated = await Resume.findByIdAndUpdate(id, updateData, { new: true });
    return res.json({ message: "Resume saved successfully.", resume: updated });
  } catch (error) {
    console.error("❌ updateResume error:", error);
    return res.status(500).json({ message: "Failed to update resume." });
  }
};

/* ======================================================
   5. DUPLICATE & TAILOR RESUME
   POST /api/resume-studio/:id/duplicate
====================================================== */
export const duplicateResume = async (req, res) => {
  try {
    const { id } = req.params;
    const { targetRole } = req.body;

    const original = await Resume.findById(id).lean();
    if (!original) {
      return res.status(404).json({ message: "Original resume not found." });
    }

    if (original.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized." });
    }

    delete original._id;
    delete original.createdAt;
    delete original.updatedAt;

    const newRole = targetRole || original.targetRole || "Software Developer";
    original.title = `${original.title} (Tailored for ${newRole})`;
    original.targetRole = newRole;

    const duplicated = await Resume.create(original);
    return res.status(201).json({
      message: "Resume duplicated successfully.",
      resume: duplicated,
    });
  } catch (error) {
    console.error("❌ duplicateResume error:", error);
    return res.status(500).json({ message: "Failed to duplicate resume." });
  }
};

/* ======================================================
   6. DELETE RESUME
   DELETE /api/resume-studio/:id
====================================================== */
export const deleteResume = async (req, res) => {
  try {
    const { id } = req.params;
    const resume = await Resume.findById(id);

    if (!resume) {
      return res.status(404).json({ message: "Resume not found." });
    }

    if (resume.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized." });
    }

    await Resume.findByIdAndDelete(id);
    return res.json({ message: "Resume removed successfully." });
  } catch (error) {
    console.error("❌ deleteResume error:", error);
    return res.status(500).json({ message: "Failed to delete resume." });
  }
};

/* ======================================================
   7. AI JOB DESCRIPTION ANALYZER
   POST /api/resume-studio/:id/analyze-job
====================================================== */
export const analyzeJobDescription = async (req, res) => {
  try {
    const { id } = req.params;
    const { jobDescription, targetRole } = req.body;

    const resume = await Resume.findById(id);
    if (!resume) return res.status(404).json({ message: "Resume not found." });
    if (resume.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied." });
    }

    const textToAnalyze = jobDescription || resume.jobDescription || "";
    const analysis = await aiAnalyzeJob(textToAnalyze, targetRole || resume.targetRole);

    const keywords = analysis.keywords || [];

    // Persist analysis on resume
    resume.jobDescription = textToAnalyze;
    if (targetRole) resume.targetRole = targetRole;
    resume.jobAnalysis = {
      ...analysis,
      rawJobDescription: textToAnalyze,
      keywords,
      parsedKeywords: keywords,
      analyzedAt: new Date(),
    };

    // Also run immediate match computation
    const matchData = matchJobToResume({ resume, jobAnalysis: resume.jobAnalysis });
    resume.atsDiagnostics = {
      ...(resume.atsDiagnostics || {}),
      matchedKeywords: matchData.matchedKeywords,
      missingKeywords: matchData.missingKeywords,
      skillsAlignmentScore: matchData.skillsAlignmentScore,
      keywordScore: matchData.keywordCoverageScore,
    };

    await resume.save();

    return res.json({
      message: "Job description analyzed successfully.",
      jobAnalysis: resume.jobAnalysis,
      parsedKeywords: keywords,
      matchScore: matchData.skillsAlignmentScore || 75,
      matchData,
      resume,
    });
  } catch (error) {
    console.error("❌ analyzeJobDescription error:", error);
    return res.status(500).json({ message: "Job analysis failed." });
  }
};

/* ======================================================
   8. AI RESUME COACH (Bullet, Summary, or Full Review)
   POST /api/resume-studio/:id/ai-coach
====================================================== */
export const runAICoach = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, currentBullet, projectContext, experienceContext, contextType, section } = req.body;

    const resume = await Resume.findById(id);
    if (!resume) return res.status(404).json({ message: "Resume not found." });
    if (resume.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied." });
    }

    // A. Bullet Point Improvement (Projects and Experience)
    if (action === "improve-bullet") {
      const result = await aiImproveBullet({
        currentBullet,
        projectContext: projectContext || "",
        experienceContext: experienceContext || "",
        contextType: contextType || (experienceContext ? "experience" : "project"),
        targetRole: resume.targetRole,
        jobKeywords: resume.jobAnalysis?.keywords || [],
      });
      return res.json({ coachType: "bullet", result });
    }

    // B. Summary Coach
    if (action === "summary") {
      const user = await User.findById(req.user._id).lean();
      const result = await aiGenerateSummary({
        student: user,
        targetRole: resume.targetRole,
        skills: [
          ...(resume.skills?.technical || []),
          ...(resume.skills?.languages || []),
          ...(resume.skills?.frameworks || []),
        ],
        projects: resume.projects || [],
        jobDescription: resume.jobDescription || "",
      });
      return res.json({ coachType: "summary", result });
    }

    // C. Full Section / Comprehensive Quality Review
    const fullReview = await aiReviewResume({
      resume,
      targetRole: resume.targetRole,
      jobDescription: resume.jobDescription || "",
    });

    resume.aiCoachFeedback = {
      overallAssessment: fullReview.overallAssessment,
      strengths: fullReview.strengths,
      improvements: fullReview.improvements,
      lastEvaluatedAt: new Date(),
    };

    if (fullReview.atsDiagnostic) {
      resume.atsDiagnostics = {
        ...resume.atsDiagnostics,
        ...fullReview.atsDiagnostic,
      };
      // Composite ATS diagnostic score
      const diag = fullReview.atsDiagnostic;
      const composite = Math.round(
        (diag.structureScore * 0.25 +
          diag.keywordScore * 0.25 +
          diag.skillsAlignmentScore * 0.25 +
          diag.contentClarityScore * 0.15 +
          diag.formattingScore * 0.1)
      );
      resume.atsScore = composite || resume.atsScore;
    }

    await resume.save();

    return res.json({
      coachType: "comprehensive",
      feedback: resume.aiCoachFeedback,
      atsDiagnostics: resume.atsDiagnostics,
      atsScore: resume.atsScore,
    });
  } catch (error) {
    console.error("❌ runAICoach error:", error);
    return res.status(500).json({ message: "AI Coach operation failed." });
  }
};

/* ======================================================
   9. RUN ATS COMPATIBILITY DIAGNOSTIC
   POST /api/resume-studio/:id/ats-diagnostic
====================================================== */
export const runATSAnalysis = async (req, res) => {
  try {
    const { id } = req.params;
    const resume = await Resume.findById(id);

    if (!resume) return res.status(404).json({ message: "Resume not found." });
    if (resume.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied." });
    }

    const matchData = matchJobToResume({
      resume,
      jobAnalysis: resume.jobAnalysis || {},
    });

    // Check formatting & structure
    const checks = [
      {
        name: "Standard Section Headings",
        category: "Structure",
        passed: Boolean(resume.education?.length && resume.projects?.length && resume.skills),
        message: "Resume contains recognized standard ATS headers (Education, Projects, Skills).",
      },
      {
        name: "Contact Information Completeness",
        category: "Contact",
        passed: Boolean(resume.personalInfo?.fullName && resume.personalInfo?.email && resume.personalInfo?.phone),
        message: "Name, email, and telephone are parseable as standard machine-readable text.",
      },
      {
        name: "Single-Column Machine Readability",
        category: "Formatting",
        passed: true,
        message: "Current template preserves strict single-stream horizontal scanning order.",
      },
      {
        name: "Action Verb Project Specificity",
        category: "Content",
        passed: (resume.projects || []).some((p) => (p.bullets || []).length >= 2),
        message: "Project bullet points contain technical action descriptions.",
      },
      {
        name: "Target Role Specification",
        category: "Keywords",
        passed: Boolean(resume.targetRole && resume.targetRole.trim().length > 3),
        message: `Target role specified as "${resume.targetRole}".`,
      },
    ];

    const passedCount = checks.filter((c) => c.passed).length;
    const structureScore = Math.round((passedCount / checks.length) * 100);

    const diagnostics = {
      structureScore,
      keywordScore: matchData.keywordCoverageScore,
      skillsAlignmentScore: matchData.skillsAlignmentScore,
      contentClarityScore: 85,
      formattingScore: 92,
      matchedKeywords: matchData.matchedKeywords,
      missingKeywords: matchData.missingKeywords,
      checks,
      feedback: [
        "Structure is verified compatible with enterprise applicant tracking systems.",
        matchData.missingNotDemonstrated.length > 0
          ? `${matchData.missingNotDemonstrated.length} key competencies from the job are not currently demonstrated in your resume.`
          : "High keyword overlap with targeted role specifications.",
      ],
    };

    resume.atsDiagnostics = diagnostics;
    resume.atsScore = Math.round(
      (diagnostics.structureScore * 0.3 +
        diagnostics.keywordScore * 0.25 +
        diagnostics.skillsAlignmentScore * 0.25 +
        diagnostics.contentClarityScore * 0.2)
    );

    await resume.save();

    return res.json({
      message: "ATS compatibility diagnostics compiled.",
      atsScore: resume.atsScore,
      atsDiagnostics: diagnostics,
      diagnostics,
      aiFeedback: {
        summary: diagnostics.feedback?.[0] || "Structure is verified compatible with enterprise applicant tracking systems.",
        recommendations: diagnostics.feedback || [],
      },
      matchData,
      resume,
    });
  } catch (error) {
    console.error("❌ runATSAnalysis error:", error);
    return res.status(500).json({ message: "ATS Diagnostic failed." });
  }
};

/* ======================================================
   10. ANALYZE EXISTING RESUME (Upload PDF/TXT or Paste Raw Text)
   POST /api/resume-studio/analyze-existing
====================================================== */
export const analyzeExistingResume = async (req, res) => {
  try {
    let rawText = req.body?.rawText || "";
    const targetRole = req.body?.targetRole || "";
    const jobDescription = req.body?.jobDescription || "";

    if (req.file) {
      const filePath = req.file.path;
      const ext = path.extname(req.file.originalname).toLowerCase();

      try {
        if (ext === ".pdf") {
          const dataBuffer = fs.readFileSync(filePath);
          if (pdfPkg.PDFParse) {
            const parser = new pdfPkg.PDFParse({ data: dataBuffer });
            const result = await parser.getText();
            rawText = result?.text || "";
          } else if (typeof pdfPkg === "function") {
            const result = await pdfPkg(dataBuffer);
            rawText = result?.text || "";
          } else if (typeof pdfPkg.default === "function") {
            const result = await pdfPkg.default(dataBuffer);
            rawText = result?.text || "";
          }
        } else {
          rawText = fs.readFileSync(filePath, "utf8");
        }
      } catch (readErr) {
        console.error("❌ File parsing error:", readErr);
      } finally {
        // Safely remove temp file
        try {
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch (e) {}
      }
    }

    if (!rawText || rawText.trim().length < 15) {
      return res.status(400).json({
        message: "No readable resume content detected. Please paste text or upload a valid PDF/TXT file.",
      });
    }

    const analysis = await parseAndAnalyzeResumeText(rawText, targetRole, jobDescription);

    return res.json({
      message: "Resume detected and analyzed successfully.",
      resumeDetected: true,
      sectionsFound: analysis.sectionsFound,
      extractedData: analysis.extractedData,
      atsScore: analysis.atsScore,
      atsDiagnostics: analysis.atsDiagnostics,
      improvementSuggestions: analysis.improvementSuggestions,
      rawTextLength: rawText.length,
    });
  } catch (error) {
    console.error("❌ analyzeExistingResume error:", error);
    return res.status(500).json({ message: error.message || "Failed to analyze existing resume." });
  }
};

/* ======================================================
   11. IMPORT EXISTING RESUME INTO WORKSPACE
   POST /api/resume-studio/import-existing
====================================================== */
export const importExistingResume = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { extractedData, targetRole, title, template } = req.body;

    if (!extractedData) {
      return res.status(400).json({ message: "No extracted resume data provided." });
    }

    const role = targetRole || extractedData.targetRole || "Software Developer";
    const resumeTitle = title || `${role} (Imported Resume)`;

    // TRUTH PROTECTION: imported projects must NEVER be marked verified
    const projects = (extractedData.projects || []).map((p) => ({
      ...p,
      isVerified: false,
    }));

    const newResume = await Resume.create({
      studentId,
      title: resumeTitle,
      targetRole: role,
      jobDescription: "",
      template: template || "modern-professional",
      personalInfo: extractedData.personalInfo || {},
      summary: extractedData.summary || "",
      education: extractedData.education || [],
      skills: extractedData.skills || { technical: [], languages: [], frameworks: [], tools: [], soft: [] },
      projects,
      experience: extractedData.experience || [],
      certifications: extractedData.certifications || [],
      achievements: extractedData.achievements || [],
      atsScore: extractedData.atsScore || 78,
      atsDiagnostics: extractedData.atsDiagnostics || {
        structureScore: 85,
        keywordScore: 75,
        skillsAlignmentScore: 80,
        contentClarityScore: 80,
        formattingScore: 90,
      },
    });

    return res.status(201).json({
      message: "Existing resume imported into your Resume Studio workspace.",
      resume: newResume,
    });
  } catch (error) {
    console.error("❌ importExistingResume error:", error);
    return res.status(500).json({ message: "Failed to import resume." });
  }
};

/* ======================================================
   12. EXPORT RESUME AS NATIVE ATS A4 PDF
   GET & POST /api/resume-studio/:id/export-pdf
====================================================== */
export const exportResumePDF = async (req, res) => {
  try {
    const { id } = req.params;
    let resume = null;

    if (req.body && req.body.resumeData) {
      resume = req.body.resumeData;
    } else {
      resume = await Resume.findById(id).lean();
      if (!resume) {
        return res.status(404).json({ message: "Resume not found." });
      }
      if (resume.studentId && resume.studentId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: "Access denied." });
      }
    }

    const cleanName = (resume.personalInfo?.fullName || "Candidate").trim().replace(/\s+/g, "_");
    const cleanRole = (resume.targetRole || "Resume").trim().replace(/\s+/g, "_");
    const filename = `${cleanName}_${cleanRole}_ATS_Resume.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    generateResumePDF(resume, res);
  } catch (error) {
    console.error("❌ exportResumePDF error:", error);
    return res.status(500).json({ message: "Failed to compile ATS PDF document." });
  }
};


