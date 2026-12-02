import Milestone from "../models/Milestone.model.js";
import Task from "../models/Task.model.js";
import Project from "../models/Project.model.js";
import Complaint from "../models/MilestoneComplaint.model.js";
import { PROJECT_STATUS } from "../constants/projectStatus.js";
import { generateMilestonePlan, AIMilestoneError } from "../services/aiMilestonePlanner.service.js";
import { generateHelpSuggestions } from "../services/aiHelp.service.js";

/* ======================================================
   GET MY MILESTONES (STUDENT / FACULTY)
====================================================== */
export const getMyMilestones = async (req, res) => {
  try {
    const projectFilter =
      req.user.role === "student"
        ? { studentId: req.user._id }
        : { mentorId: req.user._id };

    const projects = await Project.find(projectFilter).lean();
    const response = [];

    for (const project of projects) {
      const milestones = await Milestone.find({
        projectId: project._id,
      })
        .sort({ orderIndex: 1 })
        .lean();

      let projectProgressSum = 0;

      const enrichedMilestones = [];

      for (const m of milestones) {
        const tasks = await Task.find({
          milestoneId: m._id,
        }).lean();

        const totalTasks = tasks.length;
        const doneTasks = tasks.filter(
          (t) => t.status === "completed"
        ).length;

        const progress =
          totalTasks === 0
            ? 0
            : Math.round((doneTasks / totalTasks) * 100);

        projectProgressSum += progress;

        let complaints = [];
        if (req.user.role === "student") {
          complaints = await Complaint.find({
            milestoneId: m._id,
            studentId: req.user._id,
          })
            .sort({ createdAt: -1 })
            .lean();
        }

        enrichedMilestones.push({
          ...m,
          tasks,
          progress,
          complaints,
        });
      }

      /* 🔥 Recalculate project progress */
      const projectProgress =
        milestones.length === 0
          ? 0
          : Math.round(projectProgressSum / milestones.length);

      let newStatus = project.status;
      if (projectProgress === 100) {
        newStatus = PROJECT_STATUS.COMPLETED || "completed";
      } else if (projectProgress > 0) {
        newStatus = PROJECT_STATUS.IN_PROGRESS || "in_progress";
      }

      if (newStatus !== project.status || projectProgress !== project.progress) {
        await Project.findByIdAndUpdate(project._id, {
          progress: projectProgress,
          status: newStatus,
        });
      }

      response.push({
        projectId: project._id,
        project: {
          ...project,
          progress: projectProgress,
          status: newStatus,
        },
        milestones: enrichedMilestones,
      });
    }

    res.json({ projects: response });
  } catch (error) {
    console.error("❌ getMyMilestones error:", error);
    res.status(500).json({ message: "Failed to load milestones" });
  }
};

/* ======================================================
   AI GENERATE WEEKLY MILESTONES (FACULTY / HOD / ADMIN)
====================================================== */
export const generateMilestonesByAI = async (req, res) => {
  try {
    const { projectId } = req.body;
    if (!projectId) {
      return res.status(400).json({ message: "Project ID missing" });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (
      req.user.role === "faculty" &&
      project.mentorId &&
      project.mentorId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "You are not the assigned mentor for this project" });
    }

    const result = await generateMilestonePlan(projectId);
    const milestonesList = Array.isArray(result) ? result : (result.milestones || []);

    return res.json({
      message: "Milestones generated successfully via AI",
      totalMilestones: milestonesList.length,
      milestones: milestonesList,
    });
  } catch (error) {
    if (error instanceof AIMilestoneError) {
      const statusCode =
        error.code === "NOT_APPROVED" || error.code === "INSUFFICIENT_TIMELINE"
          ? 400
          : 502;
      return res.status(statusCode).json({
        message: error.message,
        code: error.code,
      });
    }
    console.error("❌ AI milestone generation error:", error);
    return res.status(500).json({ message: error.message || "Milestone generation failed" });
  }
};

