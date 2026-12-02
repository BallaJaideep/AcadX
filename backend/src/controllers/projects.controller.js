import Project from "../models/Project.model.js";
import MentorRequest from "../models/MentorRequest.model.js";
import AIProjectReview from "../models/AIProjectReview.model.js";
import AIProgressReview from "../models/AIProgressReview.model.js";
import AIEvaluation from "../models/AIEvaluation.model.js";
import { PROJECT_STATUS } from "../constants/projectStatus.js";
import { generateProjectDetails } from "../services/aiProject.service.js";
import { reviewProjectProposal, AIReviewError } from "../services/aiProjectReview.service.js";
import { evaluateProjectProgress, AIProgressReviewError } from "../services/aiProgressReview.service.js";
import { evaluateFinalProject, AIEvaluationError } from "../services/aiEvaluation.service.js";
import PDFDocument from "pdfkit";

// POST /api/projects
export const createProject = async (req, res) => {
  try {
    const { domain, techStack, projectType, semester, department: bodyDept, description, problemStatement } = req.body;

    console.log(`🤖 High-Fidelity AI Generation triggered for studentId: ${req.user._id}`);
    
    // Use department from body or fall back to user profile
    const department = bodyDept || req.user.department || "General Engineering";
    const initialInput = (problemStatement || description || "").trim();

    // 1. Generate core details (Title, Problem, Objective, etc.)
    const aiDetails = await generateProjectDetails({
      domain: domain || "Technology",
      techStack: techStack || [],
      semester: semester || req.user.semester || 1,
      projectType: projectType || "mini",
      department,
      currentProblemStatement: initialInput,
      description: initialInput,
    });

    const finalProblemStatement = aiDetails.problemStatement || initialInput || "";

    const project = await Project.create({
      title: aiDetails.title,
      description: finalProblemStatement,
      problemStatement: finalProblemStatement,
      objective: aiDetails.objective,
      outcome: aiDetails.outcome,
      budget: aiDetails.budget,
      department,
      domain: domain || "",
      techStack: Array.isArray(techStack) ? techStack : [],
      projectType: projectType || "mini",
      semester: semester || req.user.semester || 1,
      studentId: req.user._id,
      status: PROJECT_STATUS.DRAFT,
    });

    console.log(`✅ AI Project created: ${project._id}`);

    return res.status(201).json({
      message: "Project created successfully with AI assistance",
      project,
    });
  } catch (error) {
    console.error("CreateProject error:", error.message);
    return res.status(500).json({ message: "Server error during AI generation" });
  }
};

// GET /api/projects/my
export const getMyProjects = async (req, res) => {
  try {
    const studentId = req.user._id;

    if (!studentId) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    console.log(`Fetching projects for studentId: ${studentId}`);
    const projects = await Project.find({ studentId }).sort({
      createdAt: -1,
    });
    console.log(`Found ${projects.length} projects.`);

    return res.json({
      projects,
    });
  } catch (error) {
    console.error("❌ getMyProjects error:", error);
    return res.status(500).json({
      message: "Failed to load projects",
    });
  }
};



