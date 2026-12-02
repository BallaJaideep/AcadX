import FinalSubmission from "../models/FinalSubmission.model.js";
import Project from "../models/Project.model.js";
import User from "../models/user.model.js";
import PointsHistory from "../models/PointsHistory.model.js";
import AIEvaluation from "../models/AIEvaluation.model.js";
import ProjectHealthSnapshot from "../models/ProjectHealthSnapshot.model.js";
import mongoose from "mongoose";
import { evaluateFinalProject } from "../services/aiEvaluation.service.js";

/* ======================================================
   STUDENT — SUBMIT FINAL PROJECT
   POST /api/final-submission/submit/:projectId
====================================================== */
export const submitFinalProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const studentId = req.user._id;

    // ✅ Validate projectId
    if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
      return res.status(400).json({
        message: "Valid project ID is required",
      });
    }

    // ✅ Validate files
    if (!req.files?.ppt || !req.files?.document) {
      return res.status(400).json({
        message: "Both PPT and document files are required",
      });
    }

    // ✅ Ensure project exists and belongs to student
    const project = await Project.findOne({
      _id: projectId,
      studentId,
    });

    if (!project) {
      return res.status(404).json({
        message: "Project not found or access denied",
      });
    }

    // ✅ File paths (Matches multer uploadDir)
    const pptPath = `/uploads/final-submissions/${req.files.ppt[0].filename}`;
    const documentPath = `/uploads/final-submissions/${req.files.document[0].filename}`;

    // ✅ Upsert final submission (re-submission allowed)
    const submission = await FinalSubmission.findOneAndUpdate(
      { projectId },
      {
        projectId,
        studentId,
        pptPath,
        documentPath,
        status: "submitted",
        remarks: "",
        facultyRemarks: "",
        facultyScore: null,
        finalScore: null,
        reviewedBy: null,
        reviewedAt: null,
        submittedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    // Auto-trigger AI Final Evaluation (non-blocking for UI submission response)
    evaluateFinalProject(projectId, { forceRefresh: true }).catch((evalErr) => {
      console.warn("⚠️ Background AI Final Evaluation on submit:", evalErr.message);
    });

    return res.json({
      message: "Final project submitted successfully",
      submission,
    });
  } catch (error) {
    console.error("❌ submitFinalProject error:", error);
    return res.status(500).json({
      message: "Failed to submit final project",
    });
  }
};

