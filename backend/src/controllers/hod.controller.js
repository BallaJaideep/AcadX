import User from "../models/user.model.js";
import Project from "../models/Project.model.js";
import FinalSubmission from "../models/FinalSubmission.model.js";
import Certificate from "../models/Certificate.model.js";
import mongoose from "mongoose";

/* ======================================================
   HOD DASHBOARD DATA
====================================================== */
export const getHodDashboard = async (req, res) => {
  try {
    const { department } = req.user;
    if (!department) {
       return res.status(400).json({ message: "HOD department not configured. Please update profile." });
    }

    // 1. Department Health Metrics
    const totalStudents = await User.countDocuments({ role: "student", department });
    const totalFaculty = await User.countDocuments({ role: "faculty", department });
    const totalProjects = await Project.countDocuments({ studentId: { $in: await User.find({ department }).distinct("_id") } });
    const completedProjects = await Project.countDocuments({ 
      status: "completed",
      studentId: { $in: await User.find({ department }).distinct("_id") }
    });
    
    const completionRate = totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0;

    // 2. Student Directory (Strictly Departmental & No Mock Data)
    const allStudents = await User.find({ 
      role: "student", 
      department,
      email: { $not: /@university\.edu$/ } 
    })
      .select("name email department semester points profilePhoto")
      .lean();

    for (const student of allStudents) {
        const studentProjects = await Project.find({ studentId: student._id }).select("title status progress mentorId");
        student.projects = studentProjects;
    }

    // 3. Top performers (Only those with points)
    const topStudents = await User.find({ role: "student", department, points: { $gt: 0 } })
      .sort({ points: -1 })
      .limit(5)
      .select("name points");

    // 4. Faculty workload (Real Departmental Data)
    const facultyLoadArr = await User.find({ role: "faculty", department })
      .select("name email currentLoad")
      .lean();

    res.json({
      metrics: {
        totalStudents,
        totalFaculty,
        totalProjects,
        completedProjects,
        completionRate,
        department: department
      },
      allStudents,
      topStudents,
      facultyLoad: facultyLoadArr,
    });
  } catch (err) {
    console.error("HOD Controller Error:", err);
    res.status(500).json({ message: "Failed to load real-time HOD analytics" });
  }
};

// NEW: Get Faculty Details for HOD Audit
export const getFacultyDetails = async (req, res) => {
  try {
    const { facultyId } = req.params;
    const faculty = await User.findById(facultyId).select("-password").lean();
    
    if (!faculty || faculty.role !== "faculty") {
      return res.status(404).json({ message: "Faculty record not found" });
    }

    // List of students mentored by this faculty
    const mentoredStudents = await User.find({ 
      _id: { $in: await Project.find({ mentorId: facultyId }).distinct("studentId") }
    }).select("name email semester department points");

    res.json({ faculty, mentoredStudents });
  } catch (err) {
    console.error("Faculty Audit Error:", err);
    res.status(500).json({ message: "Audit failed: Personnel records inaccessible" });
  }
};

// NEW: Get Student Admin Details for HOD Oversight
export const getStudentDetails = async (req, res) => {
  try {
    const { studentId } = req.params;
    const student = await User.findById(studentId).select("-password").lean();

    if (!student || student.role !== "student") {
      return res.status(404).json({ message: "Student record not found" });
    }

    const projects = await Project.find({ studentId }).populate("mentorId", "name email");

    res.json({ student, projects });
  } catch (err) {
    console.error("Student Oversight Error:", err);
    res.status(500).json({ message: "Audit failed: Administrative dossier inaccessible" });
  }
};