export const getAssignedProjectsForFaculty = async (req, res) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    // Only faculty-like roles allowed
    if (!["faculty", "hod", "admin"].includes(user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }

    const projects = await Project.find({ mentorId: user._id })
      .populate("studentId", "name email")
      .sort({ createdAt: -1 });

    return res.json({ projects });
  } catch (error) {
    console.error("getAssignedProjectsForFaculty error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};

// GET /api/projects/:id
export const getProjectById = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await Project.findById(id)
      .populate("studentId", "name email role department semester")
      .populate("mentorId", "name email role department")
      .populate("messages.sender", "name role")
      .populate("facultyInterventions.facultyId", "name email role department");

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const projectObj = project.toObject();

    // Security: Filter out confidential faculty notes for student requests
    if (req.user && req.user.role === "student") {
      if (Array.isArray(projectObj.facultyInterventions)) {
        projectObj.facultyInterventions = projectObj.facultyInterventions.filter(
          (item) => !item.isConfidential
        );
      }
    }

    return res.json({ project: projectObj });
  } catch (error) {
    console.error("GetProjectById error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};

export const updateProjectStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["draft", "in_progress", "completed"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const project = await Project.findOne({
      _id: id,
      studentId: req.user._id,
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    project.status = status;
    await project.save();

    res.json({
      message: "Project status updated",
      project,
    });
  } catch (error) {
    console.error("❌ updateProjectStatus error:", error);
    res.status(500).json({ message: "Failed to update project status" });
  }
};

// DELETE /api/projects/:id
export const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await Project.findOne({
      _id: id,
      studentId: req.user._id, // Only owner can delete
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found or unauthorized" });
    }

    await Project.findByIdAndDelete(id);

    console.log(`🗑️ Project deleted: ${id}`);

    res.json({
      message: "Project discarded successfully",
    });
  } catch (error) {
    console.error("❌ deleteProject error:", error.message);
    res.status(500).json({ message: "Failed to delete project" });
  }
};

// GET /api/projects/:id/download
export const downloadProjectReport = async (req, res) => {
  try {
    const { id } = req.params;
    const project = await Project.findById(id).populate("studentId", "name email department");

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const doc = new PDFDocument({ margin: 50 });
    let filename = `${project.title.replace(/\s+/g, "_")}_Industrial_Report.pdf`;
    
    // Set response headers
    res.setHeader('Content-disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-type', 'application/pdf');

    doc.pipe(res);

    // --- PDF CONTENT ---
    
    // Header
    doc
      .fillColor("#0f172a")
      .fontSize(20)
      .text("AcadX PORTAL INDUSTRIAL RECORD", { align: "center" })
      .moveDown(0.5);
    
    doc
      .fontSize(10)
      .fillColor("#64748b")
      .text(`PROJECT ID: ${project._id}`, { align: "center" })
      .text(`GENERATED ON: ${new Date().toLocaleDateString()}`, { align: "center" })
      .moveDown(2);

    // Title
    doc
      .fillColor("#0f172a")
      .fontSize(24)
      .text(project.title, { align: "left" })
      .moveDown(1.5);

    // Sections
    const sections = [
      { label: "INDUSTRIAL PROBLEM ANALYSIS", content: project.problemStatement },
      { label: "STRATEGIC TECHNICAL OBJECTIVES", content: project.objective },
      { label: "DELIVERABLE SPECIFICATIONS & OUTCOME", content: project.outcome },
    ];

    sections.forEach(s => {
      doc
        .fillColor("#0f172a")
        .fontSize(12)
        .text(s.label, { underline: true })
        .moveDown(0.5);
      
      doc
        .fillColor("#1e293b")
        .fontSize(11)
        .text(s.content || "N/A", {
          align: "justify",
          lineGap: 4
        })
        .moveDown(1.5);
    });

    // Budget Box (Dynamic Height)
    const budgetTitle = "RESOURCE BREAKDOWN & ESTIMATED BUDGET";
    const budgetText = project.budget || "Minimal";
    const boxWidth = 500;
    const padding = 20;
    
    // Measure content height
    doc.fontSize(12);
    const titleHeight = doc.heightOfString(budgetTitle, { width: boxWidth - padding * 2 });
    doc.fontSize(10);
    const textHeight = doc.heightOfString(budgetText, { width: boxWidth - padding * 2 });
    const totalBoxHeight = titleHeight + textHeight + padding * 3;

    // Check if drawing this box will exceed the page height, and add a page if needed
    if (doc.y + totalBoxHeight > doc.page.height - 100) {
      doc.addPage();
    }

    const boxY = doc.y;

    // Draw background rect and stroke border
    doc
      .rect(50, boxY, boxWidth, totalBoxHeight)
      .fillAndStroke("#f8fafc", "#e2e8f0");
    
    // Add text inside the box
    doc
      .fillColor("#0f172a")
      .fontSize(12)
      .text(budgetTitle, 60, boxY + padding, { width: boxWidth - padding * 2 })
      .moveDown(0.5);
    
    doc
      .fillColor("#0f172a")
      .fontSize(10)
      .text(budgetText, 60, doc.y, { width: boxWidth - padding * 2 });

    // Set doc.y to the bottom of the box plus some margin
    doc.y = boxY + totalBoxHeight + 20;

    // Footer
    doc
      .fontSize(10)
      .fillColor("#94a3b8")
      .text(`© ${new Date().getFullYear()} AcadX Portal · Industrial Record Verification`, 50, doc.page.height - 70, { align: "center" });

    doc.end();

  } catch (error) {
    console.error("❌ PDF Export error:", error.message);
    res.status(500).json({ message: "Failed to generate PDF report" });
  }
};

/**
 * UPDATE / REGENERATE PROJECT
 * PUT /api/projects/:id
 */
export const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { domain, techStack, department, projectType, semester, regenerate, title, problemStatement, suggestionSteps, description } = req.body;

    const project = await Project.findById(id);
    if (!project) return res.status(404).json({ message: "Project not found" });

    // Ownership check
    if (project.studentId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only modify your own project" });
    }

    const techArray = Array.isArray(techStack)
      ? techStack
      : (techStack || "").split(",").map(t => t.trim()).filter(Boolean);

    const effectiveDesc = (problemStatement || description || project.problemStatement || project.description || "").trim();

    if (regenerate) {
      // Re-run AI generation with new inputs
      console.log(`🔄 AI Re-generation triggered for project: ${id}`);
      const aiDetails = await generateProjectDetails({
        domain: domain || project.domain,
        techStack: techArray.length > 0 ? techArray : project.techStack,
        semester: semester || project.semester,
        projectType: projectType || project.projectType,
        department: department || project.department,
        suggestionSteps: suggestionSteps || project.suggestionSteps || "",
        currentProblemStatement: effectiveDesc,
        description: effectiveDesc,
      });

      const finalProblem = aiDetails.problemStatement || effectiveDesc;

      const updatedProject = await Project.findByIdAndUpdate(id, {
        $set: {
          title: aiDetails.title || title || project.title,
          problemStatement: finalProblem,
          description: finalProblem,
          objective: aiDetails.objective,
          outcome: aiDetails.outcome,
          budget: aiDetails.budget,
          domain: domain || project.domain,
          techStack: techArray.length > 0 ? techArray : project.techStack,
          projectType: projectType || project.projectType,
          semester: semester || project.semester,
          department: department || project.department,
          suggestionSteps: suggestionSteps !== undefined ? suggestionSteps : (project.suggestionSteps || ""),
        }
      }, { new: true, runValidators: false });

      console.log(`✅ AI Regenerated project: ${id}`);

      // Mark the most recent REJECTED_RECREATE request for this project as regenerated
      try {
        await MentorRequest.findOneAndUpdate(
          { projectId: id, status: "REJECTED_RECREATE", projectRegenerated: { $ne: true } },
          { $set: { projectRegenerated: true } },
          { sort: { createdAt: -1 } }
        );
        console.log(`✅ Marked mentor request as projectRegenerated for project: ${id}`);
      } catch (markErr) {
        console.warn(`⚠️ Could not mark request as regenerated: ${markErr.message}`);
      }

      return res.json({ message: "Project regenerated with AI successfully", project: updatedProject });
    }

    // Direct field update (synchronizing problemStatement, description, suggestionSteps, title)
    const updateFields = {
      domain: domain || project.domain,
      techStack: techArray.length > 0 ? techArray : project.techStack,
      department: department || project.department,
      projectType: projectType || project.projectType,
      semester: semester || project.semester,
    };
    if (title !== undefined && title.trim()) updateFields.title = title.trim();
    
    const incomingText = problemStatement !== undefined ? problemStatement : (description !== undefined ? description : undefined);
    if (incomingText !== undefined) {
      updateFields.problemStatement = incomingText.trim();
      updateFields.description = incomingText.trim();
    }
    if (suggestionSteps !== undefined) updateFields.suggestionSteps = suggestionSteps.trim();

    const updatedProject = await Project.findByIdAndUpdate(id, {
      $set: updateFields
    }, { new: true, runValidators: false });

    return res.json({ message: "Project updated successfully", project: updatedProject });
  } catch (error) {
    console.error("updateProject error:", error.message);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

/**
 * POST PROJECT MESSAGE
 * POST /api/projects/:id/message
 */
export const addProjectMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    
    if (!text || !text.trim()) return res.status(400).json({ message: "Message text is required" });

    const project = await Project.findById(id);
    if (!project) return res.status(404).json({ message: "Project not found" });

    // Validate access
    const isOwner = project.studentId.toString() === req.user._id.toString();
    const isMentor = project.mentorId && project.mentorId.toString() === req.user._id.toString();
    
    if (!isOwner && !isMentor) return res.status(403).json({ message: "You are not authorized to post messages here." });

    project.messages.push({
      sender: req.user._id,
      text: text.trim()
    });

    await project.save();
    await project.populate("messages.sender", "name role");

    return res.json({ message: "Message sent successfully", project });
  } catch (error) {
    console.error("addProjectMessage error:", error.message);
    return res.status(500).json({ message: "Failed to send message", error: error.message });
  }
};

/**
 * POST /api/projects/:id/submit-for-review
 * STUDENT submits project for AI Project Review.
 */
export const submitProjectForReview = async (req, res) => {
  try {
    const { id } = req.params;
    const studentId = req.user._id;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Ownership validation
    if (project.studentId.toString() !== studentId.toString()) {
      return res.status(403).json({ message: "You can only submit your own project for review" });
    }

    // Status validation & concurrency lock
    const allowedStatuses = [
      PROJECT_STATUS.DRAFT,
      PROJECT_STATUS.NEEDS_REVISION,
      PROJECT_STATUS.INSUFFICIENT_INFORMATION,
      PROJECT_STATUS.FACULTY_REJECTED,
      PROJECT_STATUS.REJECTED_RECREATE,
      PROJECT_STATUS.REJECTED,
      PROJECT_STATUS.SUITABLE_FOR_FACULTY,
      "draft",
      "needs_revision",
      "insufficient_information",
      "faculty_rejected",
      "rejected_recreate",
      "rejected",
      "suitable_for_faculty",
    ];

    if (project.status === PROJECT_STATUS.AI_REVIEWING || project.status === PROJECT_STATUS.SUBMITTED_TO_AI) {
      return res.status(409).json({
        message: "An AI review is already in progress for this project. Please wait a moment.",
      });
    }

    if (!allowedStatuses.includes(project.status)) {
      return res.status(400).json({
        message: `Cannot submit project for review from current status: '${project.status}'.`,
      });
    }

    const previousStatus = project.status;

    // Set transition status to prevent concurrent double submissions
    project.status = PROJECT_STATUS.AI_REVIEWING;
    await project.save();

    try {
      // Execute AI Project Review Agent workflow
      const reviewRecord = await reviewProjectProposal(project._id, studentId);
      const updatedProject = await Project.findById(id).populate("latestAiReview");

      const reviewObj = reviewRecord.toObject ? reviewRecord.toObject() : { ...reviewRecord };
      if (req.user.role === "student") {
        delete reviewObj.facultySummary;
      }

      return res.json({
        message: "Project proposal evaluated by AI Project Review Agent",
        project: updatedProject,
        review: reviewObj,
      });
    } catch (aiError) {
      console.error("❌ AI Review execution error:", aiError.message);
      // Revert status safely so project is not stuck in AI_REVIEWING
      await Project.findByIdAndUpdate(id, { status: previousStatus });

      const isRetryable = aiError instanceof AIReviewError ? aiError.isRetryable : true;
      return res.status(503).json({
        message: aiError.message || "AI review service is temporarily unavailable. Please retry shortly.",
        isRetryable,
      });
    }
  } catch (error) {
    console.error("submitProjectForReview error:", error);
    return res.status(500).json({ message: "Server error during project review submission" });
  }
};

/**
 * GET /api/projects/:id/ai-review
 * Retrieves latest AI Project Review for project.
 */
export const getProjectAiReview = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Access authorization: Student owner, or Faculty/HOD/Admin
    const isOwner = project.studentId.toString() === user._id.toString();
    const isFacultyOrAdmin = ["faculty", "hod", "admin"].includes(user.role);

    if (!isOwner && !isFacultyOrAdmin) {
      return res.status(403).json({ message: "Not authorized to view AI reviews for this project" });
    }

    const review = await AIProjectReview.findOne({ projectId: id }).sort({ reviewVersion: -1 });
    if (!review) {
      return res.json({ review: null });
    }

    const reviewObj = review.toObject ? review.toObject() : { ...review };
    if (user.role === "student") {
      delete reviewObj.facultySummary;
    }

    return res.json({ review: reviewObj });
  } catch (error) {
    console.error("getProjectAiReview error:", error);
    return res.status(500).json({ message: "Server error loading AI review" });
  }
};