/* ======================================================
   FACULTY / HOD — REVIEW FINAL SUBMISSION & ACADEMIC GRADING
   PATCH /api/final-submission/review/:submissionId
====================================================== */
export const reviewFinalSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { status, remarks, categoryScores } = req.body;
    const reviewerId = req.user._id;

    // ✅ Validate submissionId
    if (!mongoose.Types.ObjectId.isValid(submissionId)) {
      return res.status(400).json({
        message: "Invalid submission ID",
      });
    }

    // ✅ Validate status
    const allowedStatuses = ["approved", "changes_requested"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid review status. Allowed values: 'approved', 'changes_requested'.",
      });
    }

    const submission = await FinalSubmission.findById(submissionId);
    if (!submission) {
      return res.status(404).json({
        message: "Final submission not found",
      });
    }

    // ✅ Enforce Project Mentorship & RBAC
    const project = await Project.findById(submission.projectId);
    if (!project) {
      return res.status(404).json({ message: "Associated project not found." });
    }

    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === reviewerId.toString();
    const isElevated = ["hod", "admin"].includes(req.user.role);

    if (req.user.role === "student") {
      return res.status(403).json({ message: "Students are not authorized to grade final submissions." });
    }

    if (req.user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({
        message: "You are not the assigned mentor for this project.",
      });
    }

    // ─────────────────────────────────────────────────────────
    // ACTION: APPROVED (OFFICIAL ACADEMIC FINALIZATION)
    // ─────────────────────────────────────────────────────────
    if (status === "approved") {
      const maxLimits = {
        technicalImplementation: 20,
        milestoneCompletion: 25,
        submissionQuality: 25,
        githubConsistency: 20,
        timelineAdherence: 10,
      };

      let validatedCategoryScores = {};
      let calculatedFacultyScore = 0;

      if (categoryScores && typeof categoryScores === "object") {
        for (const [key, maxVal] of Object.entries(maxLimits)) {
          const rawVal = categoryScores[key];
          if (rawVal === undefined || rawVal === null || isNaN(rawVal)) {
            return res.status(400).json({
              message: `Missing or invalid score for rubric category '${key}'.`,
            });
          }
          const numVal = Number(rawVal);
          if (numVal < 0 || numVal > maxVal) {
            return res.status(400).json({
              message: `Category score for '${key}' must be between 0 and ${maxVal}. Received: ${numVal}.`,
            });
          }
          validatedCategoryScores[key] = numVal;
          calculatedFacultyScore += numVal;
        }
      } else if (req.body.marks !== undefined) {
        // Fallback for flat score input
        const flatMarks = Number(req.body.marks);
        if (isNaN(flatMarks) || flatMarks < 0 || flatMarks > 100) {
          return res.status(400).json({
            message: "Project score must be a number between 0 and 100.",
          });
        }
        calculatedFacultyScore = Math.round(flatMarks);
        // Distribute proportionally across standard rubric for consistency
        validatedCategoryScores = {
          technicalImplementation: Math.round((calculatedFacultyScore * 20) / 100),
          milestoneCompletion: Math.round((calculatedFacultyScore * 25) / 100),
          submissionQuality: Math.round((calculatedFacultyScore * 25) / 100),
          githubConsistency: Math.round((calculatedFacultyScore * 20) / 100),
          timelineAdherence: Math.max(0, calculatedFacultyScore - (
            Math.round((calculatedFacultyScore * 20) / 100) +
            Math.round((calculatedFacultyScore * 25) / 100) +
            Math.round((calculatedFacultyScore * 25) / 100) +
            Math.round((calculatedFacultyScore * 20) / 100)
          )),
        };
      } else {
        return res.status(400).json({
          message: "Please provide official faculty rubric marks before finalizing.",
        });
      }

      // Authoritative score computation
      const facultyScore = Math.min(100, Math.max(0, calculatedFacultyScore));
      const finalScore = facultyScore;
      const facultyEdited =
        submission.aiRecommendedScore !== null &&
        submission.aiRecommendedScore !== facultyScore;

      // Update submission record
      submission.status = "approved";
      submission.facultyScore = facultyScore;
      submission.finalScore = finalScore;
      submission.facultyCategoryScores = validatedCategoryScores;
      submission.facultyEdited = facultyEdited;
      submission.facultyRemarks = remarks ? remarks.trim() : "";
      submission.remarks = remarks ? remarks.trim() : "";
      submission.reviewedBy = reviewerId;
      submission.reviewedAt = new Date();

      // Complete project status
      project.status = "completed";
      project.progress = 100;
      await project.save();

      // Mark linked AI evaluation as reviewed
      if (submission.aiEvaluationId) {
        await AIEvaluation.findByIdAndUpdate(submission.aiEvaluationId, {
          isFacultyReviewed: true,
        });
      }

      // Idempotent Points & Gamification Administration
      if (!submission.marksAdministered) {
        await User.findByIdAndUpdate(submission.studentId, {
          $inc: { points: finalScore },
        });
        await PointsHistory.create({
          studentId: submission.studentId,
          points: finalScore,
          reason: `Final Project Academic Grade Awarded (${project.title})`,
          sourceType: "final_submission",
          sourceId: submission._id,
        });
        submission.marksAdministered = true;
        submission.pointsAwarded = finalScore;
      } else {
        const pointDifference = finalScore - submission.pointsAwarded;
        if (pointDifference !== 0) {
          await User.findByIdAndUpdate(submission.studentId, {
            $inc: { points: pointDifference },
          });
          await PointsHistory.create({
            studentId: submission.studentId,
            points: pointDifference,
            reason: `Final Project Academic Grade Adjusted (${project.title})`,
            sourceType: "final_submission",
            sourceId: submission._id,
          });
          submission.pointsAwarded = finalScore;
        }
      }

      await submission.save();

      return res.json({
        message: "Final submission evaluated and official academic grade finalized successfully.",
        submission,
      });
    }

    // ─────────────────────────────────────────────────────────
    // ACTION: CHANGES REQUESTED
    // ─────────────────────────────────────────────────────────
    if (status === "changes_requested") {
      submission.status = "changes_requested";
      submission.remarks = remarks ? remarks.trim() : "";
      submission.facultyRemarks = remarks ? remarks.trim() : "";
      submission.reviewedBy = reviewerId;
      submission.reviewedAt = new Date();

      // Ensure finalScore remains unset and unpublished
      submission.finalScore = null;
      submission.facultyScore = null;

      // Project remains in_progress
      project.status = "in_progress";
      await project.save();

      await submission.save();

      return res.json({
        message: "Changes requested from student. Final score remains unpublished.",
        submission,
      });
    }
  } catch (error) {
    console.error("❌ reviewFinalSubmission error:", error);
    return res.status(500).json({
      message: "Failed to review final submission",
      error: error.message,
    });
  }
};

