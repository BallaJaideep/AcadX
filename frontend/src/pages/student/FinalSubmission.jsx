import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { getFinalSubmission, submitFinalSubmission } from "../../api/finalSubmission";
import { fileUrl, downloadFile } from "../../utils/fileUrl";
import {
  Award,
  CheckCircle,
  AlertTriangle,
  FileText,
  Eye,
  Download,
  Sparkles,
  Layers,
  ChevronRight,
  TrendingUp,
  Clock,
} from "lucide-react";
import "./FinalSubmission.css";

const RUBRIC_NAMES = {
  technicalImplementation: { label: "Technical Implementation", max: 20 },
  milestoneCompletion: { label: "Milestone Completion", max: 25 },
  submissionQuality: { label: "Submission Quality", max: 25 },
  githubConsistency: { label: "GitHub Consistency", max: 20 },
  timelineAdherence: { label: "Timeline Adherence", max: 10 },
};

const FinalSubmission = () => {
  const { projectId: id } = useParams();
  const [ppt, setPpt] = useState(null);
  const [document, setDocument] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const loadSubmission = async () => {
    try {
      const res = await getFinalSubmission(id);
      setSubmission(res.submission);
    } catch (err) {
      setSubmission(null);
    }
  };

  useEffect(() => {
    loadSubmission();
  }, [id]);

  const submitFinal = async () => {
    if (!ppt || !document) {
      alert("Please upload both presentation slides (PPT) and technical document (PDF).");
      return;
    }

    const formData = new FormData();
    formData.append("ppt", ppt);
    formData.append("document", document);
    formData.append("projectId", id);

    try {
      setLoading(true);
      await submitFinalSubmission(id, formData);
      alert("Final project deliverables uploaded successfully! AI evaluation dossier is processing.");
      setIsEditing(false);
      loadSubmission();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || err.message || "Submission failed");
    } finally {
      setLoading(false);
    }
  };

  const isApproved = submission?.status === "approved";
  const isChangesRequested = submission?.status === "changes_requested";
  const showUploadForm = !submission || isChangesRequested || isEditing;

  return (
    <div className="exe-wrapper">
      <div className="exe-compact-card" style={{ maxWidth: 900 }}>
        <header className="exe-card-header">
          <div className="title-area">
            <span className="exe-tag">Final Academic Milestone</span>
            <h1 className="exe-title">Project Final Evaluation & Defense</h1>
          </div>
          {submission && (
            <div className={`exe-status-pill ${submission.status}`}>
              {isApproved ? "Official Grade Finalized" : submission.status.replace("_", " ")}
            </div>
          )}
        </header>

        <div className="exe-card-body">
          
          {/* Status Feedback Banners */}
          {isApproved && (
            <div className="exe-alert success" style={{ display: "flex", gap: 14, alignItems: "center", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "16px 20px", borderRadius: 10, color: "#166534", marginBottom: 24 }}>
              <Award size={28} color="#16a34a" />
              <div>
                <strong style={{ fontSize: "1.05rem" }}>Academic Evaluation Finalized</strong>
                <p style={{ margin: "3px 0 0", color: "#15803d", fontSize: "0.9rem" }}>
                  Your faculty mentor has reviewed your deliverables and recorded the official final grade.
                </p>
              </div>
            </div>
          )}

          {isChangesRequested && (
            <div className="exe-alert warning" style={{ display: "flex", gap: 14, alignItems: "center", background: "#fffbeb", border: "1px solid #fde68a", padding: "16px 20px", borderRadius: 10, color: "#92400e", marginBottom: 24 }}>
              <AlertTriangle size={28} color="#d97706" />
              <div>
                <strong style={{ fontSize: "1.05rem" }}>Deliverable Revisions Requested</strong>
                <p style={{ margin: "3px 0 0", color: "#b45309", fontSize: "0.9rem" }}>
                  {submission.facultyRemarks || submission.remarks || "Faculty has requested updates. Please review the guidance and re-upload your deliverables below."}
                </p>
              </div>
            </div>
          )}

          {/* Submission Form (When not submitted, changes requested, or editing) */}
          {showUploadForm ? (
            <div className="exe-upload-grid">
              <div className="upload-box">
                <label className="exe-label">Presentation Deck (PPT / PPTX)</label>
                <div className="custom-file-input">
                  <input
                    type="file"
                    accept=".pdf,.ppt,.pptx"
                    onChange={(e) => setPpt(e.target.files[0])}
                  />
                  <div className="file-dummy">
                    {ppt ? ppt.name : "Select Presentation Slides (.pptx)"}
                  </div>
                </div>
              </div>

              <div className="upload-box">
                <label className="exe-label">Technical Report (PDF)</label>
                <div className="custom-file-input">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setDocument(e.target.files[0])}
                  />
                  <div className="file-dummy">
                    {document ? document.name : "Select Technical Document (.pdf)"}
                  </div>
                </div>
              </div>

              <div className="exe-form-footer">
                <p className="exe-disclaimer">
                  By submitting, you certify that all code and deliverables represent original work adhering to academic placement standards.
                </p>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="exe-btn-ghost-small"
                      style={{ padding: "10px 16px", borderRadius: 6, fontSize: "14px" }}
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={submitFinal}
                    disabled={loading}
                    className="exe-btn-primary"
                    style={{ minWidth: 200 }}
                  >
                    {loading ? "Uploading & Analyzing..." : (isEditing ? "Save & Re-upload" : "Submit Final Project")}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              
              {/* Submitted Deliverables Card */}
              <section className="exe-card-medium metric-card" style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <h3 className="section-label-slate" style={{ fontSize: "0.95rem", fontWeight: 700, color: "#475569", margin: 0 }}>
                    Submitted Deliverables
                  </h3>
                  {!isApproved && (
                    <button
                      onClick={() => setIsEditing(true)}
                      className="exe-btn-ghost-small"
                      style={{ fontSize: "12px", padding: "4px 10px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: 4, cursor: "pointer" }}
                    >
                      🔄 Re-upload / Replace Files
                    </button>
                  )}
                </div>
                <div className="metric-list">
                  <div className="metric-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #e2e8f0" }}>
                    <div>
                      <span className="main-entity" style={{ fontWeight: 600, color: "#1e293b" }}>Presentation Deck (PPT)</span>
                      <span className="sub-entity" style={{ display: "block", fontSize: "0.75rem", color: "#64748b" }}>
                        Submitted: {new Date(submission.submittedAt || submission.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <a
                        href={fileUrl(submission.pptPath)}
                        target="_blank"
                        rel="noreferrer"
                        className="exe-btn-ghost-small"
                        style={{ textDecoration: "none", background: "#e0e7ff", color: "#4f46e5", border: "1px solid #c7d2fe", padding: "6px 12px", borderRadius: "4px", fontSize: "13px" }}
                      >
                        <Eye size={13} style={{ marginRight: 4 }} /> View PPT
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadFile(submission.pptPath, "Project_Presentation")}
                        className="exe-btn-primary"
                        style={{ background: "#475569", padding: "6px 12px", fontSize: "12px", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                      >
                        <Download size={13} style={{ marginRight: 4 }} /> Download
                      </button>
                    </div>
                  </div>

                  <div className="metric-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0" }}>
                    <div>
                      <span className="main-entity" style={{ fontWeight: 600, color: "#1e293b" }}>Technical Report (PDF)</span>
                      <span className="sub-entity" style={{ display: "block", fontSize: "0.75rem", color: "#64748b" }}>
                        Submitted: {new Date(submission.submittedAt || submission.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <a
                        href={fileUrl(submission.documentPath)}
                        target="_blank"
                        rel="noreferrer"
                        className="exe-btn-ghost-small"
                        style={{ textDecoration: "none", background: "#e0e7ff", color: "#4f46e5", border: "1px solid #c7d2fe", padding: "6px 12px", borderRadius: "4px", fontSize: "13px" }}
                      >
                        <Eye size={13} style={{ marginRight: 4 }} /> View PDF
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadFile(submission.documentPath, "Project_Technical_Document")}
                        className="exe-btn-primary"
                        style={{ background: "#475569", padding: "6px 12px", fontSize: "12px", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                      >
                        <Download size={13} style={{ marginRight: 4 }} /> Download
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Official Academic Grade & Results Card (Only after Faculty Finalization) */}
              {isApproved && (
                <section className="exe-card-medium wide-card" style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 24, boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #f1f5f9", paddingBottom: 16, marginBottom: 20 }}>
                    <div>
                      <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", color: "#4f46e5", letterSpacing: "0.05em" }}>
                        OFFICIAL ACADEMIC STATEMENT
                      </span>
                      <h2 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#0f172a", margin: "4px 0 0" }}>
                        Final Evaluation Grade
                      </h2>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "2.4rem", fontWeight: 900, color: "#10b981", lineHeight: 1 }}>
                        {submission.finalScore} <span style={{ fontSize: "1rem", color: "#64748b", fontWeight: 600 }}>/ 100</span>
                      </div>
                      <span style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>
                        Points Awarded: +{submission.pointsAwarded || submission.finalScore} pts
                      </span>
                    </div>
                  </div>

                  {/* Rubric Breakdown Grid */}
                  {submission.facultyCategoryScores && (
                    <div style={{ marginBottom: 24 }}>
                      <h4 style={{ fontSize: "0.85rem", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>
                        Faculty Rubric Breakdown
                      </h4>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                        {Object.entries(RUBRIC_NAMES).map(([key, config]) => {
                          const score = submission.facultyCategoryScores[key] ?? 0;
                          return (
                            <div key={key} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "12px 14px" }}>
                              <span style={{ fontSize: "0.75rem", color: "#64748b", display: "block", marginBottom: 4 }}>
                                {config.label}
                              </span>
                              <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#1e293b" }}>
                                {score} <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>/ {config.max}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Evaluator Remarks */}
                  {(submission.facultyRemarks || submission.remarks) && (
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16, marginBottom: 20 }}>
                      <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>
                        Faculty Mentor Remarks
                      </span>
                      <p style={{ margin: "8px 0 0", color: "#334155", fontSize: "0.95rem", lineHeight: 1.5 }}>
                        {submission.facultyRemarks || submission.remarks}
                      </p>
                    </div>
                  )}

                  {/* Student Career Portfolio Highlights */}
                  {submission.aiHighlights && (
                    <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: 18, marginTop: 18 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                        <Sparkles size={16} color="#8b5cf6" />
                        <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#7c3aed" }}>
                          Career Portfolio Assessment Highlights
                        </span>
                      </div>
                      {submission.aiHighlights.academicSummary && (
                        <p style={{ fontSize: "0.85rem", color: "#475569", lineHeight: 1.5, marginBottom: 12 }}>
                          {submission.aiHighlights.academicSummary}
                        </p>
                      )}
                      {submission.aiHighlights.strengths?.length > 0 && (
                        <div>
                          <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#059669", textTransform: "uppercase" }}>
                            Key Demonstrated Competencies:
                          </span>
                          <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: "0.85rem", color: "#334155" }}>
                            {submission.aiHighlights.strengths.map((str, idx) => (
                              <li key={idx}>{str}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Pending Faculty Review State */}
              {submission.status === "submitted" && (
                <div style={{ background: "#f0f9ff", border: "1px solid #bae6fd", padding: "18px 20px", borderRadius: 10, color: "#0369a1", display: "flex", gap: 12, alignItems: "center" }}>
                  <Clock size={24} color="#0284c7" />
                  <div>
                    <strong style={{ fontSize: "0.95rem" }}>Under Faculty Mentor Review</strong>
                    <p style={{ margin: "2px 0 0", fontSize: "0.85rem", color: "#0284c7" }}>
                      Your deliverables have been received and the AI evaluation dossier has been generated. Official final marks will appear here once finalized by your faculty mentor.
                    </p>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FinalSubmission;