/**
 * GET /api/projects/:id/ai-review/history
 * Retrieves complete chronological review history for project.
 */
export const getProjectAiReviewHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId.toString() === user._id.toString();
    const isFacultyOrAdmin = ["faculty", "hod", "admin"].includes(user.role);

    if (!isOwner && !isFacultyOrAdmin) {
      return res.status(403).json({ message: "Not authorized to view review history for this project" });
    }

    const historyDocs = await AIProjectReview.find({ projectId: id }).sort({ reviewVersion: 1 });
    const history = historyDocs.map((doc) => {
      const obj = doc.toObject ? doc.toObject() : { ...doc };
      if (user.role === "student") {
        delete obj.facultySummary;
      }
      return obj;
    });

    return res.json({ history });
  } catch (error) {
    console.error("getProjectAiReviewHistory error:", error);
    return res.status(500).json({ message: "Server error loading AI review history" });
  }
};

/**
 * POST /api/projects/:id/progress-review
 * Requests an on-demand AI Progress Monitoring assessment.
 */
export const requestProgressReview = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;
    const { forceRefresh = false, _mockGeminiError, _mockGeminiTimeout } = req.body || {};

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // Role check:
    // Student can only request for own project
    // Faculty can only request for assigned project (or HOD/Admin)
    const isOwner = project.studentId.toString() === user._id.toString();
    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (user.role === "student" && !isOwner) {
      return res.status(403).json({ message: "You can only request progress monitoring for your own project" });
    }

    if (user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({ message: "You are not the assigned mentor for this project" });
    }

    const review = await evaluateProjectProgress(id, {
      forceRefresh,
      _mockGeminiError,
      _mockGeminiTimeout,
    });

    return res.json({
      message: "AI Progress Review evaluated successfully",
      review,
    });
  } catch (error) {
    if (error instanceof AIProgressReviewError) {
      const statusMap = {
        PROJECT_NOT_FOUND: 404,
        PROJECT_NOT_ACTIVE: 400,
        GEMINI_CONFIG_ERROR: 500,
        GEMINI_API_FAILURE: 502,
        MALFORMED_AI_OUTPUT: 502,
        INVALID_SCHEMA: 502,
        DB_PERSISTENCE_ERROR: 500,
      };
      const statusCode = statusMap[error.code] || 500;
      return res.status(statusCode).json({
        message: error.message,
        code: error.code,
        isRetryable: error.isRetryable,
      });
    }

    console.error("❌ requestProgressReview unexpected error:", error);
    return res.status(500).json({ message: "Internal server error during progress review" });
  }
};

