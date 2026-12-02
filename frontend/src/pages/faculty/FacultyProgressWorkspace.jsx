import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  getProjectById,
  getLatestProgressReview,
  getProgressReviewHistory,
  triggerProjectProgressReview,
  addFacultyIntervention,
} from "../../api/projects";
import api from "../../api/client";
import {
  ArrowLeft,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Github,
  Layers,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  User,
  Calendar,
  FileText,
  Lock,
  Flag,
  CheckCheck,
  Send,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Award,
} from "lucide-react";
import Loader from "../../components/common/Loader";
import "./FacultyProgressWorkspace.css";

const FacultyProgressWorkspace = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Core data states
  const [project, setProject] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [latestReview, setLatestReview] = useState(null);
  const [reviewHistory, setReviewHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Action states
  const [refreshingAi, setRefreshingAi] = useState(false);
  const [aiError, setAiError] = useState("");
  const [activeTab, setActiveTab] = useState("diagnostic"); // "diagnostic", "milestones", "evidence", "interventions"
  const [historyOpen, setHistoryOpen] = useState(false);

  // Intervention form state
  const [interventionForm, setInterventionForm] = useState({
    type: "COMMENT", // "COMMENT", "CORRECTIVE_ACTION", "ACKNOWLEDGE_BLOCKER"
    message: "",
    actionRequired: "",
    blockerRef: "",
    isConfidential: false,
  });
  const [submittingIntervention, setSubmittingIntervention] = useState(false);
  const [interventionSuccess, setInterventionSuccess] = useState("");

  const loadAllData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [projRes, reviewRes, histRes, mileRes] = await Promise.allSettled([
        getProjectById(projectId),
        getLatestProgressReview(projectId),
        getProgressReviewHistory(projectId),
        api.get(`/milestones/project/${projectId}`),
      ]);

      if (projRes.status === "fulfilled" && projRes.value?.project) {
        setProject(projRes.value.project);
      } else {
        setError("Project record could not be loaded or unauthorized.");
      }

      if (reviewRes.status === "fulfilled" && reviewRes.value?.review) {
        setLatestReview(reviewRes.value.review);
      } else {
        setLatestReview(null);
      }

      if (histRes.status === "fulfilled" && Array.isArray(histRes.value?.history)) {
        setReviewHistory(histRes.value.history);
      } else {
        setReviewHistory([]);
      }

      if (mileRes.status === "fulfilled" && Array.isArray(mileRes.value?.data?.milestones)) {
        setMilestones(mileRes.value.data.milestones);
      } else {
        setMilestones([]);
      }
    } catch (err) {
      console.error("Failed to load workspace data:", err);
      setError("An unexpected error occurred while synchronizing progress workspace.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (projectId) {
      loadAllData();
    }
  }, [projectId, loadAllData]);

  // Request fresh AI Progress Review
  const handleRefreshAiReview = async () => {
    try {
      setRefreshingAi(true);
      setAiError("");
      const res = await triggerProjectProgressReview(projectId, { forceRefresh: true });
      if (res?.review) {
        setLatestReview(res.review);
        setReviewHistory((prev) => [res.review, ...prev.filter((r) => r._id !== res.review._id)]);
      }
    } catch (err) {
      console.error("AI refresh failed:", err);
      const msg =
        err?.response?.data?.message ||
        "AI progress assessment failed. Please verify connectivity and try again.";
      setAiError(msg);
    } finally {
      setRefreshingAi(false);
    }
  };

  // Submit official Faculty Intervention
  const handleSubmitIntervention = async (e) => {
    e.preventDefault();
    if (!interventionForm.message.trim()) {
      alert("Please provide the intervention guidance text.");
      return;
    }

    try {
      setSubmittingIntervention(true);
      setInterventionSuccess("");
      const res = await addFacultyIntervention(projectId, interventionForm);
      if (res?.interventions) {
        setProject((prev) => ({
          ...prev,
          facultyInterventions: res.interventions,
        }));
      }
      setInterventionForm({
        type: "COMMENT",
        message: "",
        actionRequired: "",
        blockerRef: "",
        isConfidential: false,
      });
      setInterventionSuccess("Intervention recorded and logged into official project timeline.");
      setTimeout(() => setInterventionSuccess(""), 4000);
    } catch (err) {
      console.error("Intervention submission error:", err);
      alert(err?.response?.data?.message || "Failed to record intervention.");
    } finally {
      setSubmittingIntervention(false);
    }
  };

  if (loading) {
    return (
      <Loader
        type="regular"
        message="Synchronizing progress monitoring workspace..."
        fullPage
      />
    );
  }

  if (error || !project) {
    return (
      <div className="fpw-error-container">
        <ShieldAlert size={48} className="fpw-error-icon" />
        <h2>Access Restricted or Project Not Found</h2>
        <p>{error || "You do not have permission to monitor this project."}</p>
        <button className="fpw-btn-back" onClick={() => navigate("/faculty/dashboard")}>
          <ArrowLeft size={16} /> Return to Faculty Dashboard
        </button>
      </div>
    );
  }

  // Derived metrics
  const totalMilestones = milestones.length;
  const completedMilestones = milestones.filter((m) => m.status === "completed").length;
  const currentMilestone =
    milestones.find((m) => m.status === "in_progress") ||
    milestones.find((m) => m.status === "not_started") ||
    (milestones.length > 0 ? milestones[milestones.length - 1] : null);

  const statusColorMap = {
    ON_TRACK: { label: "On Track", badge: "fpw-status-ontrack", icon: CheckCircle2, color: "#10b981" },
    AT_RISK: { label: "At Risk", badge: "fpw-status-atrisk", icon: AlertTriangle, color: "#f59e0b" },
    DELAYED: { label: "Delayed", badge: "fpw-status-delayed", icon: Clock, color: "#ef4444" },
    INSUFFICIENT_EVIDENCE: {
      label: "Insufficient Evidence",
      badge: "fpw-status-insufficient",
      icon: Activity,
      color: "#94a3b8",
    },
  };

  const aiStatusInfo =
    statusColorMap[latestReview?.overallStatus] || {
      label: "Pending Initial Review",
      badge: "fpw-status-pending",
      icon: Activity,
      color: "#64748b",
    };
  const StatusIcon = aiStatusInfo.icon;

  const interventions = project.facultyInterventions || [];

  return (
    <div className="fpw-root fade-in">
      {refreshingAi && (
        <Loader
          type="ai"
          message="AI is re-evaluating project progress, milestones & commit velocity..."
          overlay
        />
      )}
      {/* ── TOP HEADER STRIP ── */}
      <div className="fpw-header-card">
        <div className="fpw-header-left">
          <button className="fpw-btn-back-pill" onClick={() => navigate("/faculty/dashboard")}>
            <ArrowLeft size={16} /> Dashboard
          </button>
          <div className="fpw-title-block">
            <div className="fpw-tag-row">
              <span className="fpw-tag-domain">{project.domain || "Academic Research"}</span>
              <span className="fpw-tag-dept">{project.department || "Engineering"}</span>
              <span className="fpw-tag-sem">Semester {project.semester || "4"}</span>
            </div>
            <h1 className="fpw-hero-title">{project.title}</h1>
            <div className="fpw-meta-row">
              <span className="fpw-meta-item">
                <User size={14} /> Student: <strong>{project.studentId?.name || "Student"}</strong>
              </span>
              <span className="fpw-meta-divider">•</span>
              <span className="fpw-meta-item">
                Mentor: <strong>{project.mentorId?.name || user?.name || "Assigned Faculty"}</strong>
              </span>
              <span className="fpw-meta-divider">•</span>
              <span className="fpw-meta-item">
                Stage: <strong>{project.status?.replace("_", " ").toUpperCase()}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="fpw-header-right">
          {/* AI Status Badge */}
          <div className={`fpw-ai-health-badge ${aiStatusInfo.badge}`}>
            <div className="fpw-badge-header">
              <StatusIcon size={16} />
              <span>AI Health: {aiStatusInfo.label}</span>
            </div>
            {latestReview && (
              <div className="fpw-badge-sub">
                v{latestReview.reviewVersion} • {Math.round((latestReview.confidence || 0.85) * 100)}% Confidence
              </div>
            )}
          </div>

          <div className="fpw-header-actions-group">
            <button
              className="fpw-btn-refresh-ai"
              onClick={handleRefreshAiReview}
              disabled={refreshingAi}
              title="Trigger on-demand AI Progress Re-evaluation"
            >
              <RefreshCw size={15} className={refreshingAi ? "fpw-spin" : ""} />
              {refreshingAi ? "Analyzing..." : "Re-evaluate Progress"}
            </button>
            <button
              className="fpw-btn-final-eval"
              onClick={() => navigate(`/faculty/review/${projectId}`)}
              title="Navigate to Final Evaluation & Academic Grading"
            >
              <Award size={15} />
              Final Evaluation
            </button>
          </div>
        </div>
      </div>

      {aiError && (
        <div className="fpw-alert fpw-alert-danger">
          <AlertTriangle size={18} />
          <span>{aiError}</span>
        </div>
      )}

      {/* ── HIGH-LEVEL METRICS SUMMARY ── */}
      <div className="fpw-metrics-grid">
        {/* Metric 1: Progression Velocity */}
        <div className="fpw-metric-card">
          <div className="fpw-metric-header">
            <span className="fpw-metric-label">
              <TrendingUp size={15} style={{ color: "#8b5cf6" }} /> Milestone Completion
            </span>
            <span className="fpw-metric-val">
              {totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : project.progress || 0}%
            </span>
          </div>
          <div className="fpw-track-bg">
            <div
              className="fpw-track-fill"
              style={{
                width: `${totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : project.progress || 0}%`,
              }}
            />
          </div>
          <div className="fpw-metric-footer">
            <span>{completedMilestones} of {totalMilestones} Phases Finished</span>
            <span>Total Tasks: {latestReview?.taskAnalysis?.totalTasks || 0}</span>
          </div>
        </div>

        {/* Metric 2: Active Phase */}
        <div className="fpw-metric-card">
          <div className="fpw-metric-header">
            <span className="fpw-metric-label">
              <Layers size={15} style={{ color: "#3b82f6" }} /> Active Focus Phase
            </span>
            <span className="fpw-phase-pill">
              {currentMilestone ? `Week ${currentMilestone.weekNumber || 1}` : "N/A"}
            </span>
          </div>
          <div className="fpw-phase-title-text">
            {currentMilestone?.title || "All Milestones Completed"}
          </div>
          <div className="fpw-metric-footer">
            <span>
              <Calendar size={13} style={{ marginRight: 4 }} />
              Due: {currentMilestone?.dueDate ? new Date(currentMilestone.dueDate).toLocaleDateString() : "Flexible"}
            </span>
            <span className="fpw-status-subtag">{currentMilestone?.status || "In Review"}</span>
          </div>
        </div>

        {/* Metric 3: Active Blockers */}
        <div className="fpw-metric-card">
          <div className="fpw-metric-header">
            <span className="fpw-metric-label">
              <ShieldAlert size={15} style={{ color: "#f59e0b" }} /> Identified Blockers
            </span>
            <span className="fpw-blocker-count">
              {(latestReview?.risks?.length || 0) + (latestReview?.missingEvidence?.length || 0)}
            </span>
          </div>
          <div className="fpw-blocker-preview">
            {latestReview?.risks?.length > 0 ? (
              <span className="fpw-blocker-highlight">
                <Flag size={13} style={{ color: "#ef4444" }} /> {latestReview.risks[0]}
              </span>
            ) : (
              <span className="fpw-clean-highlight">
                <CheckCheck size={13} style={{ color: "#10b981" }} /> No Critical Roadblocks Detected
              </span>
            )}
          </div>
          <div className="fpw-metric-footer">
            <span>Missing Evidence: {latestReview?.missingEvidence?.length || 0}</span>
            <span>Interventions: {interventions.length}</span>
          </div>
        </div>

        {/* Metric 4: Repository Sync */}
        <div className="fpw-metric-card">
          <div className="fpw-metric-header">
            <span className="fpw-metric-label">
              <Github size={15} /> Code Activity Evidence
            </span>
            <span
              className={`fpw-repo-status ${
                latestReview?.githubActivity?.status === "ACTIVE" ? "connected" : "idle"
              }`}
            >
              {latestReview?.githubActivity?.status || "MONITORED"}
            </span>
          </div>
          <div className="fpw-repo-metrics">
            <div className="fpw-repo-stat">
              <strong>{latestReview?.githubActivity?.commitsCount || 0}</strong> Commits
            </div>
            <div className="fpw-repo-stat">
              <strong>{latestReview?.githubActivity?.prsCount || 0}</strong> Pull Requests
            </div>
          </div>
          <div className="fpw-metric-footer">
            {project.githubUrl ? (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="fpw-repo-link"
              >
                View Repository <ExternalLink size={12} />
              </a>
            ) : (
              <span>No direct GitHub URL attached</span>
            )}
          </div>
        </div>
      </div>

      {/* ── WORKSPACE TABS NAVIGATION ── */}
      <div className="fpw-tabs-container">
        <button
          className={`fpw-tab-btn ${activeTab === "diagnostic" ? "active" : ""}`}
          onClick={() => setActiveTab("diagnostic")}
        >
          <Sparkles size={16} /> AI Health & Strategic Diagnostic
        </button>
        <button
          className={`fpw-tab-btn ${activeTab === "milestones" ? "active" : ""}`}
          onClick={() => setActiveTab("milestones")}
        >
          <Layers size={16} /> Milestone Pacing & Analysis ({milestones.length})
        </button>
        <button
          className={`fpw-tab-btn ${activeTab === "evidence" ? "active" : ""}`}
          onClick={() => setActiveTab("evidence")}
        >
          <FileText size={16} /> Student Evidence & Artifacts
        </button>
        <button
          className={`fpw-tab-btn ${activeTab === "interventions" ? "active" : ""}`}
          onClick={() => setActiveTab("interventions")}
        >
          <MessageSquare size={16} /> Faculty Guidance & Interventions ({interventions.length})
        </button>
      </div>

      {/* ── TAB CONTENT 1: AI DIAGNOSTIC & BLOCKERS ── */}
      {activeTab === "diagnostic" && (
        <div className="fpw-tab-body">
          {latestReview ? (
            <div className="fpw-diagnostic-layout">
              {/* Left Column: AI Narrative & Recommendations */}
              <div className="fpw-card fpw-diagnostic-main">
                <div className="fpw-card-header">
                  <h3 className="fpw-card-title">
                    <Sparkles size={18} className="fpw-sparkle-ico" /> AI Executive Progress Narrative
                  </h3>
                  <span className="fpw-badge-sub">
                    Evaluated on {new Date(latestReview.reviewedAt || latestReview.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="fpw-summary-box">
                  <p>{latestReview.progressAssessment?.summary || "Assessment summary unavailable."}</p>
                </div>

                {/* AI Actionable Recommendations */}
                <div className="fpw-section-block">
                  <h4 className="fpw-subhead">
                    <TrendingUp size={16} style={{ color: "#10b981" }} /> Recommended Action Items
                  </h4>
                  {latestReview.recommendations?.length > 0 ? (
                    <div className="fpw-recs-list">
                      {latestReview.recommendations.map((rec, idx) => (
                        <div key={idx} className="fpw-rec-item">
                          <span className="fpw-rec-num">{idx + 1}</span>
                          <p>{rec}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="fpw-empty-note">No specific intervention recommendations at this stage.</p>
                  )}
                </div>

                {/* Observed Evidence vs Inferences */}
                <div className="fpw-dual-grid">
                  <div className="fpw-mini-box">
                    <h5 className="fpw-mini-box-title">
                      <CheckCircle2 size={14} style={{ color: "#10b981" }} /> Verified Evidence
                    </h5>
                    <ul>
                      {latestReview.observedEvidence?.length > 0 ? (
                        latestReview.observedEvidence.map((ev, i) => <li key={i}>{ev}</li>)
                      ) : (
                        <li>No verified evidence logged yet.</li>
                      )}
                    </ul>
                  </div>
                  <div className="fpw-mini-box">
                    <h5 className="fpw-mini-box-title">
                      <Activity size={14} style={{ color: "#3b82f6" }} /> AI Context Inferences
                    </h5>
                    <ul>
                      {latestReview.inferences?.length > 0 ? (
                        latestReview.inferences.map((inf, i) => <li key={i}>{inf}</li>)
                      ) : (
                        <li>No specific inferences derived.</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Right Column: Active Blockers & Missing Evidence */}
              <div className="fpw-card fpw-diagnostic-side">
                <div className="fpw-card-header">
                  <h3 className="fpw-card-title">
                    <AlertTriangle size={18} style={{ color: "#f59e0b" }} /> Active Blockers & Risks
                  </h3>
                </div>

                <div className="fpw-blockers-stack">
                  {latestReview.risks?.length > 0 ? (
                    latestReview.risks.map((risk, idx) => (
                      <div key={idx} className="fpw-risk-card">
                        <div className="fpw-risk-header">
                          <span className="fpw-risk-tag">
                            <ShieldAlert size={12} /> RISK #{idx + 1}
                          </span>
                          <button
                            className="fpw-btn-tiny-action"
                            onClick={() => {
                              setActiveTab("interventions");
                              setInterventionForm((f) => ({
                                ...f,
                                type: "ACKNOWLEDGE_BLOCKER",
                                blockerRef: risk,
                                message: `Acknowledged blocker: ${risk}. Next steps: `,
                              }));
                            }}
                          >
                            Acknowledge / Guide
                          </button>
                        </div>
                        <p className="fpw-risk-desc">{risk}</p>
                      </div>
                    ))
                  ) : (
                    <div className="fpw-empty-card">
                      <CheckCircle2 size={24} style={{ color: "#10b981", marginBottom: 8 }} />
                      <p>Zero critical risk factors identified by AI.</p>
                    </div>
                  )}
                </div>

                {/* Missing Evidence Warnings */}
                <div className="fpw-section-block" style={{ marginTop: 24 }}>
                  <h4 className="fpw-subhead">
                    <Clock size={16} style={{ color: "#ef4444" }} /> Missing Required Evidence
                  </h4>
                  {latestReview.missingEvidence?.length > 0 ? (
                    <div className="fpw-missing-list">
                      {latestReview.missingEvidence.map((item, idx) => (
                        <div key={idx} className="fpw-missing-item">
                          <span>•</span> {item}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="fpw-empty-note">All expected deliverables are present for current phases.</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="fpw-empty-ai-box">
              <Sparkles size={40} className="fpw-sparkle-ico" />
              <h3>AI Progress Monitoring Pending</h3>
              <p>No automated progress evaluation has been run yet for this project.</p>
              <button
                className="fpw-btn-primary"
                onClick={handleRefreshAiReview}
                disabled={refreshingAi}
              >
                <RefreshCw size={16} className={refreshingAi ? "fpw-spin" : ""} />
                Execute First AI Progress Evaluation
              </button>
            </div>
          )}

          {/* Historical Reviews Accordion */}
          {reviewHistory.length > 1 && (
            <div className="fpw-card fpw-history-accordion">
              <div
                className="fpw-accordion-header"
                onClick={() => setHistoryOpen((prev) => !prev)}
              >
                <div className="fpw-accordion-title">
                  <Clock size={16} /> Progress Assessment History ({reviewHistory.length} versions)
                </div>
                {historyOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </div>
              {historyOpen && (
                <div className="fpw-accordion-content">
                  <div className="fpw-history-timeline">
                    {reviewHistory.map((rev) => (
                      <div key={rev._id} className="fpw-history-item">
                        <div className="fpw-history-meta">
                          <span className="fpw-history-ver">Version {rev.reviewVersion}</span>
                          <span className="fpw-history-date">
                            {new Date(rev.reviewedAt || rev.createdAt).toLocaleString()}
                          </span>
                          <span className={`fpw-history-status ${rev.overallStatus?.toLowerCase()}`}>
                            {rev.overallStatus}
                          </span>
                        </div>
                        <p className="fpw-history-summary">
                          {rev.progressAssessment?.summary || "No summary available."}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── TAB CONTENT 2: MILESTONES ANALYSIS ── */}
      {activeTab === "milestones" && (
        <div className="fpw-tab-body">
          <div className="fpw-card">
            <div className="fpw-card-header">
              <h3 className="fpw-card-title">
                <Layers size={18} /> Milestone Delivery & Pacing Breakdown
              </h3>
              <span className="fpw-badge-sub">
                Official institutional milestone roadmap and task delivery status
              </span>
            </div>

            {milestones.length === 0 ? (
              <div className="fpw-empty-card">
                <p>No milestone roadmap has been generated for this project yet.</p>
              </div>
            ) : (
              <div className="fpw-milestones-list">
                {milestones.map((m) => {
                  const aiAnalysis = latestReview?.milestoneAnalysis?.find(
                    (a) => a.milestoneId === m._id?.toString() || a.weekNumber === m.weekNumber
                  );

                  const isDone = m.status === "completed";
                  const isInProgress = m.status === "in_progress";

                  return (
                    <div
                      key={m._id}
                      className={`fpw-milestone-row ${
                        isDone ? "completed" : isInProgress ? "active" : ""
                      }`}
                    >
                      <div className="fpw-milestone-left">
                        <div className="fpw-ms-week-badge">
                          Week {m.weekNumber || 1}
                        </div>
                        <div className="fpw-ms-details">
                          <h4 className="fpw-ms-title">{m.title}</h4>
                          <p className="fpw-ms-desc">{m.description || "No description provided."}</p>
                          
                          {/* Deliverable info */}
                          {m.deliverable && (
                            <div className="fpw-ms-deliverable">
                              <strong>Deliverable:</strong> {m.deliverable}
                            </div>
                          )}

                          {/* AI Observation if available */}
                          {aiAnalysis?.observations && (
                            <div className="fpw-ms-ai-obs">
                              <Sparkles size={13} style={{ color: "#8b5cf6" }} />
                              <span>AI Observation: {aiAnalysis.observations}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="fpw-milestone-right">
                        <span className={`fpw-ms-status-chip ${m.status?.toLowerCase()}`}>
                          {m.status?.replace("_", " ")}
                        </span>
                        {aiAnalysis?.scheduleStatus && (
                          <span
                            className={`fpw-ms-schedule-chip ${aiAnalysis.scheduleStatus.toLowerCase()}`}
                          >
                            {aiAnalysis.scheduleStatus.replace("_", " ")}
                          </span>
                        )}
                        <div className="fpw-ms-task-counts">
                          {m.tasks?.filter((t) => t.status === "completed" || t.status === "done").length || 0} /{" "}
                          {m.tasks?.length || 0} Tasks Done
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB CONTENT 3: EVIDENCE & SUBMISSIONS HUB ── */}
      {activeTab === "evidence" && (
        <div className="fpw-tab-body">
          <div className="fpw-diagnostic-layout">
            <div className="fpw-card fpw-diagnostic-main">
              <div className="fpw-card-header">
                <h3 className="fpw-card-title">
                  <FileText size={18} /> Student Project Evidence & Submissions
                </h3>
              </div>

              <div className="fpw-evidence-item-card">
                <h4>GitHub Repository Link</h4>
                {project.githubUrl ? (
                  <a
                    href={project.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="fpw-link-btn"
                  >
                    <Github size={15} /> {project.githubUrl} <ExternalLink size={14} />
                  </a>
                ) : (
                  <p className="fpw-empty-note">Student has not attached a public GitHub repository link.</p>
                )}
              </div>

              <div className="fpw-evidence-item-card" style={{ marginTop: 16 }}>
                <h4>Problem Statement & Objectives</h4>
                <p><strong>Problem:</strong> {project.problemStatement || "N/A"}</p>
                <p><strong>Objectives:</strong> {project.objective || "N/A"}</p>
                <p><strong>Outcomes:</strong> {project.outcome || "N/A"}</p>
              </div>

              <div className="fpw-evidence-item-card" style={{ marginTop: 16 }}>
                <h4>Tech Stack & Dependencies</h4>
                <div className="fpw-tag-row" style={{ marginTop: 8 }}>
                  {project.techStack?.length > 0 ? (
                    project.techStack.map((tech, idx) => (
                      <span key={idx} className="fpw-tag-domain">{tech}</span>
                    ))
                  ) : (
                    <span>No technologies specified.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="fpw-card fpw-diagnostic-side">
              <div className="fpw-card-header">
                <h3 className="fpw-card-title">
                  <Github size={18} /> Git Activity Ingestion
                </h3>
              </div>

              <div className="fpw-git-metrics-box">
                <div className="fpw-git-stat-row">
                  <span>Status</span>
                  <strong>{latestReview?.githubActivity?.status || "NOT_CONNECTED"}</strong>
                </div>
                <div className="fpw-git-stat-row">
                  <span>Total Commits</span>
                  <strong>{latestReview?.githubActivity?.commitsCount || 0}</strong>
                </div>
                <div className="fpw-git-stat-row">
                  <span>Pull Requests</span>
                  <strong>{latestReview?.githubActivity?.prsCount || 0}</strong>
                </div>
                <div className="fpw-git-stat-row">
                  <span>Issues / Tickets</span>
                  <strong>{latestReview?.githubActivity?.issuesCount || 0}</strong>
                </div>
              </div>

              <div className="fpw-summary-box" style={{ marginTop: 16 }}>
                <strong>Activity Summary:</strong>
                <p style={{ marginTop: 6, fontSize: "0.88rem" }}>
                  {latestReview?.githubActivity?.activitySummary ||
                    "No automatic commit logs found. Student might be pushing to a private repository or work in local environment."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB CONTENT 4: FACULTY GUIDANCE & INTERVENTIONS ── */}
      {activeTab === "interventions" && (
        <div className="fpw-tab-body">
          <div className="fpw-diagnostic-layout">
            {/* Left Column: Form to log new intervention */}
            <div className="fpw-card fpw-diagnostic-side">
              <div className="fpw-card-header">
                <h3 className="fpw-card-title">
                  <MessageSquare size={18} /> Record Faculty Intervention
                </h3>
              </div>

              <form onSubmit={handleSubmitIntervention} className="fpw-form">
                <div className="fpw-form-group">
                  <label>Intervention Protocol Type</label>
                  <select
                    className="fpw-select"
                    value={interventionForm.type}
                    onChange={(e) =>
                      setInterventionForm((f) => ({ ...f, type: e.target.value }))
                    }
                  >
                    <option value="COMMENT">Formal Guidance Comment</option>
                    <option value="CORRECTIVE_ACTION">Assign Corrective Action</option>
                    <option value="ACKNOWLEDGE_BLOCKER">Acknowledge Active Blocker</option>
                  </select>
                </div>

                {interventionForm.type === "ACKNOWLEDGE_BLOCKER" && (
                  <div className="fpw-form-group">
                    <label>Blocker Reference</label>
                    <input
                      type="text"
                      className="fpw-input"
                      placeholder="e.g. Missing authentication module or API timeout"
                      value={interventionForm.blockerRef}
                      onChange={(e) =>
                        setInterventionForm((f) => ({ ...f, blockerRef: e.target.value }))
                      }
                    />
                  </div>
                )}

                <div className="fpw-form-group">
                  <label>Guidance / Remarks *</label>
                  <textarea
                    rows={4}
                    className="fpw-textarea"
                    placeholder="Provide detailed institutional feedback or recommendations for the student..."
                    value={interventionForm.message}
                    onChange={(e) =>
                      setInterventionForm((f) => ({ ...f, message: e.target.value }))
                    }
                    required
                  />
                </div>

                {interventionForm.type === "CORRECTIVE_ACTION" && (
                  <div className="fpw-form-group">
                    <label>Action Required from Student</label>
                    <input
                      type="text"
                      className="fpw-input"
                      placeholder="e.g. Push database schema migrations by Friday"
                      value={interventionForm.actionRequired}
                      onChange={(e) =>
                        setInterventionForm((f) => ({ ...f, actionRequired: e.target.value }))
                      }
                    />
                  </div>
                )}

                <div className="fpw-checkbox-row">
                  <label className="fpw-checkbox-label">
                    <input
                      type="checkbox"
                      checked={interventionForm.isConfidential}
                      onChange={(e) =>
                        setInterventionForm((f) => ({ ...f, isConfidential: e.target.checked }))
                      }
                    />
                    <span>
                      <Lock size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />
                      Confidential (Faculty Internal Note Only)
                    </span>
                  </label>
                </div>

                {interventionSuccess && (
                  <div className="fpw-alert fpw-alert-success">
                    <CheckCircle2 size={16} /> {interventionSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  className="fpw-btn-primary full-width"
                  disabled={submittingIntervention}
                >
                  <Send size={15} />
                  {submittingIntervention ? "Recording..." : "Log Official Intervention"}
                </button>
              </form>
            </div>

            {/* Right Column: Historical Interventions Feed */}
            <div className="fpw-card fpw-diagnostic-main">
              <div className="fpw-card-header">
                <h3 className="fpw-card-title">
                  <Clock size={18} /> Official Faculty Intervention Timeline ({interventions.length})
                </h3>
              </div>

              {interventions.length === 0 ? (
                <div className="fpw-empty-card">
                  <MessageSquare size={32} style={{ color: "#64748b", marginBottom: 8 }} />
                  <p>No interventions logged yet. Record guidance on the left to assist student pacing.</p>
                </div>
              ) : (
                <div className="fpw-interventions-list">
                  {interventions
                    .slice()
                    .reverse()
                    .map((item, idx) => (
                      <div
                        key={item._id || idx}
                        className={`fpw-intervention-card ${
                          item.type === "CORRECTIVE_ACTION"
                            ? "action-required"
                            : item.type === "ACKNOWLEDGE_BLOCKER"
                            ? "blocker-ack"
                            : ""
                        }`}
                      >
                        <div className="fpw-int-header">
                          <div className="fpw-int-author">
                            <strong>{item.facultyId?.name || "Presiding Mentor"}</strong>
                            <span className="fpw-int-date">
                              • {new Date(item.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <div className="fpw-int-tags">
                            <span className={`fpw-int-type-tag ${item.type?.toLowerCase()}`}>
                              {item.type?.replace("_", " ")}
                            </span>
                            {item.isConfidential && (
                              <span className="fpw-confidential-pill">
                                <Lock size={11} /> Confidential
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="fpw-int-msg">{item.message}</p>

                        {item.blockerRef && (
                          <div className="fpw-int-blocker-ref">
                            <Flag size={13} style={{ color: "#f59e0b" }} />
                            <span>Referenced Blocker: {item.blockerRef}</span>
                          </div>
                        )}

                        {item.actionRequired && (
                          <div className="fpw-int-action-req">
                            <CheckCheck size={13} style={{ color: "#8b5cf6" }} />
                            <span>Student Required Action: {item.actionRequired}</span>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FacultyProgressWorkspace;