/* ======================================================
   FACULTY UPDATE MILESTONE
   PUT /api/milestones/:id
====================================================== */
export const updateMilestoneByFaculty = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, dueDate, deliverables, phase, weekNumber } = req.body;

    const milestone = await Milestone.findById(id);
    if (!milestone) {
      return res.status(404).json({ message: "Milestone not found" });
    }

    const project = await Project.findById(milestone.projectId);
    if (!project) {
      return res.status(404).json({ message: "Associated project not found" });
    }

    if (
      req.user.role === "faculty" &&
      project.mentorId &&
      project.mentorId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "You are not authorized to edit this milestone" });
    }

    if (title !== undefined) milestone.title = title;
    if (description !== undefined) milestone.description = description;
    if (dueDate !== undefined) milestone.dueDate = dueDate ? new Date(dueDate) : null;
    if (deliverables !== undefined) {
      milestone.deliverables = Array.isArray(deliverables) ? deliverables : [deliverables];
    }
    if (phase !== undefined) milestone.phase = phase;
    if (weekNumber !== undefined) milestone.weekNumber = Number(weekNumber);

    milestone.facultyModified = true;
    await milestone.save();

    return res.json({
      message: "Milestone updated successfully by faculty",
      milestone,
    });
  } catch (error) {
    console.error("❌ updateMilestoneByFaculty error:", error);
    return res.status(500).json({ message: "Failed to update milestone" });
  }
};

/* ======================================================
   FACULTY CREATE CUSTOM MILESTONE
   POST /api/milestones/project/:projectId/custom
====================================================== */
export const createCustomMilestoneByFaculty = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { title, description = "", weekNumber, dueDate, deliverables = [], tasks = [] } = req.body;

    if (!title || !weekNumber) {
      return res.status(400).json({ message: "Title and week number are required" });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (
      req.user.role === "faculty" &&
      project.mentorId &&
      project.mentorId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "You are not authorized to add milestones for this project" });
    }

    const existingCount = await Milestone.countDocuments({ projectId });
    const orderIndex = existingCount + 1;

    const milestone = await Milestone.create({
      projectId,
      title,
      description,
      weekNumber: Number(weekNumber),
      phase: `Week ${weekNumber}`,
      orderIndex,
      dueDate: dueDate ? new Date(dueDate) : null,
      deliverables: Array.isArray(deliverables) ? deliverables : [deliverables],
      isAiGenerated: false,
      facultyModified: true,
      status: "todo",
    });

    const createdTasks = [];
    if (Array.isArray(tasks) && tasks.length > 0) {
      for (const t of tasks) {
        const taskDoc = await Task.create({
          projectId,
          milestoneId: milestone._id,
          title: typeof t === "string" ? t : t.title,
          description: t.description || "",
          estimatedHours: t.estimatedHours || 4,
          complexity: t.complexity || "MEDIUM",
          status: "todo",
        });
        createdTasks.push(taskDoc);
      }
    }

    return res.status(201).json({
      message: "Custom milestone created successfully",
      milestone: {
        ...milestone.toObject(),
        tasks: createdTasks,
      },
    });
  } catch (error) {
    console.error("❌ createCustomMilestoneByFaculty error:", error);
    return res.status(500).json({ message: "Failed to create custom milestone" });
  }
};

/* ======================================================
   FACULTY DELETE SINGLE MILESTONE
   DELETE /api/milestones/:id
====================================================== */
export const deleteMilestoneByFaculty = async (req, res) => {
  try {
    const { id } = req.params;
    const milestone = await Milestone.findById(id);
    if (!milestone) {
      return res.status(404).json({ message: "Milestone not found" });
    }

    const project = await Project.findById(milestone.projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (
      req.user.role === "faculty" &&
      project.mentorId &&
      project.mentorId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "You are not authorized to delete this milestone" });
    }

    await Task.deleteMany({ milestoneId: milestone._id });
    await Complaint.deleteMany({ milestoneId: milestone._id });
    await milestone.deleteOne();

    return res.json({ message: "Milestone deleted successfully" });
  } catch (error) {
    console.error("❌ deleteMilestoneByFaculty error:", error);
    return res.status(500).json({ message: "Failed to delete milestone" });
  }
};

/* ======================================================
   FACULTY CONFIRM MILESTONE ROADMAP
   POST /api/milestones/project/:projectId/confirm
====================================================== */
export const confirmMilestoneRoadmap = async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    if (
      req.user.role === "faculty" &&
      project.mentorId &&
      project.mentorId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "You are not the assigned mentor for this project" });
    }

    const milestoneCount = await Milestone.countDocuments({ projectId });
    if (milestoneCount === 0) {
      return res.status(400).json({
        message: "Cannot confirm roadmap with zero milestones. Generate or add milestones first.",
      });
    }

    project.status = PROJECT_STATUS.IN_PROGRESS || "in_progress";
    await project.save();

    const milestones = await Milestone.find({ projectId }).sort({ orderIndex: 1 }).lean();
    const milestoneIds = milestones.map((m) => m._id);
    const tasks = await Task.find({ milestoneId: { $in: milestoneIds } }).lean();

    const enrichedMilestones = milestones.map((m) => ({
      ...m,
      tasks: tasks.filter((t) => t.milestoneId.toString() === m._id.toString()),
    }));

    return res.json({
      message: "Milestone roadmap confirmed and launched into execution successfully",
      project,
      milestones: enrichedMilestones,
    });
  } catch (error) {
    console.error("❌ confirmMilestoneRoadmap error:", error);
    return res.status(500).json({ message: "Failed to confirm roadmap" });
  }
};