/**
 * GET /api/projects/:id/progress-review
 * Retrieves latest AI Progress Review for project.
 */
export const getLatestProgressReview = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId.toString() === user._id.toString();
    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (user.role === "student" && !isOwner) {
      return res.status(403).json({ message: "You can only view progress reviews for your own project" });
    }

    if (user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({ message: "You are not the assigned mentor for this project" });
    }

    const review = await AIProgressReview.findOne({ projectId: id }).sort({ reviewVersion: -1 });
    if (!review) {
      return res.json({ review: null });
    }

    return res.json({ review });
  } catch (error) {
    console.error("getLatestProgressReview error:", error);
    return res.status(500).json({ message: "Server error loading progress review" });
  }
};

/**
 * GET /api/projects/:id/progress-review/history
 * Retrieves all chronological AI Progress Reviews for project.
 */
export const getProgressReviewHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId.toString() === user._id.toString();
    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (user.role === "student" && !isOwner) {
      return res.status(403).json({ message: "You can only view progress review history for your own project" });
    }

    if (user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({ message: "You are not the assigned mentor for this project" });
    }

    const history = await AIProgressReview.find({ projectId: id }).sort({ reviewVersion: 1 });

    return res.json({ history });
  } catch (error) {
    console.error("getProgressReviewHistory error:", error);
    return res.status(500).json({ message: "Server error loading progress review history" });
  }
};

