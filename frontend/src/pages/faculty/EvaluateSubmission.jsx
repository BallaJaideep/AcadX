import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getFinalSubmission, reviewFinalSubmission } from "../../api/finalSubmission";
import { fileUrl, downloadFile } from "../../utils/fileUrl";
import api from "../../api/client";
import {
  ArrowLeft,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Download,
  Eye,
  FileText,
  Award,
  Shield,
  Edit3,
  RotateCcw,
  Check,
  AlertCircle,
  Clock,
  Github,
  Zap,
} from "lucide-react";
import "./FacultyFinalEvaluationWorkspace.css";

const RUBRIC_CATEGORIES = [
  {
    key: "technicalImplementation",
    label: "1. Technical Implementation",
    desc: "Complexity, depth, and soundness of implementation",
    max: 20,
  },
  {
    key: "milestoneCompletion",
    label: "2. Milestone Completion",
    desc: "Deliverables met across active project milestones",
    max: 25,
  },
  {
    key: "submissionQuality",
    label: "3. Submission Quality",
    desc: "Quality of final presentation PPT and documentation",
    max: 25,
  },
  {
    key: "githubConsistency",
    label: "4. GitHub Consistency",
    desc: "Repository commits, PRs, and active engineering discipline",
    max: 20,
  },
  {
    key: "timelineAdherence",
    label: "5. Timeline Adherence",
    desc: "Adherence to schedule and response to faculty feedback",
    max: 10,
  },
];