/* ======================================================
   GET FINAL SUBMISSION BY PROJECT (ROLE-APPROPRIATE)
   GET /api/final-submission/project/:projectId
====================================================== */
export const getFinalSubmissionByProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const user = req.user;

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId.toString() === user._id.toString();
    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (user.role === "student" && !isOwner) {
      return res.status(403).json({ message: "You can only access submissions for your own project." });
    }

    if (user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({ message: "You are not the assigned mentor for this project." });
    }

    const submission = await FinalSubmission.findOne({ projectId })
      .populate("studentId", "name email department semester")
      .populate("reviewedBy", "name role department")
      .populate("aiEvaluationId")
      .lean();

    if (!submission) {
      return res.json({ submission: null });
    }

    // Role-Shaped Security Filters
    if (user.role === "student") {
      const isApproved = submission.status === "approved";
      const studentSafeResponse = {
        _id: submission._id,
        projectId: submission.projectId,
        studentId: submission.studentId,
        status: submission.status,
        pptPath: submission.pptPath,
        documentPath: submission.documentPath,
        submittedAt: submission.submittedAt,
        reviewedAt: submission.reviewedAt,
        reviewedBy: submission.reviewedBy,
        remarks: submission.remarks,
        facultyRemarks: submission.facultyRemarks,
        // Expose final academic result only after official faculty finalization
        finalScore: isApproved ? submission.finalScore : null,
        facultyScore: isApproved ? submission.facultyScore : null,
        facultyCategoryScores: isApproved ? submission.facultyCategoryScores : null,
        pointsAwarded: isApproved ? submission.pointsAwarded : null,
        // Expose student-safe AI highlights only
        aiHighlights: submission.aiEvaluationId
          ? {
              verdict: submission.aiEvaluationId.verdict,
              strengths: submission.aiEvaluationId.strengths || [],
              recommendations: submission.aiEvaluationId.recommendations || [],
              academicSummary: submission.aiEvaluationId.academicSummary || "",
            }
          : null,
      };

      return res.json({ submission: studentSafeResponse });
    }

    // Faculty & HOD/Admin see full submission and evaluation dossier
    // Also include git snapshot analytics for GitHub Consistency breakdown
    const snapshots = await ProjectHealthSnapshot.find({ projectId }).sort({ date: 1 }).lean();
    const totalCommits = snapshots.reduce((acc, s) => acc + (s.commitsCount || 0), 0);
    const totalPrs = snapshots.reduce((acc, s) => acc + (s.prsOpened || 0), 0);
    const activeDays = snapshots.filter((s) => (s.commitsCount || 0) > 0).length;

    return res.json({
      submission,
      project: {
        _id: project._id,
        title: project.title,
        problemStatement: project.problemStatement,
        objective: project.objective,
        domain: project.domain,
        techStack: project.techStack,
        githubUrl: project.githubUrl,
        progress: project.progress,
        status: project.status,
      },
      gitMetrics: {
        totalCommits,
        totalPrs,
        activeDays,
        hasRepo: Boolean(project.githubUrl),
      },
    });
  } catch (error) {
    console.error("❌ getFinalSubmissionByProject error:", error);
    return res.status(500).json({
      message: "Failed to fetch final submission",
    });
  }
};