/* ======================================================
   COMPLETE MILESTONE (STUDENT)
====================================================== */
export const completeMilestone = async (req, res) => {
  try {
    const milestone = await Milestone.findById(req.params.id);
    if (!milestone)
      return res.status(404).json({ message: "Milestone not found" });

    if (milestone.status === "completed")
      return res.json({ message: "Already completed" });

    milestone.status = "completed";
    milestone.completedAt = new Date();
    milestone.completedBy = req.user._id;

    await milestone.save();

    /* 🔄 RECALCULATE PROJECT PROGRESS IMMEDIATELY */
    const allMilestones = await Milestone.find({ projectId: milestone.projectId });
    const totalMilestones = allMilestones.length;
    const completedMS = allMilestones.filter(m => m.status === "completed").length;
    
    // Check tasks for accuracy (optional but safer)
    let totalTasksCount = 0;
    let doneTasksCount = 0;
    
    for(const ms of allMilestones) {
        const tasks = await Task.find({ milestoneId: ms._id });
        totalTasksCount += tasks.length;
        doneTasksCount += tasks.filter(t => t.status === "completed").length;
    }

    const tasksProgress = totalTasksCount === 0 ? 100 : Math.round((doneTasksCount / totalTasksCount) * 100);
    const msProgress = totalMilestones === 0 ? 100 : Math.round((completedMS / totalMilestones) * 100);
    
    // Average both or take tasksProgress as source of truth
    const finalProg = Math.round((tasksProgress + msProgress) / 2);

    await Project.findByIdAndUpdate(milestone.projectId, {
      progress: finalProg,
      status: finalProg === 100 ? "completed" : "in_progress"
    });

    res.json({ message: "Milestone completed successfully", projectStatus: finalProg === 100 ? "completed" : "in_progress" });
  } catch (error) {
    console.error("❌ completeMilestone error:", error);
    res.status(500).json({ message: "Failed to complete milestone" });
  }
};

/* ======================================================
   ASK FOR HELP (STUDENT)
====================================================== */
export const raiseMilestoneComplaint = async (req, res) => {
  try {
    const { milestoneId } = req.params;
    const { reason } = req.body;

    if (!reason)
      return res.status(400).json({ message: "Reason required" });

    const milestone = await Milestone.findById(milestoneId);
    if (!milestone)
      return res.status(404).json({ message: "Milestone not found" });

    const aiSuggestions = await generateHelpSuggestions(reason);

    const complaint = await Complaint.create({
      milestoneId,
      projectId: milestone.projectId,
      studentId: req.user._id,
      reason,
      status: "PENDING",
      aiSuggestions,
    });

    res.status(201).json({
      message: "AI help suggestions generated",
      complaint,
    });
  } catch (error) {
    console.error("❌ raiseMilestoneComplaint error:", error);
    res.status(500).json({ message: "Failed to ask for help" });
  }
};

/* ======================================================
   FACULTY RESOLVES COMPLAINT
====================================================== */
export const resolveComplaint = async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint)
      return res.status(404).json({ message: "Complaint not found" });

    if (complaint.status === "RESOLVED")
      return res.status(400).json({ message: "Already resolved" });

    complaint.status = "RESOLVED";
    complaint.facultyResponse = req.body.response || "";
    complaint.resolvedBy = req.user._id;
    complaint.resolvedAt = new Date();

    await complaint.save();

    res.json({ message: "Complaint resolved", complaint });
  } catch (error) {
    console.error("❌ resolveComplaint error:", error);
    res.status(500).json({ message: "Failed to resolve complaint" });
  }
};

/* ======================================================
   STUDENT ACCEPTS AI HELP
====================================================== */
export const acceptAIHelp = async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint)
      return res.status(404).json({ message: "Complaint not found" });

    if (complaint.studentId.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "Not your complaint" });

    complaint.status = "RESOLVED";
    complaint.facultyResponse = "Resolved using AI suggestions";
    complaint.resolvedBy = req.user._id;
    complaint.resolvedAt = new Date();

    await complaint.save();

    res.json({ message: "Resolved using AI help", complaint });
  } catch (error) {
    console.error("❌ acceptAIHelp error:", error);
    res.status(500).json({ message: "Failed to accept AI help" });
  }
};