/**
 * POST /api/projects/:id/interventions
 * Faculty/Mentor records official intervention, guidance, or blocker acknowledgement.
 */
export const addFacultyIntervention = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;
    const { type, message, actionRequired, blockerRef, isConfidential } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ message: "Intervention message is required." });
    }

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (!isAssignedMentor && !isElevated) {
      return res.status(403).json({
        message: "You are not authorized to record interventions for this project.",
      });
    }

    const intervention = {
      facultyId: user._id,
      type: ["COMMENT", "CORRECTIVE_ACTION", "ACKNOWLEDGE_BLOCKER"].includes(type)
        ? type
        : "COMMENT",
      message: message.trim(),
      actionRequired: actionRequired ? actionRequired.trim() : "",
      blockerRef: blockerRef ? blockerRef.trim() : "",
      isConfidential: Boolean(isConfidential),
      createdAt: new Date(),
    };

    project.facultyInterventions = project.facultyInterventions || [];
    project.facultyInterventions.push(intervention);
    await project.save();

    await project.populate("facultyInterventions.facultyId", "name email role department");

    return res.status(201).json({
      message: "Faculty intervention recorded successfully",
      interventions: project.facultyInterventions,
    });
  } catch (error) {
    console.error("addFacultyIntervention error:", error);
    return res.status(500).json({
      message: "Server error recording intervention",
      error: error.message,
    });
  }
};

