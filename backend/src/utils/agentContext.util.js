// src/utils/agentContext.util.js
import Project from "../models/Project.model.js";
import User from "../models/user.model.js";
import Milestone from "../models/Milestone.model.js";
import Task from "../models/Task.model.js";
import Submission from "../models/Submission.model.js";
import FinalSubmission from "../models/FinalSubmission.model.js";
import ProjectHealthSnapshot from "../models/ProjectHealthSnapshot.model.js";
import AIProjectReview from "../models/AIProjectReview.model.js";
import AIProgressReview from "../models/AIProgressReview.model.js";
import MilestoneComplaint from "../models/MilestoneComplaint.model.js";

/**
 * Builds factual, structured academic context for the AI Project Review Agent.
 * @param {string} projectId 
 * @param {string} studentId 
 * @returns {Promise<object>}
 */
export const buildProjectReviewContext = async (projectId, studentId) => {
  const project = await Project.findById(projectId).lean();
  if (!project) throw new Error("Project not found");

  const student = await User.findById(studentId || project.studentId).lean();
  if (!student) throw new Error("Student user record not found");

  // Fetch past review history in chronological order
  const previousReviews = await AIProjectReview.find({ projectId })
    .sort({ reviewVersion: 1 })
    .select("reviewVersion decision suitabilityScore strengths concerns recommendations studentFeedback reviewedAt")
    .lean();

  return {
    student: {
      id: student._id.toString(),
      name: student.name,
      department: student.department || project.department || "General Engineering",
      semester: student.semester || project.semester || 1,
      skills: Array.isArray(student.skills) ? student.skills : [],
      registrationNumber: student.registrationNumber || "N/A",
    },
    project: {
      id: project._id.toString(),
      title: project.title || "Untitled Project",
      description: project.description || project.problemStatement || "",
      problemStatement: project.problemStatement || project.description || "",
      objective: project.objective || "",
      outcome: project.outcome || "",
      budget: project.budget || "Minimal",
      domain: project.domain || "Technology",
      techStack: Array.isArray(project.techStack) ? project.techStack : [],
      projectType: project.projectType || "mini",
      semester: project.semester || student.semester || 1,
      department: project.department || student.department || "General Engineering",
      status: project.status,
    },
    reviewHistory: previousReviews.map((r) => ({
      version: r.reviewVersion,
      decision: r.decision,
      suitabilityScore: r.suitabilityScore,
      strengths: r.strengths || [],
      concerns: r.concerns || [],
      recommendations: r.recommendations || [],
      reviewedAt: r.reviewedAt,
    })),
  };
};

/**
 * Builds structured context for AI Milestone Planning Agent using faculty-approved project scope.
 * @param {string} projectId 
 * @returns {Promise<object>}
 */
export const buildMilestonePlanningContext = async (projectId) => {
  const project = await Project.findById(projectId)
    .populate("studentId", "name department semester skills")
    .populate("mentorId", "name email department")
    .lean();

  if (!project) throw new Error("Project not found");

  return {
    project: {
      id: project._id.toString(),
      title: project.title,
      domain: project.domain,
      techStack: Array.isArray(project.techStack) ? project.techStack : [],
      description: project.description || project.problemStatement || "",
      problemStatement: project.problemStatement || project.description || "",
      objective: project.objective,
      outcome: project.outcome,
      projectType: project.projectType,
      semester: project.semester,
      department: project.department,
    },
    student: {
      name: project.studentId?.name || "Student",
      department: project.studentId?.department || project.department,
      semester: project.studentId?.semester || project.semester,
      skills: project.studentId?.skills || [],
    },
    mentor: project.mentorId
      ? {
          name: project.mentorId.name,
          department: project.mentorId.department,
        }
      : null,
  };
};

/**
 * Builds multi-source factual evidence context for the AI Progress Monitoring Agent.
 * @param {string} projectId 
 * @returns {Promise<object>}
 */
