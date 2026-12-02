import React, { useEffect, useState, useCallback } from "react";
import { Navigate } from "react-router-dom";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { 
  RotateCcw, CheckCircle2, XCircle, Users, Zap, 
  Sparkles, Shield, BookOpen, AlertCircle, Send, Check
} from "lucide-react";
import AIReviewCard from "../../components/AIReviewCard";
import Loader from "../../components/common/Loader";
import "./MentorRequests.css";

const MentorRequests = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rejectForm, setRejectForm] = useState({ id: null, type: "", reason: "", suggestions: "" });

  if (!user) return <Navigate to="/login" replace />;
  if (!["faculty", "hod", "admin"].includes(user.role)) {
    return <Navigate to="/student/projects" replace />;
  }

  const loadRequests = useCallback(async () => {
    setActionError("");
    setLoading(true);
    try {
      const res = await api.get("/mentor-requests/incoming");
      const arr = Array.isArray(res.data?.requests) ? res.data.requests : (Array.isArray(res.data) ? res.data : []);
      setRequests(arr);
    } catch (err) {
      setActionError("Failed to synchronize with request registry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
    const id = setInterval(loadRequests, 60000);
    return () => clearInterval(id);
  }, [loadRequests]);

  const handleDecision = async (id, decision, extra = {}) => {
    setActionError("");
    setActionSuccess("");
    setBusyId(id);
    try {
      await api.post(`/mentor-requests/${id}/decision`, { decision, ...extra });
      setRequests((prev) => prev.filter((r) => r._id !== id));
      setRejectForm({ id: null, type: "", reason: "", suggestions: "" });
      setActionSuccess(
        decision === "APPROVE" 
          ? "Mentorship request approved! Project assigned to your supervision."
          : decision === "REJECT_AND_RECREATE"
          ? "Revision instructions successfully transmitted to student."
          : "Request declined."
      );
      setTimeout(() => setActionSuccess(""), 5000);
    } catch (err) {
      const msg = err.response?.data?.message || "Decision transmission failed.";
      const details = err.response?.data?.details;
      setActionError(`${msg}${details ? " : " + details.join(", ") : ""}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="exe-wrapper">
      <div className="exe-view-container">
        
        <header className="exe-view-header">
          <div className="header-text">
            <span className="exe-tag">
              <Shield size={13} style={{ display: "inline", marginRight: "4px" }} />
              Official Faculty Governance
            </span>
            <h1 className="exe-title">Incoming Project & Mentor Requests</h1>
            <p className="exe-subtitle" style={{ color: "#64748b", fontSize: "0.92rem", marginTop: "6px" }}>
              Human-in-the-Loop Evaluation: Review AI Suitability Dossiers and exercise final academic authority to approve, reject, or request proposal revisions.
            </p>
          </div>
          <div className="request-counter">
            <span className="count-label">{requests.length} Pending Actions</span>
          </div>
        </header>

        {actionSuccess && (
          <div className="exe-alert success" style={{ background: "rgba(16, 185, 129, 0.15)", border: "1px solid #10b981", color: "#065f46", padding: "14px 20px", borderRadius: "12px", marginBottom: "20px", fontWeight: "600", display: "flex", alignItems: "center", gap: "8px" }}>
            <CheckCircle2 size={18} /> {actionSuccess}
          </div>
        )}
        {actionError && <div className="exe-alert error">{actionError}</div>}

        {loading ? (
          <Loader type="regular" message="Accessing secure queue & AI dossiers..." />
        ) : requests.length === 0 ? (
          <div className="exe-empty-state-box">
            <Check size={32} color="#10b981" style={{ marginBottom: "12px" }} />
            <h3>Your advisory queue is clear</h3>
            <p>All student mentorship applications have been reviewed.</p>
          </div>
        ) : (
          <div className="exe-request-stack">
            {requests.map((request) => {
              const proj = request.projectId || {};
              const reviewDoc = request.aiReviewId || proj.latestAiReview;

              return (
                <div key={request._id} className="exe-card-medium request-item">
                  <div className="request-card-grid">
                    
                    {/* Project Header */}
                    <div className="request-project-hdr">
                      <div>
                        <h3 className="request-project-title">
                          {proj.title || "Project Title Unavailable"}
                        </h3>
                        <div style={{ display: "flex", gap: "8px", marginTop: "6px", flexWrap: "wrap" }}>
                          <span className="exe-pill domain">{proj.domain || "Technology"}</span>
                          <span className="exe-pill type">{proj.projectType || "Standard Project"}</span>
                          {proj.techStack && proj.techStack.length > 0 && (
                            <span className="exe-pill stack">{Array.isArray(proj.techStack) ? proj.techStack.join(", ") : proj.techStack}</span>
                          )}
                        </div>
                      </div>
                      <div className="request-counter">
                        ID: {proj._id ? proj._id.slice(-6).toUpperCase() : "N/A"}
                      </div>
                    </div>

                    {/* Petitioner Student Info */}
                    <div className="petitioner-info">
                      <div className="info-text">
                        <Users size={15} /> 
                        <strong>{request.studentId?.name || "Unknown Student"}</strong>
                        <span style={{ color: "#64748b", fontWeight: "400" }}>({request.studentId?.email})</span>
                      </div>
                      <div className="info-text">
                        <Zap size={15} /> 
                        Semester {request.studentId?.semester || "N/A"} • {request.studentId?.department || "General Engineering"}
                      </div>
                      {request.studentId?.skills && request.studentId.skills.length > 0 && (
                        <div className="info-text" style={{ gridColumn: "1 / -1" }}>
                          <BookOpen size={15} />
                          <span>Student Skills: <strong>{request.studentId.skills.join(", ")}</strong></span>
                        </div>
                      )}
                    </div>

                    {/* Student Mentorship Message */}
                    {request.message && (
                      <div className="proposal-box" style={{ borderColor: "#cbd5e1" }}>
                        <span className="proposal-label">Student Mentorship Note</span>
                        <p className="proposal-text" style={{ fontStyle: "normal", color: "#1e293b" }}>
                          "{request.message}"
                        </p>
                      </div>
                    )}

                    {/* Proposal Problem Statement */}
                    <div className="proposal-box">
                      <span className="proposal-label">Problem Statement & Objectives</span>
                      <p className="proposal-text">
                        <strong>Problem: </strong>
                        {proj.problemStatement || proj.description || "No description provided."}
                      </p>
                      {proj.objective && (
                        <p className="proposal-text" style={{ marginTop: "8px" }}>
                          <strong>Technical Objective: </strong>{proj.objective}
                        </p>
                      )}
                      {proj.outcome && (
                        <p className="proposal-text" style={{ marginTop: "8px" }}>
                          <strong>Deliverable Outcome: </strong>{proj.outcome}
                        </p>
                      )}
                    </div>

                    {/* ── Embedded AI Suitability Dossier ── */}
                    {reviewDoc && (
                      <div style={{ gridColumn: "1 / -1", marginTop: "10px" }}>
                        <AIReviewCard
                          review={reviewDoc}
                          project={proj}
                          isFaculty={true}
                        />
                      </div>
                    )}

                    {/* Faculty Action Controls */}
                    <div className="request-actions-container" style={{ gridColumn: "1 / -1", marginTop: "16px" }}>
                      {rejectForm.id === request._id ? (
                        <div className="reject-recreate-panel" style={{ width: "100%", background: "#fffbeb", border: "1px solid #fde68a", padding: "20px", borderRadius: "14px" }}>
                          <h4 style={{ margin: "0 0 10px", color: "#92400e", fontSize: "0.95rem", fontWeight: "800" }}>
                            {rejectForm.type === "REJECT_AND_RECREATE" ? "Request Proposal Revision (Re-do)" : "Decline Mentorship Request"}
                          </h4>
                          
                          <label style={{ display: "block", fontSize: "0.8rem", fontWeight: "700", color: "#78350f", marginBottom: "4px" }}>
                            Reason for {rejectForm.type === "REJECT_AND_RECREATE" ? "Revision" : "Declining"} *
                          </label>
                          <textarea 
                            className="acadx-input-mini" 
                            placeholder={rejectForm.type === "REJECT_AND_RECREATE" ? "Explain why the project needs revision..." : "State reason for declining..."}
                            style={{ width: "100%", marginBottom: "12px", background: "#ffffff", border: "1px solid #fcd34d", borderRadius: "8px", padding: "10px" }}
                            value={rejectForm.reason}
                            onChange={(e) => setRejectForm(f => ({...f, reason: e.target.value}))}
                            rows={3}
                          />

                          {rejectForm.type === "REJECT_AND_RECREATE" && (
                            <>
                              <label style={{ display: "block", fontSize: "0.8rem", fontWeight: "700", color: "#78350f", marginBottom: "4px" }}>
                                Actionable Suggestions for Student
                              </label>
                              <textarea 
                                className="acadx-input-mini" 
                                placeholder="Specific technologies, narrower scope, or curriculum adjustments the student should make..."
                                style={{ width: "100%", marginBottom: "16px", background: "#ffffff", border: "1px solid #fcd34d", borderRadius: "8px", padding: "10px" }}
                                value={rejectForm.suggestions}
                                onChange={(e) => setRejectForm(f => ({...f, suggestions: e.target.value}))}
                                rows={3}
                              />
                            </>
                          )}

                          <div style={{ display: "flex", gap: "10px" }}>
                            <button
                              onClick={() => handleDecision(request._id, rejectForm.type, { reason: rejectForm.reason, suggestions: rejectForm.suggestions })}
                              className="exe-btn exe-btn-success-sm"
                              style={{ background: rejectForm.type === "REJECT_AND_RECREATE" ? "#d97706" : "#ef4444" }}
                              disabled={busyId === request._id}
                            >
                              <Send size={15} />
                              <span>{rejectForm.type === "REJECT_AND_RECREATE" ? "Confirm & Send to Student" : "Confirm Decline"}</span>
                            </button>
                            <button
                              onClick={() => setRejectForm({ id: null, type: "", reason: "", suggestions: "" })}
                              className="exe-btn exe-btn-danger-sm"
                              style={{ background: "#ffffff", color: "#64748b", border: "1px solid #cbd5e1" }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="request-actions-row" style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                          {/* Approve Button */}
                          <button
                            onClick={() => handleDecision(request._id, "APPROVE")}
                            className="exe-btn exe-btn-approve"
                            style={{ background: "linear-gradient(135deg, #10b981 0%, #059669 100%)", color: "#ffffff", flex: "2", minWidth: "200px" }}
                            disabled={busyId === request._id}
                          >
                            <CheckCircle2 size={16} />
                            <span>{busyId === request._id ? "Processing..." : "Approve Proposal & Accept Mentorship"}</span>
                          </button>

                          {/* Request Revision Button */}
                          <button
                            onClick={() => setRejectForm({ id: request._id, type: "REJECT_AND_RECREATE", reason: "", suggestions: "" })}
                            className="exe-btn exe-btn-redo"
                            style={{ background: "rgba(245, 158, 11, 0.12)", color: "#b45309", border: "1px solid rgba(245, 158, 11, 0.3)", flex: "1.2" }}
                            disabled={busyId === request._id}
                          >
                            <RotateCcw size={16} />
                            <span>Request Revision (Re-do)</span>
                          </button>

                          {/* Decline Button */}
                          <button
                            onClick={() => setRejectForm({ id: request._id, type: "REJECT", reason: "", suggestions: "" })}
                            className="exe-btn exe-btn-decline"
                            style={{ background: "rgba(239, 68, 68, 0.08)", color: "#dc2626", border: "1px solid rgba(239, 68, 68, 0.2)", flex: "1" }}
                            disabled={busyId === request._id}
                          >
                            <XCircle size={16} />
                            <span>Decline</span>
                          </button>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MentorRequests;