/**
 * POST /api/projects/:id/final-evaluation
 * Requests an AI Final Project Evaluation dossier based on all evidence.
 */
export const requestFinalEvaluation = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;
    const { forceRefresh = false, _mockGeminiError, _mockGeminiTimeout } = req.body || {};

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId.toString() === user._id.toString();
    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (user.role === "student" && !isOwner) {
      return res.status(403).json({
        message: "You can only request final evaluation for your own project.",
      });
    }

    if (user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({
        message: "You are not the assigned mentor for this project.",
      });
    }

    // ── GITHUB BACKFILL ────────────────────────────────────────────────────
    // Before evaluating, re-backfill GitHub commit history so the AI context
    // has an accurate commit count from the student's repository.
    // We do this silently — a failure does not block evaluation.
    if (project.githubUrl) {
      try {
        const { backfillGithubHistory } = await import("../services/githubService.js");
        const backfillResult = await backfillGithubHistory(id, project.githubUrl);
        console.log(`🔄 Pre-evaluation GitHub backfill for project ${id}:`, backfillResult);
      } catch (backfillErr) {
        console.warn(`⚠️ GitHub backfill skipped for project ${id}:`, backfillErr.message);
      }
    }
    // ──────────────────────────────────────────────────────────────────────

    const evaluation = await evaluateFinalProject(id, {
      forceRefresh: true, // Always force-refresh after backfill so stale cache is cleared
      _mockGeminiError,
      _mockGeminiTimeout,
    });

    return res.json({
      message: "AI Final Project Evaluation completed successfully",
      evaluation,
    });
  } catch (error) {
    if (error instanceof AIEvaluationError) {
      const statusMap = {
        PROJECT_NOT_FOUND: 404,
        NO_SUBMISSION_FOUND: 400,
        CONCURRENT_EVALUATION_IN_PROGRESS: 409,
        GEMINI_API_FAILURE: 502,
        MALFORMED_AI_OUTPUT: 502,
        INVALID_SCHEMA: 502,
      };
      const statusCode = statusMap[error.code] || 500;
      return res.status(statusCode).json({
        message: error.message,
        code: error.code,
        isRetryable: error.isRetryable,
      });
    }

    console.error("❌ requestFinalEvaluation unexpected error:", error);
    return res.status(500).json({ message: "Internal server error during final evaluation" });
  }
};

/**
 * GET /api/projects/:id/final-evaluation
 * Retrieves the latest AI Final Project Evaluation for the project.
 */
export const getLatestFinalEvaluation = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId.toString() === user._id.toString();
    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (user.role === "student" && !isOwner) {
      return res.status(403).json({
        message: "You can only view evaluation for your own project.",
      });
    }

    if (user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({
        message: "You are not the assigned mentor for this project.",
      });
    }

    const evaluation = await AIEvaluation.findOne({ projectId: id }).sort({ evaluationVersion: -1 });
    if (!evaluation) {
      return res.json({ evaluation: null });
    }

    return res.json({ evaluation });
  } catch (error) {
    console.error("getLatestFinalEvaluation error:", error);
    return res.status(500).json({ message: "Server error loading final evaluation" });
  }
};

/**
 * GET /api/projects/:id/final-evaluation/history
 * Retrieves all chronological AI Final Project Evaluation versions.
 */
export const getFinalEvaluationHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId.toString() === user._id.toString();
    const isAssignedMentor =
      project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin"].includes(user.role);

    if (user.role === "student" && !isOwner) {
      return res.status(403).json({
        message: "You can only view evaluation history for your own project.",
      });
    }

    if (user.role === "faculty" && !isAssignedMentor && !isElevated) {
      return res.status(403).json({
        message: "You are not the assigned mentor for this project.",
      });
    }

    const history = await AIEvaluation.find({ projectId: id }).sort({ evaluationVersion: 1 });

    return res.json({ history });
  } catch (error) {
    console.error("getFinalEvaluationHistory error:", error);
    return res.status(500).json({ message: "Server error loading final evaluation history" });
  }
};