export const buildProgressMonitoringContext = async (projectId) => {
  const project = await Project.findById(projectId)
    .populate("studentId", "name email department semester skills registrationNumber")
    .populate("mentorId", "name email department")
    .lean();

  if (!project) throw new Error("Project not found");

  // Milestones & Tasks
  const milestones = await Milestone.find({ projectId }).sort({ orderIndex: 1 }).lean();
  const milestoneIds = milestones.map((m) => m._id);

  const tasks = await Task.find({ milestoneId: { $in: milestoneIds } }).lean();

  const totalMilestones = milestones.length;
  const completedMilestones = milestones.filter((m) => m.status === "completed").length;

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "completed").length;

  // Milestone Submissions (weekly demos and docs)
  const submissions = await Submission.find({ projectId }).sort({ createdAt: 1 }).lean();

  // Milestone Complaints / Roadblocks
  const complaints = await MilestoneComplaint.find({ projectId }).sort({ createdAt: -1 }).lean();

  // GitHub Metrics & Snapshots (last 30 days)
  const pastSnapshots = await ProjectHealthSnapshot.find({ projectId })
    .sort({ date: -1 })
    .limit(30)
    .lean();

  const totalCommitsIn30Days = pastSnapshots.reduce((acc, s) => acc + (s.commitsCount || 0), 0);
  const totalPrsIn30Days = pastSnapshots.reduce((acc, s) => acc + (s.prsOpened || 0), 0);
  const totalIssuesIn30Days = pastSnapshots.reduce((acc, s) => acc + (s.issuesActivity || 0), 0);

  return {
    project: {
      id: project._id.toString(),
      title: project.title,
      description: project.description || "",
      problemStatement: project.problemStatement || "",
      objective: project.objective || "",
      outcome: project.outcome || "",
      domain: project.domain || "",
      projectType: project.projectType || "mini_project",
      techStack: project.techStack || [],
      status: project.status,
      progressSignal: project.progress || 0,
      currentHealthScore: project.currentHealthScore ?? 100,
      healthStatus: project.healthStatus || "Healthy",
      githubUrl: project.githubUrl || "",
      createdAt: project.createdAt,
      startDate: project.startDate || project.createdAt,
      endDate: project.endDate || null,
    },
    student: {
      id: project.studentId?._id?.toString() || "",
      name: project.studentId?.name || "Student",
      department: project.studentId?.department || "",
      semester: project.studentId?.semester || 1,
      skills: project.studentId?.skills || [],
      registrationNumber: project.studentId?.registrationNumber || "",
    },
    mentor: project.mentorId
      ? {
          id: project.mentorId._id.toString(),
          name: project.mentorId.name,
          department: project.mentorId.department,
        }
      : null,
    milestonesSummary: {
      total: totalMilestones,
      completed: completedMilestones,
      pending: totalMilestones - completedMilestones,
      list: milestones.map((m) => {
        const isDelayed =
          m.dueDate && m.completedAt
            ? new Date(m.completedAt) > new Date(m.dueDate)
            : m.dueDate && !m.completedAt && new Date() > new Date(m.dueDate);

        return {
          id: m._id.toString(),
          weekNumber: m.weekNumber,
          title: m.title,
          description: m.description,
          status: m.status,
          isAiGenerated: Boolean(m.isAiGenerated),
          facultyModified: Boolean(m.facultyModified),
          deliverables: m.deliverables || [],
          dueDate: m.dueDate || null,
          completedAt: m.completedAt || null,
          isDelayed: Boolean(isDelayed),
        };
      }),
    },
    tasksSummary: {
      total: totalTasks,
      completed: completedTasks,
      pending: totalTasks - completedTasks,
      completionRate: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
      list: tasks.map((t) => ({
        id: t._id.toString(),
        milestoneId: t.milestoneId.toString(),
        title: t.title,
        status: t.status,
        priority: t.priority || "medium",
        estimatedHours: t.estimatedHours || 4,
        complexity: t.complexity || "MEDIUM",
        dueDate: t.dueDate || null,
      })),
    },
    weeklySubmissions: submissions.map((s) => ({
      id: s._id.toString(),
      milestoneId: s.milestoneId?.toString() || "",
      liveDemoLink: s.liveDemoLink || "",
      documentLink: s.documentLink || "",
      hasLiveDemoLink: Boolean(s.liveDemoLink),
      hasDocumentLink: Boolean(s.documentLink),
      status: s.status || "submitted",
      remarks: s.remarks || "",
      facultyFeedback: s.feedback || s.facultyFeedback || "",
      submittedAt: s.createdAt,
    })),
    roadblocksAndComplaints: complaints.map((c) => ({
      id: c._id.toString(),
      milestoneId: c.milestoneId.toString(),
      reason: c.reason,
      status: c.status,
      hasFacultyResponse: Boolean(c.facultyResponse),
      createdAt: c.createdAt,
    })),
    githubEvidence: {
      hasRepo: Boolean(project.githubUrl),
      repoUrl: project.githubUrl || null,
      totalCommitsIn30Days,
      totalPrsIn30Days,
      totalIssuesIn30Days,
      currentHealthScore: project.currentHealthScore ?? 100,
      healthStatus: project.healthStatus || "Healthy",
      activeDaysCount: pastSnapshots.filter((s) => (s.commitsCount || 0) > 0).length,
      recentSnapshotsCount: pastSnapshots.length,
    },
  };
};

