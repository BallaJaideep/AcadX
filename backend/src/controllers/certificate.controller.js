// src/controllers/certificate.controller.js
import Certificate from "../models/Certificate.model.js";
import Project from "../models/Project.model.js";
import FinalSubmission from "../models/FinalSubmission.model.js";
import User from "../models/user.model.js";
import mongoose from "mongoose";

/**
 * Generates an official verifiable certificate for a finalized project.
 * POST /api/certificate/generate/:projectId
 */
export const generateProjectCertificate = async (req, res) => {
  try {
    const { projectId } = req.params;
    const user = req.user;

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return res.status(400).json({ message: "Invalid project ID." });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found." });
    }

    // RBAC: Project owner, assigned mentor, or HOD/Admin
    const isOwner = project.studentId.toString() === user._id.toString();
    const isMentor = project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (!isOwner && !isMentor && !isElevated) {
      return res.status(403).json({ message: "Access denied to project certificate." });
    }

    // Must be finalized with authoritative finalScore
    const submission = await FinalSubmission.findOne({ projectId });
    if (!submission || submission.status !== "approved" || submission.finalScore === null) {
      return res.status(400).json({
        message: "Certificate cannot be generated. Project evaluation has not been officially finalized by faculty.",
      });
    }

    // Return existing certificate if already generated
    let existingCert = await Certificate.findOne({ projectId });
    if (existingCert) {
      return res.json({
        message: "Certificate retrieved successfully.",
        certificate: existingCert,
      });
    }

    const student = await User.findById(project.studentId);
    const mentor = project.mentorId ? await User.findById(project.mentorId) : null;

    const certData = Certificate.createCertificateData(project, student, mentor, submission);
    const certificate = await Certificate.create(certData);

    return res.status(201).json({
      message: "Academic completion certificate generated successfully.",
      certificate,
    });
  } catch (error) {
    console.error("❌ generateProjectCertificate error:", error);
    return res.status(500).json({ message: "Failed to generate certificate.", error: error.message });
  }
};

/**
 * Public Verification Endpoint for Employers/Institutions.
 * GET /api/certificate/verify/:serialNumber
 */
export const verifyCertificate = async (req, res) => {
  try {
    const { serialNumber } = req.params;

    if (!serialNumber || !serialNumber.trim()) {
      return res.status(400).json({ message: "Certificate serial number is required." });
    }

    const certificate = await Certificate.findOne({
      $or: [
        { serialNumber: serialNumber.trim() },
        { verificationHash: serialNumber.trim() },
      ],
    })
      .populate("studentId", "name email department")
      .populate("mentorId", "name department role")
      .populate("projectId", "title domain techStack githubUrl")
      .lean();

    if (!certificate) {
      return res.status(404).json({
        isValid: false,
        message: "Certificate verification failed. No record matching this serial number exists.",
      });
    }

    return res.json({
      isValid: true,
      message: "Certificate verified successfully against institutional records.",
      certificate: {
        serialNumber: certificate.serialNumber,
        projectTitle: certificate.projectTitle,
        studentName: certificate.studentName,
        mentorName: certificate.mentorName,
        department: certificate.department,
        finalScore: certificate.finalScore,
        verdict: certificate.verdict,
        categoryScores: certificate.categoryScores,
        issuedAt: certificate.issuedAt,
        verificationHash: certificate.verificationHash,
        githubUrl: certificate.projectId?.githubUrl || null,
        domain: certificate.projectId?.domain || null,
      },
    });
  } catch (error) {
    console.error("❌ verifyCertificate error:", error);
    return res.status(500).json({ message: "Verification service error." });
  }
};