// HOD: Full Faculty Directory
export const getFacultyDirectory = async (req, res) => {
  try {
    const { department } = req.user;
    if (!department) return res.status(400).json({ message: "HOD department not configured." });

    const facultyList = await User.find({ role: "faculty", department })
      .select("name email profilePhoto skills currentLoad createdAt isActive")
      .lean();

    for (const f of facultyList) {
      f.projectCount = await Project.countDocuments({ mentorId: f._id });
      f.completedProjects = await Project.countDocuments({ mentorId: f._id, status: "completed" });
      const mentored = await Project.find({ mentorId: f._id }).distinct("studentId");
      f.studentCount = mentored.length;
    }

    res.json({ faculty: facultyList, total: facultyList.length, department });
  } catch (err) {
    console.error("Faculty Directory Error:", err);
    res.status(500).json({ message: "Failed to load faculty directory" });
  }
};

// HOD: Full Student Directory
export const getStudentDirectory = async (req, res) => {
  try {
    const { department } = req.user;
    if (!department) return res.status(400).json({ message: "HOD department not configured." });

    const studentList = await User.find({ role: "student", department })
      .select("name email profilePhoto semester points badges skills isActive createdAt")
      .lean();

    for (const s of studentList) {
      const projects = await Project.find({ studentId: s._id })
        .select("title status progress")
        .lean();
      s.projects = projects;
      s.activeProject = projects.find(p => p.status !== "completed") || null;
    }

    res.json({ students: studentList, total: studentList.length, department });
  } catch (err) {
    console.error("Student Directory Error:", err);
    res.status(500).json({ message: "Failed to load student directory" });
  }
};

// HOD: Delete Faculty Account
export const deleteFaculty = async (req, res) => {
  try {
    const { id } = req.params;
    const { department } = req.user;
    
    const faculty = await User.findOne({ _id: id, role: "faculty", department });
    if (!faculty) return res.status(404).json({ message: "Faculty not found in your department." });

    await User.findByIdAndDelete(id);
    // Unassign mentor from projects
    await Project.updateMany({ mentorId: id }, { $unset: { mentorId: "" } });

    res.json({ message: "Faculty account deleted successfully." });
  } catch (err) {
    console.error("Delete Faculty Error:", err);
    res.status(500).json({ message: "Failed to delete faculty." });
  }
};

// HOD: Delete Student Account
export const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const { department } = req.user;

    const student = await User.findOne({ _id: id, role: "student", department });
    if (!student) return res.status(404).json({ message: "Student not found in your department." });

    await User.findByIdAndDelete(id);
    // Delete their projects
    await Project.deleteMany({ studentId: id });

    res.json({ message: "Student account deleted successfully." });
  } catch (err) {
    console.error("Delete Student Error:", err);
    res.status(500).json({ message: "Failed to delete student." });
  }
};