/**
 * Builds comprehensive multi-lifecycle academic context for the AI Final Project Evaluation Agent.
 * @param {string} projectId 
 * @returns {Promise<object>}
 */
export const buildFinalEvaluationContext = async (projectId) => {
  const project = await Project.findById(projectId)
    .populate("studentId", "name email department semester skills")
    .populate("mentorId", "name email department")
    .populate("facultyInterventions.facultyId", "name role department")
    .lean();

  if (!project) throw new Error("Project not found");

  const [milestones, tasks, submissions, finalSubmission, progressReviews, snapshots] =
    await Promise.all([
      Milestone.find({ projectId }).sort({ weekNumber: 1 }).lean(),
      Task.find({ projectId }).lean(),
      Submission.find({ projectId }).lean(),
      FinalSubmission.findOne({ projectId }).lean(),
      AIProgressReview.find({ projectId }).sort({ reviewVersion: 1 }).lean(),
      ProjectHealthSnapshot.find({ projectId }).sort({ date: -1 }).lean(),
    ]);

  const totalMilestones = milestones.length;
  const completedMilestones = milestones.filter((m) => m.status === "completed").length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "completed" || t.status === "done").length;
  const totalCommits = snapshots.reduce((acc, s) => acc + (s.commitsCount || 0), 0);

  return {
    student: {
      id: project.studentId?._id?.toString(),
      name: project.studentId?.name || "Student",
      department: project.studentId?.department || project.department,
      semester: project.studentId?.semester || project.semester,
      skills: project.studentId?.skills || [],
    },
    project: {
      id: project._id.toString(),
      title: project.title,
      domain: project.domain,
      techStack: Array.isArray(project.techStack) ? project.techStack : [],
      problemStatement: project.problemStatement,
      objective: project.objective,
      outcome: project.outcome,
      projectType: project.projectType,
      semester: project.semester,
      department: project.department,
      status: project.status,
      githubUrl: project.githubUrl || "",
    },
    mentor: project.mentorId
      ? {
          name: project.mentorId.name,
          department: project.mentorId.department,
        }
      : null,
    milestoneRecord: {
      totalMilestones,
      completedMilestones,
      completionPercentage: totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0,
      milestones: milestones.map((m) => ({
        weekNumber: m.weekNumber,
        title: m.title,
        deliverables: m.deliverables || [],
        status: m.status,
        completedAt: m.completedAt,
      })),
    },
    taskExecution: {
      totalTasks,
      completedTasks,
      taskCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    },
    finalSubmissionArtifacts: finalSubmission
      ? {
          id: finalSubmission._id.toString(),
          hasPpt: Boolean(finalSubmission.pptPath),
          pptPath: finalSubmission.pptPath || "",
          hasDocument: Boolean(finalSubmission.documentPath),
          documentPath: finalSubmission.documentPath || "",
          remarks: finalSubmission.remarks || "",
          submittedAt: finalSubmission.createdAt || finalSubmission.updatedAt,
          status: finalSubmission.status,
        }
      : null,
    progressTrajectory: {
      reviewCount: progressReviews.length,
      latestStatus: progressReviews.length > 0 ? progressReviews[progressReviews.length - 1].overallStatus : "UNKNOWN",
      unresolvedRisks: progressReviews.length > 0 ? progressReviews[progressReviews.length - 1].risks || [] : [],
    },
    facultyGuidanceHistory: (project.facultyInterventions || []).map((i) => ({
      type: i.type,
      message: i.message,
      actionRequired: i.actionRequired,
      blockerRef: i.blockerRef,
      createdAt: i.createdAt,
    })),
    githubCodeEvidence: {
      repoUrl: project.githubUrl || "",
      hasRepo: Boolean(project.githubUrl),
      totalCommitsRecorded: totalCommits,
      currentHealthScore: project.currentHealthScore || 100,
      healthStatus: project.healthStatus || "Healthy",
    },
  };
};