const EvaluateSubmission = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [submission, setSubmission] = useState(null);
  const [project, setProject] = useState(null);
  const [gitMetrics, setGitMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Faculty Rubric State
  const [rubricScores, setRubricScores] = useState({
    technicalImplementation: "",
    milestoneCompletion: "",
    submissionQuality: "",
    githubConsistency: "",
    timelineAdherence: "",
  });

  const [facultyRemarks, setFacultyRemarks] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [generatingEval, setGeneratingEval] = useState(false);
  const [evalError, setEvalError] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getFinalSubmission(projectId);
      if (!res.submission) {
        setError("Student has not submitted their final project materials yet.");
      } else {
        setSubmission(res.submission);
        setProject(res.project || null);
        setGitMetrics(res.gitMetrics || null);

        // Pre-fill existing faculty scores if already reviewed
        if (res.submission.facultyCategoryScores) {
          setRubricScores({
            technicalImplementation: res.submission.facultyCategoryScores.technicalImplementation ?? "",
            milestoneCompletion: res.submission.facultyCategoryScores.milestoneCompletion ?? "",
            submissionQuality: res.submission.facultyCategoryScores.submissionQuality ?? "",
            githubConsistency: res.submission.facultyCategoryScores.githubConsistency ?? "",
            timelineAdherence: res.submission.facultyCategoryScores.timelineAdherence ?? "",
          });
        } else if (res.submission.aiEvaluationId?.categoryScores) {
          // Pre-populate with AI recommendation for quick faculty review
          const aiScores = res.submission.aiEvaluationId.categoryScores;
          setRubricScores({
            technicalImplementation: aiScores.technicalImplementation?.score ?? "",
            milestoneCompletion: aiScores.milestoneCompletion?.score ?? "",
            submissionQuality: aiScores.submissionQuality?.score ?? "",
            githubConsistency: aiScores.githubConsistency?.score ?? "",
            timelineAdherence: aiScores.timelineAdherence?.score ?? "",
          });
        }

        setFacultyRemarks(res.submission.facultyRemarks || res.submission.remarks || "");
      }
    } catch (err) {
      console.error("Failed to load submission:", err);
      setError(err.response?.data?.message || "Failed to load project submission data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [projectId]);

  // On-demand AI evaluation generation for faculty
  const handleGenerateAiEval = async () => {
    try {
      setGeneratingEval(true);
      setEvalError("");
      await api.post(`/projects/${projectId}/final-evaluation`, { forceRefresh: true });
      await loadData(); // Reload to show fresh evaluation
    } catch (err) {
      console.error("AI Eval generation failed:", err);
      setEvalError(
        err?.response?.data?.message ||
        "AI evaluation generation failed. Please try again."
      );
    } finally {
      setGeneratingEval(false);
    }
  };

  // Real-time calculated faculty total
  const calculatedTotal = RUBRIC_CATEGORIES.reduce((sum, cat) => {
    const val = Number(rubricScores[cat.key]);
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  const handleScoreChange = (key, val, max) => {
    if (val === "") {
      setRubricScores((prev) => ({ ...prev, [key]: "" }));
      return;
    }
    const num = Number(val);
    if (isNaN(num)) return;
    const clamped = Math.max(0, Math.min(max, Math.round(num)));
    setRubricScores((prev) => ({ ...prev, [key]: clamped }));
  };

  const handleApplyAIScores = () => {
    const aiScores = submission?.aiEvaluationId?.categoryScores;
    if (!aiScores) return;
    setRubricScores({
      technicalImplementation: aiScores.technicalImplementation?.score ?? 0,
      milestoneCompletion: aiScores.milestoneCompletion?.score ?? 0,
      submissionQuality: aiScores.submissionQuality?.score ?? 0,
      githubConsistency: aiScores.githubConsistency?.score ?? 0,
      timelineAdherence: aiScores.timelineAdherence?.score ?? 0,
    });
  };

  const handleFinalizeGrade = async () => {
    // Validate that all categories have a value
    for (const cat of RUBRIC_CATEGORIES) {
      const val = rubricScores[cat.key];
      if (val === "" || val === undefined || isNaN(val)) {
        alert(`Please enter a valid numeric mark for '${cat.label}'.`);
        return;
      }
      if (val < 0 || val > cat.max) {
        alert(`Score for '${cat.label}' must be between 0 and ${cat.max}.`);
        return;
      }
    }

    if (!window.confirm(`Are you sure you want to finalize the official academic grade of ${calculatedTotal}/100 for this project?`)) {
      return;
    }

    try {
      setActionBusy(true);
      await reviewFinalSubmission(submission._id, {
        status: "approved",
        categoryScores: {
          technicalImplementation: Number(rubricScores.technicalImplementation),
          milestoneCompletion: Number(rubricScores.milestoneCompletion),
          submissionQuality: Number(rubricScores.submissionQuality),
          githubConsistency: Number(rubricScores.githubConsistency),
          timelineAdherence: Number(rubricScores.timelineAdherence),
        },
        remarks: facultyRemarks,
      });

      alert(`Official academic grade of ${calculatedTotal}/100 has been finalized and awarded successfully!`);
      loadData();
      setIsEditing(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to finalize evaluation");
    } finally {
      setActionBusy(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!facultyRemarks.trim()) {
      alert("Please provide specific feedback in Evaluator Remarks detailing what the student needs to revise.");
      return;
    }

    if (!window.confirm("Request revisions from student? The project final score will remain unpublished until re-submission.")) {
      return;
    }

    try {
      setActionBusy(true);
      await reviewFinalSubmission(submission._id, {
        status: "changes_requested",
        remarks: facultyRemarks,
      });

      alert("Changes requested successfully. Student has been notified.");
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to request changes");
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="ffw-container" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", color: "#818cf8" }}>
          <Sparkles size={32} className="spin" style={{ marginBottom: 12 }} />
          <h3>Loading Final Evaluation Workspace...</h3>
        </div>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="ffw-container">
        <div className="ffw-wrapper" style={{ maxWidth: 650, marginTop: 60 }}>
          <div className="ffw-card" style={{ textAlign: "center", padding: "40px 24px" }}>
            <AlertCircle size={44} color="#f87171" style={{ marginBottom: 16 }} />
            <h2 style={{ fontSize: "1.4rem", color: "#f8fafc", marginBottom: 10 }}>Deliverables Not Available</h2>
            <p style={{ color: "#94a3b8", fontSize: "0.95rem", marginBottom: 24 }}>{error}</p>
            <button className="ffw-btn-subtle" onClick={() => navigate(-1)} style={{ padding: "10px 20px" }}>
              <ArrowLeft size={16} /> Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const aiEval = submission.aiEvaluationId;
  const isFinalized = submission.status === "approved" && !isEditing;

  return (
    <div className="ffw-container">
      <div className="ffw-wrapper">
        
        {/* Navigation & Title Header */}
        <header className="ffw-header">
          <div className="ffw-header-left">
            <button className="ffw-back-link" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} /> Back to Faculty Command
            </button>
            <div className="ffw-title-row">
              <h1 className="ffw-title">{project?.title || "Final Project Evaluation"}</h1>
              <span className={`ffw-badge ${submission.status}`}>
                {submission.status === "approved" ? "Grade Finalized" : submission.status.replace("_", " ")}
              </span>
            </div>
            <div className="ffw-meta-strip">
              <span className="ffw-meta-item">
                <strong>Student:</strong> {submission.studentId?.name} ({submission.studentId?.email})
              </span>
              <span>•</span>
              <span className="ffw-meta-item">
                <strong>Department:</strong> {submission.studentId?.department || "CSE"}
              </span>
              {project?.githubUrl && (
                <>
                  <span>•</span>
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ffw-meta-item"
                    style={{ color: "#c4b5fd", textDecoration: "none" }}
                  >
                    <Github size={14} /> Repository
                  </a>
                </>
              )}
            </div>
          </div>
          <div className="ffw-header-right">
            <button
              className="ffw-btn-progress-nav"
              onClick={() => navigate(`/faculty/project/${projectId}/progress`)}
              title="Switch to Real-Time Progress Monitoring Workspace"
            >
              <Zap size={15} />
              Progress Workspace
            </button>
          </div>
        </header>

        {/* Finalized Status Alert */}
        {submission.status === "approved" && !isEditing && (
          <div className="ffw-status-banner approved">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <CheckCircle size={22} color="#10b981" />
              <div>
                <strong>Official Academic Grade Finalized</strong>
                <p style={{ margin: "2px 0 0", fontSize: "0.85rem", color: "#a7f3d0" }}>
                  Score: <strong>{submission.finalScore}/100</strong> • Awarded {new Date(submission.reviewedAt).toLocaleDateString()}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsEditing(true)}
              className="ffw-btn-subtle"
              style={{ background: "rgba(16, 185, 129, 0.2)", color: "#34d399", borderColor: "#10b981" }}
            >
              <Edit3 size={14} /> Adjust Official Marks
            </button>
          </div>
        )}

        {/* 2-Column Grid: AI Advisory Dossier (Left) | Faculty Grading Form (Right) */}
        <div className="ffw-grid">
          
          {/* LEFT COLUMN: Deliverables & AI Evaluation Dossier */}
          <div>
            
            {/* Student Uploads */}
            <section className="ffw-card">
              <div className="ffw-card-header">
                <h3 className="ffw-card-title">
                  <FileText size={18} color="#818cf8" /> Student Deliverables
                </h3>
                <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
                  Submitted: {new Date(submission.submittedAt || submission.createdAt).toLocaleDateString()}
                </span>
              </div>

              {submission.pptPath && (
                <div className="ffw-deliverable-item">
                  <div>
                    <div className="ffw-deliv-name">Presentation Deck (PPT)</div>
                    <div className="ffw-deliv-sub">Final Defense Slides</div>
                  </div>
                  <div className="ffw-btn-group">
                    <a href={fileUrl(submission.pptPath)} target="_blank" rel="noreferrer" className="ffw-btn-subtle">
                      <Eye size={13} /> View
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadFile(submission.pptPath, "Final_Presentation")}
                      className="ffw-btn-subtle"
                      style={{ cursor: "pointer" }}
                    >
                      <Download size={13} /> Download
                    </button>
                  </div>
                </div>
              )}

              {submission.documentPath && (
                <div className="ffw-deliverable-item">
                  <div>
                    <div className="ffw-deliv-name">Technical Report (PDF)</div>
                    <div className="ffw-deliv-sub">Comprehensive Project Specification</div>
                  </div>
                  <div className="ffw-btn-group">
                    <a href={fileUrl(submission.documentPath)} target="_blank" rel="noreferrer" className="ffw-btn-subtle">
                      <Eye size={13} /> View
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadFile(submission.documentPath, "Technical_Report")}
                      className="ffw-btn-subtle"
                      style={{ cursor: "pointer" }}
                    >
                      <Download size={13} /> Download
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* AI Advisory Evaluation Dossier Card */}
            <section className="ffw-card">
              <div className="ffw-card-header">
                <h3 className="ffw-card-title">
                  <Sparkles size={18} color="#c084fc" /> AI Final Evaluation Dossier
                </h3>
                <span className="ffw-advisory-pill">Advisory Only</span>
              </div>

              {aiEval ? (
                <div>
                  {/* AI Score Hero */}
                  <div className="ffw-ai-score-hero">
                    <div>
                      <div className="ffw-ai-score-val">{aiEval.aiRecommendedScore} <span className="ffw-ai-score-max">/ 100</span></div>
                      <div style={{ fontSize: "0.75rem", color: "#c4b5fd", marginTop: 4 }}>
                        Confidence: {Math.round((aiEval.confidence || 0.9) * 100)}% • Version {aiEval.evaluationVersion || 1}
                      </div>
                    </div>
                    <div>
                      <span className={`ffw-verdict-tag ${aiEval.verdict || "PROFICIENT"}`}>
                        {aiEval.verdict || "PROFICIENT"}
                      </span>
                    </div>
                  </div>

                  {/* Academic Summary */}
                  {aiEval.academicSummary && (
                    <div style={{ background: "rgba(2, 6, 23, 0.4)", border: "1px solid rgba(255, 255, 255, 0.05)", borderRadius: 10, padding: 14, marginBottom: 20 }}>
                      <div className="ffw-box-title">Executive Academic Summary</div>
                      <p style={{ margin: 0, fontSize: "0.85rem", color: "#cbd5e1", lineHeight: 1.5 }}>
                        {aiEval.academicSummary}
                      </p>
                    </div>
                  )}

                  {/* AI Category Scores Breakdown */}
                  <div style={{ marginBottom: 20 }}>
                    <div className="ffw-box-title" style={{ marginBottom: 12 }}>Rubric Assessment Breakdown</div>
                    {RUBRIC_CATEGORIES.map((cat) => {
                      const catData = aiEval.categoryScores?.[cat.key] || { score: 0, max: cat.max };
                      const pct = Math.round((catData.score / cat.max) * 100);
                      const isGitCat = cat.key === "githubConsistency";
                      return (
                        <div key={cat.key} className="ffw-rubric-row">
                          <div className="ffw-rubric-label-bar">
                            <span>{cat.label}</span>
                            <span><strong>{catData.score}</strong> / {cat.max}</span>
                          </div>
                          <div className="ffw-bar-rail">
                            <div className="ffw-bar-fill" style={{ width: `${pct}%` }} />
                          </div>
                          {isGitCat && gitMetrics && (
                            <div className="ffw-git-commits-badge">
                              <Github size={12} />
                              <span>Tracked: <strong>{gitMetrics.totalCommits || 0} commits</strong> across {gitMetrics.activeDays || 0} active days</span>
                            </div>
                          )}
                          {catData.reasoning && (
                            <div className="ffw-rubric-reasoning">
                              {catData.reasoning}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Evidence vs Inferences vs Missing Evidence */}
                  <div className="ffw-evidence-grid">
                    <div className="ffw-evidence-box">
                      <div className="ffw-box-title" style={{ color: "#34d399" }}>Observed Evidence</div>
                      <ul className="ffw-bullet-list">
                        {aiEval.observedEvidence?.length > 0 ? (
                          aiEval.observedEvidence.map((ev, idx) => <li key={idx}>{ev}</li>)
                        ) : (
                          <li style={{ color: "#64748b" }}>Standard deliverables uploaded.</li>
                        )}
                      </ul>
                    </div>

                    <div className="ffw-evidence-box">
                      <div className="ffw-box-title" style={{ color: "#60a5fa" }}>Derived Inferences</div>
                      <ul className="ffw-bullet-list">
                        {aiEval.aiInferences?.length > 0 ? (
                          aiEval.aiInferences.map((inf, idx) => <li key={idx}>{inf}</li>)
                        ) : (
                          <li style={{ color: "#64748b" }}>Architectural scope satisfied.</li>
                        )}
                      </ul>
                    </div>
                  </div>

                  {aiEval.missingEvidence?.length > 0 && (
                    <div className="ffw-evidence-box" style={{ marginTop: 16, borderColor: "rgba(239, 68, 68, 0.3)" }}>
                      <div className="ffw-box-title" style={{ color: "#f87171" }}>Missing Deliverables / Gaps</div>
                      <ul className="ffw-bullet-list">
                        {aiEval.missingEvidence.map((mis, idx) => <li key={idx}>{mis}</li>)}
                      </ul>
                    </div>
                  )}

                  {/* Strengths & Recommendations */}
                  <div className="ffw-evidence-grid" style={{ marginTop: 16 }}>
                    {aiEval.strengths?.length > 0 && (
                      <div className="ffw-evidence-box">
                        <div className="ffw-box-title" style={{ color: "#a78bfa" }}>Key Strengths</div>
                        <ul className="ffw-bullet-list">
                          {aiEval.strengths.map((st, idx) => <li key={idx}>{st}</li>)}
                        </ul>
                      </div>
                    )}
                    {aiEval.recommendations?.length > 0 && (
                      <div className="ffw-evidence-box">
                        <div className="ffw-box-title" style={{ color: "#fbbf24" }}>Recommendations</div>
                        <ul className="ffw-bullet-list">
                          {aiEval.recommendations.map((rec, idx) => <li key={idx}>{rec}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "32px 24px", color: "#64748b" }}>
                  {evalError && (
                    <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 8, padding: "10px 14px", marginBottom: 16, color: "#f87171", fontSize: "0.83rem", textAlign: "left" }}>
                      <AlertTriangle size={14} style={{ marginRight: 6, verticalAlign: "middle" }} />
                      {evalError}
                    </div>
                  )}
                  <Sparkles size={28} style={{ color: "#a855f7", marginBottom: 12, opacity: generatingEval ? 1 : 0.4 }} className={generatingEval ? "spin" : ""} />
                  <p style={{ marginBottom: 16 }}>
                    {generatingEval
                      ? "AI is analysing all lifecycle evidence and generating the evaluation dossier..."
                      : "AI Evaluation dossier has not been generated yet or is unavailable."}
                  </p>
                  {!generatingEval && (
                    <button
                      onClick={handleGenerateAiEval}
                      style={{
                        background: "linear-gradient(135deg, #7c3aed, #a855f7)",
                        color: "#fff",
                        border: "none",
                        borderRadius: 8,
                        padding: "10px 22px",
                        fontSize: "0.875rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Sparkles size={15} /> Generate AI Evaluation Dossier
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Interactive Faculty Rubric Grading Form */}
          <div>
            <section className="ffw-card ffw-grading-card">
              <div className="ffw-card-header">
                <h3 className="ffw-card-title">
                  <Award size={18} color="#60a5fa" /> Official Faculty Academic Grading
                </h3>
                <span className="ffw-advisory-pill" style={{ background: "rgba(59, 130, 246, 0.15)", color: "#93c5fd", borderColor: "rgba(59, 130, 246, 0.3)" }}>
                  Authoritative
                </span>
              </div>

              {/* Quick Fill with AI Score Button */}
              {aiEval && !isFinalized && (
                <button type="button" className="ffw-quick-fill-btn" onClick={handleApplyAIScores}>
                  <Sparkles size={14} /> Copy AI Recommended Rubric Marks
                </button>
              )}

              {/* Rubric Category Inputs */}
              <div className="ffw-rubric-input-group">
                {RUBRIC_CATEGORIES.map((cat) => {
                  const isGitCat = cat.key === "githubConsistency";
                  return (
                    <div key={cat.key} className="ffw-input-row">
                      <div className="ffw-input-info">
                        <span className="ffw-input-label">{cat.label}</span>
                        <span className="ffw-input-desc">{cat.desc}</span>
                        {isGitCat && gitMetrics && (
                          <div className="ffw-git-commits-badge" style={{ marginTop: 6 }}>
                            <Github size={12} />
                            <span>Calculated: <strong>{gitMetrics.totalCommits || 0} commits</strong> ({gitMetrics.activeDays || 0} active days)</span>
                          </div>
                        )}
                      </div>
                      <div className="ffw-input-field-wrap">
                        <input
                          type="number"
                          min="0"
                          max={cat.max}
                          value={rubricScores[cat.key]}
                          onChange={(e) => handleScoreChange(cat.key, e.target.value, cat.max)}
                          disabled={isFinalized}
                          className="ffw-num-input"
                          placeholder="0"
                        />
                        <span className="ffw-num-max">/ {cat.max}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Authoritative Live Total Counter */}
              <div className="ffw-total-counter-card">
                <div>
                  <div className="ffw-total-label">Calculated Final Grade</div>
                  <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginTop: 2 }}>
                    Authoritative Sum of 5 Rubric Categories
                  </div>
                </div>
                <div className="ffw-total-val">
                  {calculatedTotal} <span style={{ fontSize: "1rem", color: "#64748b" }}>/ 100</span>
                </div>
              </div>

              {/* Evaluator Remarks & Feedback */}
              <div style={{ marginTop: 20 }}>
                <label className="ffw-input-label">Official Evaluator Remarks & Feedback</label>
                <span className="ffw-input-desc">
                  This official academic feedback will be published on the student's final results statement.
                </span>
                <textarea
                  rows={4}
                  value={facultyRemarks}
                  onChange={(e) => setFacultyRemarks(e.target.value)}
                  disabled={isFinalized}
                  placeholder="Enter comprehensive faculty feedback and guidance for the student..."
                  className="ffw-textarea"
                />
              </div>

              {/* Faculty Action Controls */}
              {!isFinalized ? (
                <div className="ffw-action-row">
                  <button
                    type="button"
                    className="ffw-btn-approve"
                    onClick={handleFinalizeGrade}
                    disabled={actionBusy}
                  >
                    <Check size={16} /> {actionBusy ? "Finalizing..." : "Approve & Finalize Grade"}
                  </button>
                  <button
                    type="button"
                    className="ffw-btn-reject"
                    onClick={handleRequestChanges}
                    disabled={actionBusy}
                  >
                    <RotateCcw size={15} /> {actionBusy ? "Processing..." : "Request Changes"}
                  </button>
                </div>
              ) : (
                <div style={{ marginTop: 20, textAlign: "center" }}>
                  <button
                    type="button"
                    className="ffw-btn-subtle"
                    onClick={() => setIsEditing(true)}
                    style={{ width: "100%", padding: "12px", justifyContent: "center" }}
                  >
                    <Edit3 size={15} /> Edit Final Grade & Remarks
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EvaluateSubmission;