/* ======================================================
   PHASE 13B: ACCREDITATION ANALYTICS & REPORTS (NAAC / NBA)
====================================================== */
export const getDepartmentAccreditationAnalytics = async (req, res) => {
  try {
    const { department } = req.user;
    if (!department) {
      return res.status(400).json({ message: "HOD department not configured." });
    }

    // 1. Department Personnel
    const deptStudents = await User.find({ role: "student", department }).select("_id name email semester points").lean();
    const deptStudentIds = deptStudents.map(s => s._id);
    const totalStudents = deptStudents.length;

    const deptFaculty = await User.find({ role: "faculty", department }).select("_id name email currentLoad skills").lean();
    const totalFaculty = deptFaculty.length;

    // 2. Department Projects
    const deptProjects = await Project.find({
      $or: [
        { department },
        { studentId: { $in: deptStudentIds } }
      ]
    })
      .populate("studentId", "name email semester")
      .populate("mentorId", "name email")
      .lean();

    const totalProjects = deptProjects.length;
    const projectIds = deptProjects.map(p => p._id);

    // 3. Final Submissions & Evaluations
    const finalSubmissions = await FinalSubmission.find({ projectId: { $in: projectIds } })
      .populate("reviewedBy", "name email")
      .lean();

    // 4. Certificates
    const certificates = await Certificate.find({ projectId: { $in: projectIds } }).lean();
    const certificateMap = new Map();
    certificates.forEach(c => certificateMap.set(String(c.projectId), c));

    // 5. Compute Key Aggregates
    const completedProjects = deptProjects.filter(p => p.status === "completed").length;
    const completionRate = totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0;

    const githubAttachedProjects = deptProjects.filter(p => p.githubUrl && p.githubUrl.trim().length > 0).length;
    const githubAdoptionRate = totalProjects > 0 ? Math.round((githubAttachedProjects / totalProjects) * 100) : 0;

    const certificatesIssued = certificates.length;
    const certificateIssuanceRate = totalProjects > 0 ? Math.round((certificatesIssued / totalProjects) * 100) : 0;

    // Evaluated Submissions & Grades
    const evaluatedSubmissions = finalSubmissions.filter(fs => fs.status === "approved" || fs.finalScore !== null);
    const evaluatedCount = evaluatedSubmissions.length;

    const finalScores = evaluatedSubmissions
      .map(fs => fs.finalScore ?? fs.facultyScore ?? fs.aiRecommendedScore)
      .filter(s => typeof s === "number");

    const averageFinalScore = finalScores.length > 0
      ? Math.round(finalScores.reduce((sum, s) => sum + s, 0) / finalScores.length)
      : 0;

    // Outcome Attainment (NBA Criterion: >= 60% mark)
    const attainedCount = finalScores.filter(s => s >= 60).length;
    const outcomeAttainmentRate = finalScores.length > 0
      ? Math.round((attainedCount / finalScores.length) * 100)
      : 0;

    // 6. Domain Distribution
    const domainCounts = {};
    deptProjects.forEach(p => {
      const domainName = (p.domain && p.domain.trim()) || "Applied Engineering";
      domainCounts[domainName] = (domainCounts[domainName] || 0) + 1;
    });

    const domainDistribution = Object.keys(domainCounts).map(d => ({
      domain: d,
      count: domainCounts[d],
      percentage: totalProjects > 0 ? Math.round((domainCounts[d] / totalProjects) * 100) : 0,
    })).sort((a, b) => b.count - a.count);

    // 7. Academic Grade Band Distribution
    let outstandingCount = 0; // >= 85
    let proficientCount = 0;  // 70 - 84
    let acceptableCount = 0;  // 50 - 69
    let needsImprovementCount = 0; // < 50

    finalScores.forEach(score => {
      if (score >= 85) outstandingCount++;
      else if (score >= 70) proficientCount++;
      else if (score >= 50) acceptableCount++;
      else needsImprovementCount++;
    });

    const totalEvaluated = finalScores.length || 1; // prevent divide by zero
    const gradeDistribution = {
      outstanding: {
        count: outstandingCount,
        percentage: finalScores.length > 0 ? Math.round((outstandingCount / totalEvaluated) * 100) : 0,
        label: "Distinction (85-100%)",
      },
      proficient: {
        count: proficientCount,
        percentage: finalScores.length > 0 ? Math.round((proficientCount / totalEvaluated) * 100) : 0,
        label: "First Class (70-84%)",
      },
      acceptable: {
        count: acceptableCount,
        percentage: finalScores.length > 0 ? Math.round((acceptableCount / totalEvaluated) * 100) : 0,
        label: "Second Class (50-69%)",
      },
      needsImprovement: {
        count: needsImprovementCount,
        percentage: finalScores.length > 0 ? Math.round((needsImprovementCount / totalEvaluated) * 100) : 0,
        label: "Needs Improvement (<50%)",
      },
    };

    // 8. Rubric Category Averages
    const rubricAverages = {
      technicalImplementation: 0,
      milestoneCompletion: 0,
      submissionQuality: 0,
      githubConsistency: 0,
      timelineAdherence: 0,
      sampleSize: 0,
      totalAverage: 0,
    };

    const scoredRubricSubmissions = finalSubmissions.filter(fs => fs.facultyCategoryScores && fs.facultyCategoryScores.technicalImplementation !== null);
    if (scoredRubricSubmissions.length > 0) {
      let tTech = 0, tMilestone = 0, tQuality = 0, tGithub = 0, tTime = 0;
      scoredRubricSubmissions.forEach(fs => {
        const cat = fs.facultyCategoryScores;
        tTech += (cat.technicalImplementation || 0);
        tMilestone += (cat.milestoneCompletion || 0);
        tQuality += (cat.submissionQuality || 0);
        tGithub += (cat.githubConsistency || 0);
        tTime += (cat.timelineAdherence || 0);
      });
      const count = scoredRubricSubmissions.length;
      rubricAverages.technicalImplementation = +(tTech / count).toFixed(1);
      rubricAverages.milestoneCompletion = +(tMilestone / count).toFixed(1);
      rubricAverages.submissionQuality = +(tQuality / count).toFixed(1);
      rubricAverages.githubConsistency = +(tGithub / count).toFixed(1);
      rubricAverages.timelineAdherence = +(tTime / count).toFixed(1);
      rubricAverages.sampleSize = count;
      rubricAverages.totalAverage = +(
        rubricAverages.technicalImplementation +
        rubricAverages.milestoneCompletion +
        rubricAverages.submissionQuality +
        rubricAverages.githubConsistency +
        rubricAverages.timelineAdherence
      ).toFixed(1);
    }

    // 9. AI Advisory vs Faculty Authoritative Alignment
    const dualScoredSubmissions = finalSubmissions.filter(
      fs => typeof fs.aiRecommendedScore === "number" && typeof fs.facultyScore === "number"
    );
    let avgAiScore = 0;
    let avgFacultyScore = 0;
    let alignmentScore = 100;

    if (dualScoredSubmissions.length > 0) {
      const sumAi = dualScoredSubmissions.reduce((acc, fs) => acc + fs.aiRecommendedScore, 0);
      const sumFaculty = dualScoredSubmissions.reduce((acc, fs) => acc + fs.facultyScore, 0);
      avgAiScore = +(sumAi / dualScoredSubmissions.length).toFixed(1);
      avgFacultyScore = +(sumFaculty / dualScoredSubmissions.length).toFixed(1);
      const avgDelta = Math.abs(avgAiScore - avgFacultyScore);
      alignmentScore = Math.max(0, Math.round(100 - (avgDelta * 2)));
    }

    const aiAdvisoryAlignment = {
      evaluatedCount: dualScoredSubmissions.length,
      averageAiScore: avgAiScore,
      averageFacultyScore: avgFacultyScore,
      alignmentScore,
      status: alignmentScore >= 85 ? "High Alignment" : alignmentScore >= 70 ? "Moderate Alignment" : "Review Required",
    };

    // 10. Faculty Mentorship Workload & Interventions
    const facultyMentorship = deptFaculty.map(f => {
      const assigned = deptProjects.filter(p => p.mentorId && String(p.mentorId._id || p.mentorId) === String(f._id));
      const comp = assigned.filter(p => p.status === "completed").length;
      const totalInterventions = assigned.reduce((acc, p) => acc + (p.facultyInterventions?.length || 0), 0);
      const avgHealth = assigned.length > 0
        ? Math.round(assigned.reduce((acc, p) => acc + (p.currentHealthScore || 100), 0) / assigned.length)
        : 100;

      return {
        facultyId: f._id,
        name: f.name,
        email: f.email,
        assignedProjects: assigned.length,
        completedProjects: comp,
        interventionsCount: totalInterventions,
        averageProjectHealth: avgHealth,
      };
    });

    // 11. Project Roster for Accreditation Annexure
    const projectRoster = deptProjects.map(p => {
      const fs = finalSubmissions.find(s => String(s.projectId) === String(p._id));
      const cert = certificateMap.get(String(p._id));
      const score = fs?.finalScore ?? fs?.facultyScore ?? null;
      let grade = "Pending";
      if (score !== null) {
        if (score >= 85) grade = "Distinction";
        else if (score >= 70) grade = "First Class";
        else if (score >= 50) grade = "Second Class";
        else grade = "Needs Improvement";
      }

      return {
        id: p._id,
        title: p.title,
        studentName: p.studentId?.name || "Unassigned",
        studentEmail: p.studentId?.email || "",
        mentorName: p.mentorId?.name || "Unassigned",
        domain: p.domain || "Applied Engineering",
        status: p.status,
        progress: p.progress || 0,
        finalScore: score,
        grade,
        hasGithub: Boolean(p.githubUrl && p.githubUrl.trim()),
        hasCertificate: Boolean(cert),
        certificateSerial: cert?.serialNumber || null,
      };
    });

    // 12. NAAC / NBA Formal Accreditation Compliance Scorecard
    const studentFacultyRatio = totalFaculty > 0 ? `1:${(totalStudents / totalFaculty).toFixed(1)}` : "N/A";
    
    const accreditationCompliance = {
      nbaOutcomeAttainment: {
        criterion: "NBA Criterion 3 / CO-PO Attainment",
        metric: "Capstone Performance Attainment (Score >= 60%)",
        target: ">= 75% cohort attainment",
        actual: `${outcomeAttainmentRate}% (${attainedCount}/${finalScores.length || 0} students)`,
        status: outcomeAttainmentRate >= 75 ? "COMPLIANT" : finalScores.length === 0 ? "PENDING EVALUATION" : "ATTENTION REQUIRED",
      },
      naacPracticalExposure: {
        criterion: "NAAC Criterion 1.3 / Technical Rigor",
        metric: "Version Control & Source Code Repository Attachment",
        target: ">= 80% projects with active repository",
        actual: `${githubAdoptionRate}% (${githubAttachedProjects}/${totalProjects} projects)`,
        status: githubAdoptionRate >= 80 ? "COMPLIANT" : "IN PROGRESS",
      },
      naacMentorshipEquity: {
        criterion: "NAAC Criterion 2.4 / Teacher-Student Ratio",
        metric: "Faculty Mentorship Load Distribution",
        target: "<= 1:15 mentorship ratio",
        actual: studentFacultyRatio,
        status: (totalFaculty > 0 && (totalStudents / totalFaculty) <= 15) ? "COMPLIANT" : "OPTIMIZE WORKLOAD",
      },
      credentialVerification: {
        criterion: "NAAC Criterion 2.6 / Learning Outcomes",
        metric: "Cryptographically Verifiable Digital Credentials",
        target: "100% completed projects certified",
        actual: `${completedProjects > 0 ? Math.round((certificatesIssued / completedProjects) * 100) : 0}% (${certificatesIssued}/${completedProjects} completed)`,
        status: (completedProjects > 0 && certificatesIssued >= completedProjects) ? "COMPLIANT" : "IN PROGRESS",
      },
    };

    res.json({
      department,
      generatedAt: new Date().toISOString(),
      overview: {
        totalStudents,
        totalFaculty,
        totalProjects,
        completedProjects,
        evaluatedProjects: evaluatedCount,
        completionRate,
        githubAttachedProjects,
        githubAdoptionRate,
        certificatesIssued,
        certificateIssuanceRate,
        averageFinalScore,
        outcomeAttainmentRate,
        studentFacultyRatio,
      },
      domainDistribution,
      gradeDistribution,
      rubricAverages,
      aiAdvisoryAlignment,
      facultyMentorship,
      projectRoster,
      accreditationCompliance,
    });
  } catch (err) {
    console.error("Accreditation Analytics Error:", err);
    res.status(500).json({ message: "Failed to generate department accreditation analytics" });
  }
};

// Phase 13B: Export Accreditation Report
export const exportAccreditationReport = async (req, res) => {
  try {
    const { department } = req.user;
    if (!department) return res.status(400).json({ message: "HOD department not configured." });

    // Leverage analytics calculation for clean formatted export
    req.user.department = department;
    return getDepartmentAccreditationAnalytics(req, res);
  } catch (err) {
    console.error("Export Accreditation Error:", err);
    res.status(500).json({ message: "Failed to export accreditation report" });
  }
};

