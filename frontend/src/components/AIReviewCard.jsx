// frontend/src/components/AIReviewCard.jsx
import React, { useState } from "react";
import { 
  Sparkles, CheckCircle, AlertTriangle, HelpCircle, 
  ChevronDown, ChevronUp, ArrowRight, RefreshCw, 
  Award, Layers, Check, X, ShieldAlert, BookOpen, Clock
} from "lucide-react";
import { Link } from "react-router-dom";
import "./AIReviewCard.css";

const AIReviewCard = ({ 
  review, 
  project, 
  onResubmit, 
  isSubmitting = false, 
  isFaculty = false 
}) => {
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState("feedback"); // feedback | rubrics | faculty

  if (!review) return null;

  const decision = review.decision || "NEEDS_REVISION";
  const score = review.suitabilityScore || 0;
  const version = review.reviewVersion || 1;

  const getDecisionBadge = () => {
    switch (decision) {
      case "SUITABLE_FOR_FACULTY_REVIEW":
        return (
          <div className="air-badge suitable">
            <Sparkles size={14} className="air-badge-icon" />
            <span>Suitable for Faculty Review</span>
          </div>
        );
      case "NEEDS_REVISION":
        return (
          <div className="air-badge revision">
            <AlertTriangle size={14} className="air-badge-icon" />
            <span>Revision Required</span>
          </div>
        );
      case "INSUFFICIENT_INFORMATION":
        return (
          <div className="air-badge incomplete">
            <HelpCircle size={14} className="air-badge-icon" />
            <span>Insufficient Information</span>
          </div>
        );
      default:
        return (
          <div className="air-badge neutral">
            <Layers size={14} />
            <span>{decision}</span>
          </div>
        );
    }
  };

  const getScoreColor = (val) => {
    if (val >= 80) return "#10B981";
    if (val >= 60) return "#F59E0B";
    return "#EF4444";
  };

  const isSuitable = decision === "SUITABLE_FOR_FACULTY_REVIEW";

  return (
    <div className={`air-card ${decision.toLowerCase()}`}>
      {/* Header Accent Glow */}
      <div className="air-header">
        <div className="air-header-left">
          <div className="air-tag">
            <Sparkles size={13} />
            <span>AcadX AI Project Review Agent</span>
            <span className="air-ver-badge">v{version}</span>
          </div>
          <div className="air-badge-row">
            {getDecisionBadge()}
          </div>
        </div>

        <div className="air-header-right">
          <div className="air-score-gauge">
            <div className="air-score-ring" style={{ borderColor: getScoreColor(score) }}>
              <span className="air-score-val" style={{ color: getScoreColor(score) }}>{score}</span>
              <span className="air-score-max">/100</span>
            </div>
            <div className="air-score-label">Suitability Score</div>
          </div>
          <button 
            type="button" 
            className="air-toggle-btn"
            onClick={() => setExpanded(!expanded)}
            aria-label="Toggle AI review details"
          >
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>

      {/* Expandable Body */}
      {expanded && (
        <div className="air-body">
          {/* Navigation Tabs */}
          <div className="air-tabs">
            <button 
              type="button"
              className={`air-tab ${activeTab === "feedback" ? "active" : ""}`}
              onClick={() => setActiveTab("feedback")}
            >
              Actionable Feedback
            </button>
            <button 
              type="button"
              className={`air-tab ${activeTab === "rubrics" ? "active" : ""}`}
              onClick={() => setActiveTab("rubrics")}
            >
              Academic & Technical Rubrics
            </button>
            {(isFaculty || review.facultySummary) && (
              <button 
                type="button"
                className={`air-tab ${activeTab === "faculty" ? "active" : ""}`}
                onClick={() => setActiveTab("faculty")}
              >
                Faculty Dossier Summary
              </button>
            )}
          </div>

          {/* Tab 1: Feedback */}
          {activeTab === "feedback" && (
            <div className="air-tab-content">
              {review.studentFeedback && (
                <div className="air-feedback-box">
                  <div className="air-sub-heading">Student Guidance & Insights</div>
                  <p className="air-feedback-text">{review.studentFeedback}</p>
                </div>
              )}

              <div className="air-grid-2">
                {/* Strengths */}
                <div className="air-list-card strengths">
                  <div className="air-list-title positive">
                    <Check size={16} /> Key Strengths
                  </div>
                  {review.strengths && review.strengths.length > 0 ? (
                    <ul className="air-list">
                      {review.strengths.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="air-empty-txt">No strengths noted yet.</p>
                  )}
                </div>

                {/* Concerns */}
                <div className="air-list-card concerns">
                  <div className="air-list-title warning">
                    <AlertTriangle size={16} /> Key Concerns
                  </div>
                  {review.concerns && review.concerns.length > 0 ? (
                    <ul className="air-list">
                      {review.concerns.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="air-empty-txt">No major academic concerns found.</p>
                  )}
                </div>
              </div>

              {/* Recommendations & Suggested Changes */}
              {((review.recommendations && review.recommendations.length > 0) || 
                (review.suggestedChanges && review.suggestedChanges.length > 0)) && (
                <div className="air-recommendations-box">
                  <div className="air-sub-heading">Suggested Next Steps</div>
                  <ul className="air-rec-list">
                    {(review.recommendations || []).concat(review.suggestedChanges || []).map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Rubrics */}
          {activeTab === "rubrics" && (
            <div className="air-tab-content">
              {/* Academic Fit */}
              <div className="air-rubric-section">
                <div className="air-sub-heading">1. Academic Fit & Curriculum Alignment</div>
                <div className="air-rubric-grid">
                  {review.academicFit && Object.entries(review.academicFit).map(([key, val]) => (
                    <div key={key} className="air-rubric-item">
                      <div className="air-rubric-top">
                        <span className="air-rubric-name">{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</span>
                        <span className="air-rubric-score" style={{ color: getScoreColor(val?.score || 0) }}>
                          {val?.score ?? "N/A"}/100
                        </span>
                      </div>
                      <p className="air-rubric-reason">{val?.reasoning || "No evaluation details provided."}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Technical Fit */}
              <div className="air-rubric-section" style={{ marginTop: "18px" }}>
                <div className="air-sub-heading">2. Technical Feasibility & Timeline Scope</div>
                <div className="air-rubric-grid">
                  {review.technicalFit && Object.entries(review.technicalFit).map(([key, val]) => (
                    <div key={key} className="air-rubric-item">
                      <div className="air-rubric-top">
                        <span className="air-rubric-name">{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</span>
                        <span className="air-rubric-score" style={{ color: getScoreColor(val?.score || 0) }}>
                          {val?.score ?? "N/A"}/100
                        </span>
                      </div>
                      <p className="air-rubric-reason">{val?.reasoning || "No evaluation details provided."}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Faculty Dossier */}
          {activeTab === "faculty" && review.facultySummary && (
            <div className="air-tab-content">
              <div className="air-faculty-dossier">
                <div className="air-sub-heading">Executive Faculty Summary</div>
                <p className="air-faculty-txt">{review.facultySummary}</p>
                <div className="air-dossier-meta">
                  <span>Confidence Level: <strong>{Math.round((review.confidence || 0.9) * 100)}%</strong></span>
                  <span>Evaluator: <strong>AcadX HITL Agent Core (Gemini)</strong></span>
                </div>
              </div>
            </div>
          )}

          {/* Action Footer for Student */}
          {!isFaculty && (
            <div className="air-actions-footer">
              {isSuitable ? (
                <div className="air-suitable-action-row">
                  <div className="air-success-note">
                    <CheckCircle size={18} color="#10B981" />
                    <span>Your proposal is certified academically suitable. You can now request a faculty mentor.</span>
                  </div>
                  {project && (
                    <Link 
                      to={`/student/request-mentor?projectId=${project._id}`}
                      className="air-btn air-btn-primary"
                    >
                      <span>Request Faculty Mentor</span>
                      <ArrowRight size={16} />
                    </Link>
                  )}
                </div>
              ) : (
                <div className="air-revision-action-row">
                  <div className="air-warning-note">
                    <AlertTriangle size={18} color="#F59E0B" />
                    <span>Please update the proposal parameters based on AI feedback before resubmitting.</span>
                  </div>
                  <div className="air-btn-group">
                    {project && (() => {
                      const recs = review.recommendations || [];
                      const changes = review.suggestedChanges || [];
                      const stepsList = recs.concat(changes);
                      const stepsText = stepsList.length > 0 
                        ? stepsList.map((s, i) => `${i + 1}. ${s}`).join("\n")
                        : (review.studentFeedback || "");
                      const reasonText = (review.concerns || []).join("; ");
                      const editUrl = `/student/edit-project/${project._id}?suggestions=${encodeURIComponent(stepsText)}&reason=${encodeURIComponent(reasonText)}&source=ai_review`;

                      return (
                        <Link 
                          to={editUrl}
                          className="air-btn air-btn-secondary"
                        >
                          Edit Proposal
                        </Link>
                      );
                    })()}
                    {onResubmit && (
                      <button
                        type="button"
                        className="air-btn air-btn-resubmit"
                        onClick={onResubmit}
                        disabled={isSubmitting}
                      >
                        <RefreshCw size={15} className={isSubmitting ? "air-spin" : ""} />
                        <span>{isSubmitting ? "Submitting..." : "Resubmit for AI Review"}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AIReviewCard;