/* ======================================================
   STUDENT REOPENS COMPLAINT
====================================================== */
export const reopenComplaint = async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint)
      return res.status(404).json({ message: "Complaint not found" });

    if (complaint.status !== "RESOLVED")
      return res.status(400).json({
        message: "Only resolved complaints can be reopened",
      });

    if (complaint.studentId.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "Not allowed" });

    complaint.status = "REOPENED";
    complaint.reopenedAt = new Date();

    await complaint.save();

    res.json({ message: "Complaint reopened", complaint });
  } catch (error) {
    console.error("❌ reopenComplaint error:", error);
    res.status(500).json({ message: "Failed to reopen complaint" });
  }
};

/* ======================================================
   DELETE ALL MILESTONES FOR A PROJECT (FACULTY)
====================================================== */
export const deleteMilestonesByProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    
    // Authorization is handled by route middleware
    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const milestones = await Milestone.find({ projectId });
    const milestoneIds = milestones.map(m => m._id);

    await Task.deleteMany({ milestoneId: { $in: milestoneIds } });
    await Complaint.deleteMany({ milestoneId: { $in: milestoneIds } });
    await Milestone.deleteMany({ projectId });

    res.json({ message: "Milestones deleted successfully" });
  } catch (error) {
    console.error("❌ deleteMilestonesByProject error:", error);
    res.status(500).json({ message: "Failed to delete milestones" });
  }
};

/* ======================================================
   COMPLETE ALL MILESTONES FOR A PROJECT (STUDENT)
====================================================== */
export const completeAllProjectMilestones = async (req, res) => {
  try {
    const { projectId } = req.params;
    
    // Authorization is handled by route middleware
    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found" });

    const milestones = await Milestone.find({ projectId });
    for (const m of milestones) {
      if (m.status !== "completed") {
        m.status = "completed";
        m.completedAt = new Date();
        m.completedBy = req.user._id;
        await m.save();
      }
      
      // Complete any incomplete tasks
      await Task.updateMany({ milestoneId: m._id, status: { $ne: "completed" } }, { status: "completed" });
    }

    // 🔥 Explicitly marked as submitted/completed
    project.status = "completed";
    project.progress = 100;
    await project.save();

    res.json({ message: "All milestones completed and project finalized successfully" });
  } catch (error) {
    console.error("❌ completeAllProjectMilestones error:", error);
    res.status(500).json({ message: "Failed to complete all milestones" });
  }
};

/* ======================================================
   COMPLETE ALL TASKS IN A MILESTONE (STUDENT)
====================================================== */
export const completeAllMilestoneTasks = async (req, res) => {
  try {
    const { id: milestoneId } = req.params;
    
    // Authorization is handled by route middleware
    const milestone = await Milestone.findById(milestoneId);
    if (!milestone) return res.status(404).json({ message: "Milestone not found" });

    // Mark all pending tasks as completed
    await Task.updateMany(
      { milestoneId, status: { $ne: "completed" } }, 
      { status: "completed" }
    );

    res.json({ message: "All tasks completed successfully" });
  } catch (error) {
    console.error("❌ completeAllMilestoneTasks error:", error);
    res.status(500).json({ message: "Failed to complete all tasks" });
  }
};

/* ======================================================
   GET MILESTONES BY PROJECT ID
   GET /api/milestones/project/:projectId
====================================================== */
export const getMilestonesByProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const user = req.user;

    const project = await Project.findById(projectId).lean();
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isOwner = project.studentId?.toString() === user._id.toString();
    const isMentor = project.mentorId && project.mentorId.toString() === user._id.toString();
    const isElevated = ["hod", "admin", "faculty"].includes(user.role);

    if (!isOwner && !isMentor && !isElevated) {
      return res.status(403).json({ message: "Access denied to project milestones" });
    }

    const milestones = await Milestone.find({ projectId }).sort({ orderIndex: 1 }).lean();
    const enrichedMilestones = [];

    for (const m of milestones) {
      const tasks = await Task.find({ milestoneId: m._id }).lean();
      const totalTasks = tasks.length;
      const doneTasks = tasks.filter((t) => t.status === "completed").length;
      const progress = totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);

      const complaints = await Complaint.find({ milestoneId: m._id }).sort({ createdAt: -1 }).lean();

      enrichedMilestones.push({
        ...m,
        tasks,
        progress,
        complaints,
      });
    }

    return res.json({
      project,
      milestones: enrichedMilestones,
    });
  } catch (error) {
    console.error("❌ getMilestonesByProject error:", error);
    return res.status(500).json({ message: "Failed to load project milestones", error: error.message });
  }
};

