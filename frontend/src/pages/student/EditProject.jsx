import React, { useState, useEffect } from "react";
import api from "../../api/client";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, AlertTriangle, Lightbulb, Save,
  RefreshCw, CheckCircle, Zap, Globe, Cpu,
  Sparkles, FileText, ListPlus, Copy, RotateCcw,
  ArrowDownCircle, Check, BookOpen
} from "lucide-react";
import Loader from "../../components/common/Loader";
import "./EditProject.css";

const safeDecodeURIComponent = (str) => {
  if (!str) return "";
  try {
    return decodeURIComponent(str);
  } catch (e) {
    return str;
  }
};

const EditProject = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Faculty feedback (passed via URL or state)
  const feedbackReason = searchParams.get("reason") || "";
  const feedbackSuggestions = searchParams.get("suggestions") || "";
  const requestId = searchParams.get("requestId") || "";

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notification, setNotification] = useState("");

  const [form, setForm] = useState({
    title: "",
    domain: "",
    techStack: "",
    department: "",
    projectType: "mini",
    semester: "1",
    suggestionSteps: "",
    problemStatement: "",
  });

  const [initialProblemStatement, setInitialProblemStatement] = useState("");
  const [autoMergedNotice, setAutoMergedNotice] = useState(false);

  useEffect(() => {
    const loadProject = async () => {
      try {
        const querySuggestions = feedbackSuggestions ? safeDecodeURIComponent(feedbackSuggestions) : "";

        // Concurrently fetch project and review (if needed)
        const [res, revRes] = await Promise.all([
          api.get(`/projects/${id}`),
          !querySuggestions ? api.get(`/projects/${id}/ai-review`).catch(() => null) : Promise.resolve(null)
        ]);

        const p = res.data.project || res.data;
        setProject(p);
        const initialPS = p.problemStatement || p.description || "";
        setInitialProblemStatement(initialPS);

        // 1. Gather suggestions from URL query, or fetch from latest AI review, or project record
        let decodedSuggestions = querySuggestions;

        if (!decodedSuggestions && revRes?.data?.review) {
          const rev = revRes.data.review;
          const recs = (rev.recommendations || []).concat(rev.suggestedChanges || []);
          if (recs.length > 0) {
            decodedSuggestions = recs.map((s, i) => `${i + 1}. ${s}`).join("\n");
          }
        }

        const effectiveSuggestions = decodedSuggestions || p.suggestionSteps || "";

        // 2. DIRECT COPY INTO DESCRIPTION / PROBLEM STATEMENT:
        // Automatically merge the suggestion next steps directly into the description/problem statement
        let mergedPS = initialPS;
        let didAutoMerge = false;

        if (effectiveSuggestions && effectiveSuggestions.trim()) {
          const trimmedSteps = effectiveSuggestions.trim();
          const header = "\n\n[Actionable Implementation Steps & Revision Guidance]:\n";

          if (!mergedPS.includes(trimmedSteps)) {
            if (mergedPS.includes("[Actionable Implementation Steps & Revision Guidance]:")) {
              const parts = mergedPS.split("[Actionable Implementation Steps & Revision Guidance]:");
              mergedPS = `${parts[0].trim()}${header}${trimmedSteps}`;
            } else {
              mergedPS = mergedPS ? `${mergedPS.trim()}${header}${trimmedSteps}` : trimmedSteps;
            }
            didAutoMerge = true;
          }
        }

        setForm({
          title: p.title || "",
          domain: p.domain || "",
          techStack: Array.isArray(p.techStack) ? p.techStack.join(", ") : (p.techStack || ""),
          department: p.department || "",
          projectType: p.projectType || "mini",
          semester: String(p.semester || "1"),
          suggestionSteps: effectiveSuggestions,
          problemStatement: mergedPS,
        });

        if (didAutoMerge) {
          setAutoMergedNotice(true);
          setNotification("✓ Suggestion next steps were automatically copied directly into your Description & Problem Statement!");
          setTimeout(() => setNotification(""), 6000);
        }
      } catch (err) {
        setError("Failed to load project data.");
      } finally {
        setLoading(false);
      }
    };
    if (id) loadProject();
  }, [id, feedbackSuggestions]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Directly integrates suggestion steps into the problem statement / description
  const handleApplySuggestionsToProblem = () => {
    if (!form.suggestionSteps || !form.suggestionSteps.trim()) {
      setError("Please enter suggestion steps before applying to the description & problem statement.");
      return;
    }

    const stepsText = form.suggestionSteps.trim();
    const currentPS = form.problemStatement || "";
    const sectionHeader = "\n\n[Actionable Implementation Steps & Revision Guidance]:\n";

    let updatedPS = "";
    if (currentPS.includes("[Actionable Implementation Steps & Revision Guidance]:")) {
      const parts = currentPS.split("[Actionable Implementation Steps & Revision Guidance]:");
      updatedPS = `${parts[0].trim()}${sectionHeader}${stepsText}`;
    } else {
      updatedPS = currentPS ? `${currentPS.trim()}${sectionHeader}${stepsText}` : stepsText;
    }

    setForm((prev) => ({ ...prev, problemStatement: updatedPS }));
    setNotification("Suggestions successfully incorporated into Description & Problem Statement!");
    setTimeout(() => setNotification(""), 4000);
  };

  // Copy faculty suggestions from feedback panel to suggestion steps field
  const handleCopyFacultySuggestions = () => {
    if (feedbackSuggestions) {
      const decoded = safeDecodeURIComponent(feedbackSuggestions);
      setForm((prev) => ({ ...prev, suggestionSteps: decoded }));
      setNotification("Faculty suggestions copied to implementation steps field!");
      setTimeout(() => setNotification(""), 3000);
    }
  };

  // Reset problem statement back to original loaded text
  const handleResetProblemStatement = () => {
    if (window.confirm("Reset problem statement back to original?")) {
      setForm((prev) => ({ ...prev, problemStatement: initialProblemStatement }));
      setNotification("Problem statement reverted to initial state.");
      setTimeout(() => setNotification(""), 3000);
    }
  };

  // AI Regeneration with Suggestion Steps & Description
  const handleRegenerate = async () => {
    setRegenerating(true);
    setError("");
    setMessage("");
    try {
      const res = await api.put(`/projects/${id}`, {
        title: form.title,
        domain: form.domain,
        techStack: form.techStack.split(",").map((t) => t.trim()).filter(Boolean),
        department: form.department,
        projectType: form.projectType,
        semester: parseInt(form.semester),
        problemStatement: form.problemStatement,
        description: form.problemStatement,
        suggestionSteps: form.suggestionSteps,
        regenerate: true, // Signal AI to synthesize content based on description
      });

      if (res.data.project) {
        const p = res.data.project;
        setProject(p);
        setForm((prev) => ({
          ...prev,
          title: p.title || prev.title,
          problemStatement: p.problemStatement || p.description || prev.problemStatement,
          domain: p.domain || prev.domain,
          techStack: Array.isArray(p.techStack) ? p.techStack.join(", ") : (p.techStack || prev.techStack),
        }));
      }

      setMessage("Project updated with AI based on your description and suggestion steps! Review the enhanced Problem Statement below, edit if desired, or submit directly for AI Review.");
    } catch (err) {
      setError(err.response?.data?.message || "Regeneration failed.");
    } finally {
      setRegenerating(false);
    }
  };

  // Save changes to database
  const handleSaveOnly = async () => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await api.put(`/projects/${id}`, {
        title: form.title,
        domain: form.domain,
        techStack: form.techStack.split(",").map((t) => t.trim()).filter(Boolean),
        department: form.department,
        projectType: form.projectType,
        semester: parseInt(form.semester),
        problemStatement: form.problemStatement,
        description: form.problemStatement,
        suggestionSteps: form.suggestionSteps,
      });

      if (res.data.project) {
        setProject(res.data.project);
      }

      setMessage("Project specifications and Problem Statement saved successfully.");
      setTimeout(() => navigate("/student/requests"), 1500);
    } catch (err) {
      setError(err.response?.data?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  // Direct Submission for AI Review
  const handleSubmitAiReview = async () => {
    if (!form.problemStatement || form.problemStatement.trim().length < 15) {
      setError("Problem Statement / Description must be at least 15 characters long before submitting for AI Review.");
      return;
    }

    setSubmittingReview(true);
    setError("");
    setMessage("");
    try {
      // 1. Save all updated parameters and problem statement / description
      await api.put(`/projects/${id}`, {
        title: form.title,
        domain: form.domain,
        techStack: form.techStack.split(",").map((t) => t.trim()).filter(Boolean),
        department: form.department,
        projectType: form.projectType,
        semester: parseInt(form.semester),
        problemStatement: form.problemStatement,
        description: form.problemStatement,
        suggestionSteps: form.suggestionSteps,
      });

      // 2. Submit to AcadX AI Project Review Agent
      setMessage("Project changes saved. Submitting to AcadX AI Project Review Agent...");
      await api.post(`/projects/${id}/submit-for-review`);

      setMessage("AI Review evaluation completed! Redirecting to AI Review Dossier...");
      setTimeout(() => {
        navigate(`/student/project/${id}?review=1`);
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.message || "AI review submission failed. Please check parameters and retry.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const wordCount = form.problemStatement ? form.problemStatement.trim().split(/\s+/).filter(Boolean).length : 0;

  if (loading) {
    return (
      <Loader
        type="regular"
        message="Loading project specifications..."
        fullPage
      />
    );
  }

  return (
    <div className="ep-root">
      {/* Overlay Loaders */}
      {regenerating && (
        <Loader
          type="ai"
          message="AI is regenerating proposal & architecture with your suggestion steps..."
          overlay
        />
      )}
      {submittingReview && (
        <Loader
          type="ai"
          message="AcadX AI Project Review Agent is evaluating your revised proposal..."
          overlay
        />
      )}

      <div className="ep-container">

        {/* HEADER */}
        <div className="ep-header">
          <button className="ep-back-btn" onClick={() => navigate(-1)}>
            <ArrowLeft size={18} /> Back
          </button>
          <div className="ep-header-content">
            <div className="ep-eyebrow">
              <RefreshCw size={14} /> Project Revision Studio
            </div>
            <h1 className="ep-title">Revise Your <span className="ep-title-accent">Project</span></h1>
            <p className="ep-subtitle">
              Update project parameters and incorporate suggestion steps to directly update your problem statement for AI Review submission.
            </p>
          </div>
        </div>

        <div className="ep-body">

          {/* FACULTY FEEDBACK PANEL */}
          {(feedbackReason || feedbackSuggestions) && (
            <div className="ep-feedback-panel">
              <div className="ep-feedback-header">
                <AlertTriangle size={20} className="ep-feedback-icon" />
                <div>
                  <h3 className="ep-feedback-title">Faculty Feedback</h3>
                  <p className="ep-feedback-sub">Review this guidance carefully before making changes</p>
                </div>
              </div>

              {feedbackReason && (
                <div className="ep-feedback-section reason">
                  <div className="ep-feedback-label">
                    <AlertTriangle size={13} /> Reason for Rejection / Revision
                  </div>
                  <p className="ep-feedback-text">{safeDecodeURIComponent(feedbackReason)}</p>
                </div>
              )}

              {feedbackSuggestions && (
                <div className="ep-feedback-section suggestions">
                  <div className="ep-feedback-label suggestions-label">
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <Lightbulb size={13} /> Suggestions for Improvement
                    </div>
                    <button
                      type="button"
                      className="ep-copy-feedback-btn"
                      onClick={handleCopyFacultySuggestions}
                      title="Copy suggestions to the implementation steps field below"
                    >
                      <Copy size={12} /> Use in Suggestion Steps
                    </button>
                  </div>
                  <p className="ep-feedback-text">{safeDecodeURIComponent(feedbackSuggestions)}</p>
                </div>
              )}
            </div>
          )}

          {/* CURRENT PROJECT SUMMARY */}
          {project && (
            <div className="ep-current-preview">
              <h4 className="ep-section-heading">
                <BookOpen size={16} color="#6366f1" /> Current Project Snapshot
              </h4>
              <div className="ep-preview-grid">
                <div className="ep-preview-item">
                  <span className="ep-preview-label">Title</span>
                  <span className="ep-preview-value">{project.title || "—"}</span>
                </div>
                <div className="ep-preview-item">
                  <span className="ep-preview-label">Domain</span>
                  <span className="ep-preview-value">{project.domain || "—"}</span>
                </div>
                <div className="ep-preview-item">
                  <span className="ep-preview-label">Current Status</span>
                  <span className="ep-preview-value" style={{ textTransform: "capitalize" }}>
                    {project.status?.replace(/_/g, " ") || "Draft"}
                  </span>
                </div>
                <div className="ep-preview-item">
                  <span className="ep-preview-label">Tech Stack</span>
                  <span className="ep-preview-value">
                    {Array.isArray(project.techStack) ? project.techStack.join(", ") : (project.techStack || "—")}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ALERTS & NOTIFICATIONS */}
          {message && (
            <div className="ep-alert success">
              <CheckCircle size={16} /> {message}
            </div>
          )}
          {notification && (
            <div className="ep-alert info">
              <Check size={16} /> {notification}
            </div>
          )}
          {error && (
            <div className="ep-alert error">
              <AlertTriangle size={16} /> {error}
            </div>
          )}

          {/* MAIN MODIFICATION FORM */}
          <div className="ep-form-card">
            <h4 className="ep-section-heading">
              <Zap size={18} color="#f59e0b" /> Update Project Parameters
            </h4>
            <p className="ep-form-note">
              Modify the project attributes below. You can incorporate suggestion steps directly into the problem statement, regenerate with AI, or directly submit for AI review.
            </p>

            {/* PROJECT TITLE */}
            <div className="ep-form-group full-width-group" style={{ marginBottom: "20px" }}>
              <label className="ep-label">
                <FileText size={14} /> Project Title
              </label>
              <input
                name="title"
                className="ep-input"
                placeholder="Enter comprehensive enterprise-grade project title"
                value={form.title}
                onChange={handleChange}
              />
            </div>

            <div className="ep-form-grid">
              <div className="ep-form-group">
                <label className="ep-label">
                  <Globe size={14} /> Industry Domain
                </label>
                <input
                  name="domain"
                  className="ep-input"
                  placeholder="e.g., AI/ML, Web Systems, DevOps, IoT"
                  value={form.domain}
                  onChange={handleChange}
                />
              </div>

              <div className="ep-form-group">
                <label className="ep-label">
                  <Cpu size={14} /> Core Tech Stack
                </label>
                <input
                  name="techStack"
                  className="ep-input"
                  placeholder="e.g., React, Node.js, AWS, Docker, MongoDB"
                  value={form.techStack}
                  onChange={handleChange}
                />
              </div>

              <div className="ep-form-group">
                <label className="ep-label">
                  <Zap size={14} /> Department
                </label>
                <input
                  name="department"
                  className="ep-input"
                  placeholder="e.g., Computer Science & Engineering"
                  value={form.department}
                  onChange={handleChange}
                />
              </div>

              <div className="ep-form-group">
                <label className="ep-label">Semester</label>
                <select name="semester" className="ep-input" value={form.semester} onChange={handleChange}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>

              <div className="ep-form-group">
                <label className="ep-label">Project Type</label>
                <select name="projectType" className="ep-input" value={form.projectType} onChange={handleChange}>
                  <option value="mini">Mini Project</option>
                  <option value="major">Major Project</option>
                  <option value="research">Research Paper</option>
                  <option value="internship">Internship Project</option>
                </select>
              </div>
            </div>

            {/* ── SECTION: SUGGESTION STEPS & DESCRIPTION ── */}
            <div className="ep-sub-card suggestion-card">
              <div className="ep-sub-card-header">
                <div>
                  <div className="ep-sub-card-title">
                    <ListPlus size={16} color="#6366f1" /> Suggested Next Steps &amp; Actionable Guidance
                  </div>
                  <p className="ep-sub-card-desc">
                    These recommendations are <strong>automatically copied directly into the Description &amp; Problem Statement below</strong> upon opening this revision studio. You can adjust the steps and click <strong>"Apply Steps to Description &amp; Problem Statement"</strong> anytime.
                  </p>
                </div>
              </div>

              <textarea
                name="suggestionSteps"
                className="ep-textarea"
                rows={4}
                placeholder="Enter suggestion steps (e.g.: 1. Add Kubernetes Helm charts for automated cluster deployment. 2. Implement Prometheus & Grafana zero-trust observability. 3. Address latency bottlenecks in MERN data synchronization...)"
                value={form.suggestionSteps}
                onChange={handleChange}
              />

              <div className="ep-sub-card-actions">
                <button
                  type="button"
                  className="ep-btn-integrate"
                  onClick={handleApplySuggestionsToProblem}
                >
                  <ArrowDownCircle size={15} /> Apply Steps to Description &amp; Problem Statement
                </button>
                {feedbackSuggestions && !form.suggestionSteps && (
                  <button
                    type="button"
                    className="ep-btn-subtle"
                    onClick={handleCopyFacultySuggestions}
                  >
                    <Copy size={14} /> Pre-fill from Faculty Feedback
                  </button>
                )}
              </div>
            </div>

            {/* ── SECTION: EDITABLE PROBLEM STATEMENT (LIVE SYNC) ── */}
            <div className="ep-sub-card problem-card">
              <div className="ep-sub-card-header">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div className="ep-sub-card-title">
                      <FileText size={16} color="#059669" /> Project Description &amp; Problem Statement (Directly Synced for AI Review)
                    </div>
                    {autoMergedNotice && (
                      <span style={{ background: "rgba(16, 185, 129, 0.15)", color: "#059669", padding: "3px 10px", borderRadius: "12px", fontSize: "11px", fontWeight: "700" }}>
                        ✓ Suggestions Copied Directly
                      </span>
                    )}
                  </div>
                  <p className="ep-sub-card-desc">
                    This text serves as your primary project description and problem statement evaluated by the <strong>AcadX AI Project Review Agent</strong>. Suggestion next steps have been integrated directly so your updated proposal achieves high suitability scores.
                  </p>
                </div>
                <div className="ep-word-counter">
                  <span className={wordCount < 50 ? "count-low" : "count-good"}>
                    {wordCount} words
                  </span>
                </div>
              </div>

              <textarea
                name="problemStatement"
                className="ep-textarea problem-textarea"
                rows={8}
                placeholder="Exhaustive technical analysis of the problem statement, architectural bottlenecks, and proposed implementation steps..."
                value={form.problemStatement}
                onChange={handleChange}
              />

              <div className="ep-ps-footer">
                <span className="ep-ps-hint">
                  {wordCount < 50
                    ? "⚠️ Detailed problem statements (50+ words) with clear steps receive higher suitability scores."
                    : "✓ High technical depth detected. Ready for AI Review evaluation."}
                </span>
                {initialProblemStatement && (
                  <button
                    type="button"
                    className="ep-btn-subtle"
                    onClick={handleResetProblemStatement}
                    title="Revert problem statement back to original baseline"
                  >
                    <RotateCcw size={13} /> Reset
                  </button>
                )}
              </div>
            </div>

            {/* ACTION BAR */}
            <div className="ep-actions-stack">
              <div className="ep-actions-primary">
                {/* 1. SUBMIT FOR AI REVIEW */}
                <button
                  type="button"
                  className="ep-btn-ai-review"
                  onClick={handleSubmitAiReview}
                  disabled={submittingReview || regenerating || saving}
                >
                  {submittingReview ? (
                    <><RefreshCw size={18} className="ep-spin-icon" /> Submitting for AI Review...</>
                  ) : (
                    <><Sparkles size={18} /> Save &amp; Submit for AI Review</>
                  )}
                </button>

                {/* 2. REGENERATE WITH AI */}
                <button
                  type="button"
                  className="ep-btn-regenerate"
                  onClick={handleRegenerate}
                  disabled={regenerating || submittingReview || saving}
                  title="Re-run AI generator incorporating your updated parameters and suggestion steps"
                >
                  {regenerating ? (
                    <><RefreshCw size={18} className="ep-spin-icon" /> Regenerating...</>
                  ) : (
                    <><Zap size={18} /> Regenerate with AI</>
                  )}
                </button>

                {/* 3. SAVE ONLY */}
                <button
                  type="button"
                  className="ep-btn-save"
                  onClick={handleSaveOnly}
                  disabled={saving || regenerating || submittingReview}
                >
                  {saving ? "Saving..." : <><Save size={18} /> Save Draft</>}
                </button>
              </div>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
};

export default EditProject;

