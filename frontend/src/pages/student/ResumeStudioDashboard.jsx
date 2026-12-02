import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Sparkles,
  Plus,
  Copy,
  Trash2,
  Upload,
  BrainCircuit,
  ShieldCheck,
  Target,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  X,
  FileCheck,
  ChevronRight,
  TrendingUp,
  Download,
} from "lucide-react";
import Loader from "../../components/common/Loader";
import {
  getMyResumes,
  createResume,
  duplicateResume,
  deleteResume,
  analyzeExistingResume,
  importExistingResume,
  downloadResumePDF,
} from "../../api/resumeStudio";
import "./ResumeStudioDashboard.css";

const ResumeStudioDashboard = () => {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiLoadingMsg, setAiLoadingMsg] = useState("");
  const [error, setError] = useState("");

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: "",
    targetRole: "",
    jobDescription: "",
    source: "acadx", // 'acadx' | 'blank'
    template: "modern-professional",
  });

  // Duplicate Modal State
  const [duplicateTarget, setDuplicateTarget] = useState(null);
  const [newTargetRole, setNewTargetRole] = useState("");

  // Analyze Existing Resume Modal State
  const [showAnalyzeModal, setShowAnalyzeModal] = useState(false);
  const [analyzeTab, setAnalyzeTab] = useState("upload"); // 'upload' | 'paste'
  const [selectedFile, setSelectedFile] = useState(null);
  const [pastedText, setPastedText] = useState("");
  const [analyzeTargetRole, setAnalyzeTargetRole] = useState("");
  const [analyzeJobDesc, setAnalyzeJobDesc] = useState("");
  const [analysisResult, setAnalysisResult] = useState(null);

  const loadResumes = async () => {
    try {
      setLoading(true);
      setError("");
      const list = await getMyResumes();
      setResumes(list);
    } catch (err) {
      console.error("Failed to load resumes:", err);
      setError("Unable to synchronize with your Resume Vault. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResumes();
  }, []);

  // Keyboard accessibility: Escape closes modals
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowCreateModal(false);
        setDuplicateTarget(null);
        if (!aiLoading) {
          setShowAnalyzeModal(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [aiLoading]);

  // Create Resume Submission
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.targetRole.trim()) {
      alert("Please specify a target role (e.g. Java Full Stack Developer).");
      return;
    }

    try {
      setActionLoading(true);
      const newResume = await createResume({
        title: createForm.title.trim() || `${createForm.targetRole} Resume`,
        targetRole: createForm.targetRole.trim(),
        jobDescription: createForm.jobDescription.trim(),
        template: createForm.template,
        source: createForm.source,
      });
      setShowCreateModal(false);
      navigate(`/student/resume-studio/builder/${newResume._id}`);
    } catch (err) {
      console.error("Create resume error:", err);
      alert(err.response?.data?.message || "Failed to initialize resume.");
    } finally {
      setActionLoading(false);
    }
  };

  // Duplicate Resume Submission
  const handleDuplicate = async () => {
    if (!duplicateTarget) return;
    try {
      setActionLoading(true);
      const dup = await duplicateResume(duplicateTarget._id, newTargetRole.trim());
      setDuplicateTarget(null);
      setNewTargetRole("");
      await loadResumes();
      navigate(`/student/resume-studio/builder/${dup._id}`);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to duplicate resume.");
    } finally {
      setActionLoading(false);
    }
  };

  // Delete Resume
  const handleDelete = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) return;
    try {
      setActionLoading(true);
      await deleteResume(id);
      setResumes((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete resume.");
    } finally {
      setActionLoading(false);
    }
  };

  // Analyze Existing Resume Action
  const handleRunExistingAnalysis = async () => {
    if (analyzeTab === "upload" && !selectedFile) {
      alert("Please choose a PDF or TXT file to upload.");
      return;
    }
    if (analyzeTab === "paste" && pastedText.trim().length < 20) {
      alert("Please paste your resume content (at least 20 characters).");
      return;
    }

    try {
      setAiLoading(true);
      setAiLoadingMsg("Parsing resume sections, detecting structure, and compiling ATS diagnostics...");

      let resData;
      if (analyzeTab === "upload") {
        const formData = new FormData();
        formData.append("resumeFile", selectedFile);
        if (analyzeTargetRole.trim()) formData.append("targetRole", analyzeTargetRole.trim());
        if (analyzeJobDesc.trim()) formData.append("jobDescription", analyzeJobDesc.trim());
        resData = await analyzeExistingResume(formData);
      } else {
        resData = await analyzeExistingResume({
          rawText: pastedText,
          targetRole: analyzeTargetRole.trim(),
          jobDescription: analyzeJobDesc.trim(),
        });
      }

      setAnalysisResult(resData);
    } catch (err) {
      console.error("Existing resume analysis failed:", err);
      alert(err.response?.data?.message || "Failed to analyze resume. Please verify the document format.");
    } finally {
      setAiLoading(false);
    }
  };

  // Import Analyzed Resume into Studio
  const handleImportAnalyzedResume = async () => {
    if (!analysisResult?.extractedData) return;
    try {
      setActionLoading(true);
      const imported = await importExistingResume({
        extractedData: analysisResult.extractedData,
        targetRole: analyzeTargetRole.trim() || analysisResult.extractedData.targetRole || "Software Developer",
        title: `${analysisResult.extractedData.personalInfo?.fullName || "My"} Imported Resume`,
        template: "modern-professional",
      });
      setShowAnalyzeModal(false);
      setAnalysisResult(null);
      navigate(`/student/resume-studio/builder/${imported._id}`);
    } catch (err) {
      console.error("Import failed:", err);
      alert(err.response?.data?.message || "Failed to import resume into studio.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDirectDownload = async (resItem) => {
    try {
      setAiLoading(true);
      setAiLoadingMsg("Compiling authentic, vector-crisp ATS A4 PDF document...");
      const cleanName = (resItem.title || "Resume").replace(/\s+/g, "_");
      const cleanRole = (resItem.targetRole || "Role").replace(/\s+/g, "_");
      await downloadResumePDF(resItem._id, null, `${cleanName}_${cleanRole}_ATS_Resume.pdf`);
    } catch (err) {
      console.error("Direct download failed:", err);
      navigate(`/student/resume-studio/builder/${resItem._id}`);
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <Loader
        type="regular"
        message="Synchronizing your verified AcadX Resume Studio workspace..."
        fullPage
      />
    );
  }

  const latestResume = resumes.length > 0 ? resumes[0] : null;
  const olderResumes = resumes.length > 1 ? resumes.slice(1) : [];

  return (
    <div className="rsd-root fade-in">
      {/* AI PROCESSING OVERLAY */}
      {aiLoading && (
        <Loader
          type="ai"
          message={aiLoadingMsg}
          overlay
        />
      )}

      {/* ── 1. RESUME STUDIO HERO ── */}
      <section className="rsd-hero">
        <div className="rsd-hero-content">
          <div className="rsd-badge">
            <Sparkles size={14} className="rsd-sparkle-icon" />
            <span>ACADX RESUME STUDIO ✦</span>
          </div>

          <h1 className="rsd-hero-title">Resume Studio</h1>
          <h2 className="rsd-hero-subtitle">Build, analyze, improve and tailor ATS-friendly resumes with AI guidance.</h2>

          <p className="rsd-hero-sub">
            Create ATS-friendly resumes using verified AcadX profile credentials and capstones. Analyze real job descriptions, diagnose formatting and keyword compatibility, and improve your resume with guided AI coaching.
          </p>

          <div className="rsd-hero-actions">
            <button
              className="rsd-btn rsd-btn-primary"
              onClick={() => {
                setCreateForm({
                  title: "",
                  targetRole: "",
                  jobDescription: "",
                  source: "acadx",
                  template: "modern-professional",
                });
                setShowCreateModal(true);
              }}
            >
              <Plus size={18} /> Create Resume
            </button>

            <button
              className="rsd-btn rsd-btn-secondary"
              onClick={() => {
                setSelectedFile(null);
                setPastedText("");
                setAnalysisResult(null);
                setShowAnalyzeModal(true);
              }}
            >
              <Upload size={18} /> Analyze Existing Resume
            </button>

            <button
              className="rsd-btn rsd-btn-secondary"
              onClick={() => {
                if (latestResume) {
                  navigate(`/student/resume-studio/builder/${latestResume._id}?tab=coach`);
                } else {
                  setShowCreateModal(true);
                }
              }}
            >
              <BrainCircuit size={18} /> AI Resume Coach
            </button>
          </div>
        </div>

        {/* Hero Context Widget */}
        <div className="rsd-hero-visual">
          <div className="rsd-hero-card">
            <div className="rsd-card-header">
              <span className="rsd-live-dot" />
              <span className="rsd-card-title">Career Intelligence</span>
            </div>

            <div className="rsd-stats-grid">
              <div className="rsd-stat-box">
                <span className="rsd-stat-val">{resumes.length}</span>
                <span className="rsd-stat-lbl">Active Resumes</span>
              </div>
              <div className="rsd-stat-box">
                <span className="rsd-stat-val">100%</span>
                <span className="rsd-stat-lbl">Single-Column ATS</span>
              </div>
            </div>

            <div className="rsd-check-list">
              <div className="rsd-check-item">
                <CheckCircle2 size={14} color="#059669" /> Verified AcadX academic credentials
              </div>
              <div className="rsd-check-item">
                <CheckCircle2 size={14} color="#059669" /> Real ATS Diagnostic Matrix
              </div>
              <div className="rsd-check-item">
                <CheckCircle2 size={14} color="#059669" /> AI Coach with Truth Protection
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && <div className="rsd-alert-banner">{error}</div>}

      {/* ── 2. PROMINENT LATEST RESUME SECTION ── */}
      {latestResume && (
        <section className="rsd-latest-section">
          <span className="rsd-section-label">
            <Sparkles size={14} /> Latest Resume
          </span>
          <div className="rsd-latest-card">
            <div className="rsd-latest-left">
              <div className="rsd-latest-icon-wrap">
                <FileText size={28} />
              </div>
              <div className="rsd-latest-meta">
                <div className="rsd-latest-title-row">
                  <h3 className="rsd-latest-title">{latestResume.title}</h3>
                  <span className="rsd-role-pill">
                    <Target size={12} /> {latestResume.targetRole || "General"}
                  </span>
                </div>
                <div className="rsd-latest-subline">
                  <span>Template: <strong>{latestResume.template?.replace("-", " ") || "Modern Professional"}</strong></span>
                  <span className="rsd-dot">•</span>
                  <span>Updated: {new Date(latestResume.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
                  <span className="rsd-dot">•</span>
                  <div>
                    {typeof latestResume.atsScore === "number" && latestResume.atsScore > 0 ? (
                      <span className={`rsd-score-badge ${latestResume.atsScore >= 80 ? "high" : "med"}`}>
                        <TrendingUp size={13} /> {latestResume.atsScore}% ATS Diagnostic
                      </span>
                    ) : (
                      <span className="rsd-score-badge not-analyzed">
                        <Clock size={13} /> Not analyzed yet
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="rsd-latest-actions">
              <button
                className="rsd-btn rsd-btn-primary"
                onClick={() => navigate(`/student/resume-studio/builder/${latestResume._id}`)}
              >
                Open Resume
              </button>
              <button
                className="rsd-btn rsd-btn-secondary"
                onClick={() => navigate(`/student/resume-studio/builder/${latestResume._id}?tab=ats`)}
              >
                Analyze
              </button>
              <button
                className="rsd-btn rsd-btn-secondary"
                onClick={() => handleDirectDownload(latestResume)}
                title="Download authentic ATS A4 PDF directly"
              >
                <Download size={15} /> Download PDF
              </button>
              <button
                className="rsd-btn rsd-btn-secondary"
                onClick={() => {
                  setDuplicateTarget(latestResume);
                  setNewTargetRole(`${latestResume.targetRole || "Role"} (Tailored)`);
                }}
              >
                <Copy size={15} /> Duplicate
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ── 3. RESUME HISTORY / OTHER VERSIONS ── */}
      <section className="rsd-section">
        <div className="rsd-section-header">
          <div>
            <h2 className="rsd-section-title">
              {olderResumes.length > 0 ? "Resume History & Tailored Versions" : "My Resumes"}
            </h2>
            <p className="rsd-section-sub">
              Manage role-tailored resumes. Each version is isolated for specific target roles and job descriptions.
            </p>
          </div>

          <div className="rsd-header-controls">
            <button
              className="rsd-btn rsd-btn-sm rsd-btn-primary"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus size={16} /> New Resume
            </button>
          </div>
        </div>

        {resumes.length === 0 ? (
          <div className="rsd-empty-vault">
            <div className="rsd-empty-icon-wrap">
              <FileText size={44} className="rsd-empty-icon" />
            </div>
            <h3>Your Resume Studio is ready</h3>
            <p>
              Create your first targeted resume from verified AcadX projects and skills, or analyze an existing resume document.
            </p>
            <div className="rsd-empty-actions">
              <button
                className="rsd-btn rsd-btn-primary"
                onClick={() => setShowCreateModal(true)}
              >
                <Plus size={16} /> Create Resume
              </button>
              <button
                className="rsd-btn rsd-btn-secondary"
                onClick={() => setShowAnalyzeModal(true)}
              >
                <Upload size={16} /> Analyze Existing Resume
              </button>
            </div>
          </div>
        ) : (
          <div className="rsd-resumes-list">
            {(olderResumes.length > 0 ? olderResumes : resumes).map((resume) => {
              const hasScore = typeof resume.atsScore === "number" && resume.atsScore > 0;
              const score = hasScore ? resume.atsScore : null;
              const isHigh = score !== null && score >= 80;

              return (
                <div key={resume._id} className="rsd-resume-row">
                  <div className="rsd-row-icon">
                    <FileText size={22} />
                  </div>

                  <div className="rsd-row-info">
                    <div className="rsd-row-title-line">
                      <h3 className="rsd-row-title">{resume.title}</h3>
                      <span className="rsd-target-pill">
                        <Target size={12} /> {resume.targetRole || "General"}
                      </span>
                    </div>

                    <div className="rsd-row-meta">
                      <span>Template: {resume.template?.replace("-", " ") || "Modern Professional"}</span>
                      <span className="rsd-dot">•</span>
                      <span>
                        <Clock size={12} style={{ display: "inline", verticalAlign: "middle" }} /> Updated{" "}
                        {new Date(resume.updatedAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="rsd-row-score">
                    {hasScore ? (
                      <div className={`rsd-score-badge ${isHigh ? "high" : "med"}`}>
                        <TrendingUp size={13} /> {score}% ATS Diagnostic
                      </div>
                    ) : (
                      <div className="rsd-score-badge not-analyzed">
                        <Clock size={13} /> Not analyzed yet
                      </div>
                    )}
                  </div>

                  <div className="rsd-row-actions">
                    <button
                      className="rsd-btn-action primary"
                      onClick={() => navigate(`/student/resume-studio/builder/${resume._id}`)}
                    >
                      Open
                    </button>
                    <button
                      className="rsd-btn-action secondary"
                      onClick={() => navigate(`/student/resume-studio/builder/${resume._id}?tab=ats`)}
                      title="Inspect ATS Diagnostics"
                    >
                      Analyze
                    </button>
                    <button
                      className="rsd-btn-action secondary"
                      title="Download authentic ATS A4 PDF"
                      onClick={() => handleDirectDownload(resume)}
                    >
                      <Download size={15} />
                    </button>
                    <button
                      className="rsd-btn-action secondary"
                      title="Duplicate & Tailor for new role"
                      onClick={() => {
                        setDuplicateTarget(resume);
                        setNewTargetRole(`${resume.targetRole || "Role"} (Tailored)`);
                      }}
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      className="rsd-btn-action danger"
                      title="Delete Resume"
                      onClick={() => handleDelete(resume._id, resume.title)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── 4. RESUME INTELLIGENCE SECTION ── */}
      <section className="rsd-section">
        <div className="rsd-section-header">
          <div>
            <h2 className="rsd-section-title">Resume Intelligence</h2>
            <p className="rsd-section-sub">
              Integrated AI diagnostic toolchain built for transparent, machine-readable resume engineering.
            </p>
          </div>
        </div>

        <div className="rsd-intelligence-grid">
          <div
            className="rsd-intel-card"
            onClick={() => {
              if (latestResume) {
                navigate(`/student/resume-studio/builder/${latestResume._id}?tab=ats`);
              } else {
                setShowCreateModal(true);
              }
            }}
          >
            <div className="rsd-intel-icon-wrap ats">
              <ShieldCheck size={26} />
            </div>
            <h3>ATS Analyzer</h3>
            <p>
              Inspect structure, machine readability, single-column reading flow, and contact signal completeness with transparent diagnostic breakdown.
            </p>
            <span className="rsd-intel-link">
              Launch Diagnostic <ChevronRight size={15} />
            </span>
          </div>

          <div
            className="rsd-intel-card"
            onClick={() => {
              if (latestResume) {
                navigate(`/student/resume-studio/builder/${latestResume._id}?tab=coach`);
              } else {
                setShowCreateModal(true);
              }
            }}
          >
            <div className="rsd-intel-icon-wrap coach">
              <BrainCircuit size={26} />
            </div>
            <h3>AI Resume Coach</h3>
            <p>
              Receive section-by-section improvements with strict truth protection. Review, edit, apply, or reject every suggested change with user approval.
            </p>
            <span className="rsd-intel-link">
              Open Coach <ChevronRight size={15} />
            </span>
          </div>

          <div
            className="rsd-intel-card"
            onClick={() => {
              if (latestResume) {
                navigate(`/student/resume-studio/builder/${latestResume._id}?tab=job`);
              } else {
                setShowCreateModal(true);
              }
            }}
          >
            <div className="rsd-intel-icon-wrap job">
              <Target size={26} />
            </div>
            <h3>Job Match Engine</h3>
            <p>
              Paste target job requisitions to extract keywords, compare competencies, and identify not-yet-demonstrated requirements without keyword stuffing.
            </p>
            <span className="rsd-intel-link">
              Match Requisition <ChevronRight size={15} />
            </span>
          </div>
        </div>
      </section>

      {/* ── CREATE RESUME MODAL ── */}
      {showCreateModal && (
        <div className="rsd-modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div
            className="rsd-modal-window"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-create-title"
          >
            <div className="rsd-modal-header">
              <div className="rsd-modal-title-wrap">
                <Sparkles size={18} className="rsd-modal-sparkle" />
                <h3 id="modal-create-title">Create New Resume</h3>
              </div>
              <button
                className="rsd-modal-close"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="rsd-modal-form">
              <div className="rsd-form-group">
                <label>Resume Name</label>
                <input
                  type="text"
                  placeholder="e.g. Full Stack Developer - Fall 2026"
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                />
              </div>

              <div className="rsd-form-group">
                <label>
                  Target Role <span className="rsd-req" style={{ color: "var(--danger)" }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Java Full Stack Developer, ML Engineer"
                  value={createForm.targetRole}
                  onChange={(e) => setCreateForm({ ...createForm, targetRole: e.target.value })}
                  required
                />
              </div>

              <div className="rsd-form-group">
                <label>Selected Template</label>
                <select
                  value={createForm.template}
                  onChange={(e) => setCreateForm({ ...createForm, template: e.target.value })}
                >
                  <option value="modern-professional">Modern Professional (Recommended)</option>
                  <option value="executive-ats">Executive ATS (Minimalist Single-Column)</option>
                  <option value="graduate-ats">Graduate ATS (Education & Capstones First)</option>
                  <option value="software-engineer">Software Engineer (Technical Stack Dense)</option>
                </select>
              </div>

              <div className="rsd-form-group">
                <label>Job Description (Optional)</label>
                <textarea
                  rows={3}
                  placeholder="Paste target job requisition to enable AI keyword alignment..."
                  value={createForm.jobDescription}
                  onChange={(e) => setCreateForm({ ...createForm, jobDescription: e.target.value })}
                />
              </div>

              <div className="rsd-form-group">
                <label>Resume Source</label>
                <div className="rsd-source-options">
                  <label className={`rsd-source-pill ${createForm.source === "acadx" ? "active" : ""}`}>
                    <input
                      type="radio"
                      name="resumeSource"
                      value="acadx"
                      checked={createForm.source === "acadx"}
                      onChange={() => setCreateForm({ ...createForm, source: "acadx" })}
                    />
                    <span>Import AcadX Verified Profile</span>
                  </label>
                  <label className={`rsd-source-pill ${createForm.source === "blank" ? "active" : ""}`}>
                    <input
                      type="radio"
                      name="resumeSource"
                      value="blank"
                      checked={createForm.source === "blank"}
                      onChange={() => setCreateForm({ ...createForm, source: "blank" })}
                    />
                    <span>Start Blank</span>
                  </label>
                </div>
              </div>

              <div className="rsd-modal-footer">
                <button
                  type="button"
                  className="rsd-btn rsd-btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rsd-btn rsd-btn-primary"
                  disabled={actionLoading}
                >
                  {actionLoading ? "Initializing..." : "Create & Open Studio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DUPLICATE MODAL ── */}
      {duplicateTarget && (
        <div className="rsd-modal-backdrop" onClick={() => setDuplicateTarget(null)}>
          <div className="rsd-modal-window sm" onClick={(e) => e.stopPropagation()}>
            <div className="rsd-modal-header">
              <h3>Duplicate & Tailor Resume</h3>
              <button className="rsd-modal-close" onClick={() => setDuplicateTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="rsd-modal-form">
              <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", margin: 0 }}>
                Creates an independent tailored copy of "<strong>{duplicateTarget.title}</strong>".
              </p>
              <div className="rsd-form-group">
                <label>Target Role for Tailored Version</label>
                <input
                  type="text"
                  value={newTargetRole}
                  onChange={(e) => setNewTargetRole(e.target.value)}
                  placeholder="e.g. Backend Engineer (Distributed Systems)"
                />
              </div>
              <div className="rsd-modal-footer">
                <button
                  type="button"
                  className="rsd-btn rsd-btn-secondary"
                  onClick={() => setDuplicateTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="rsd-btn rsd-btn-primary"
                  onClick={handleDuplicate}
                  disabled={actionLoading}
                >
                  {actionLoading ? "Duplicating..." : "Duplicate & Open"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 5. ANALYZE EXISTING RESUME MODAL ── */}
      {showAnalyzeModal && (
        <div className="rsd-modal-backdrop" onClick={() => !aiLoading && setShowAnalyzeModal(false)}>
          <div className="rsd-modal-window lg" onClick={(e) => e.stopPropagation()}>
            <div className="rsd-modal-header">
              <div className="rsd-modal-title-wrap">
                <Upload size={18} className="rsd-modal-sparkle" />
                <h3>Analyze Existing Resume</h3>
              </div>
              <button
                className="rsd-modal-close"
                onClick={() => !aiLoading && setShowAnalyzeModal(false)}
                disabled={aiLoading}
              >
                <X size={18} />
              </button>
            </div>

            {!analysisResult ? (
              <div className="rsd-modal-form">
                <div className="rsd-tab-switch">
                  <button
                    type="button"
                    className={`rsd-tab-btn ${analyzeTab === "upload" ? "active" : ""}`}
                    onClick={() => setAnalyzeTab("upload")}
                  >
                    Upload Document (PDF / TXT)
                  </button>
                  <button
                    type="button"
                    className={`rsd-tab-btn ${analyzeTab === "paste" ? "active" : ""}`}
                    onClick={() => setAnalyzeTab("paste")}
                  >
                    Paste Resume Text
                  </button>
                </div>

                {analyzeTab === "upload" ? (
                  <div className="rsd-file-dropzone">
                    <input
                      type="file"
                      id="resumeFileInput"
                      accept=".pdf,.txt,.doc,.docx"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      style={{ display: "none" }}
                    />
                    <label htmlFor="resumeFileInput" className="rsd-dropzone-label">
                      <FileCheck size={40} className="rsd-dropzone-icon" />
                      {selectedFile ? (
                        <div>
                          <p className="rsd-dropzone-main" style={{ color: "var(--accent-indigo)" }}>
                            Selected: <strong>{selectedFile.name}</strong>
                          </p>
                          <span className="rsd-dropzone-sub">Click to choose another file</span>
                        </div>
                      ) : (
                        <div>
                          <p className="rsd-dropzone-main">Choose a PDF or TXT resume</p>
                          <span className="rsd-dropzone-sub">Upload file up to 5MB</span>
                        </div>
                      )}
                    </label>
                  </div>
                ) : (
                  <div className="rsd-form-group">
                    <label>Resume Content</label>
                    <textarea
                      rows={8}
                      placeholder="Paste your resume text here (Contact, Education, Skills, Projects, Experience)..."
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                    />
                  </div>
                )}

                <div className="rsd-form-group">
                  <label>Target Role (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Cloud Engineer, Frontend Developer"
                    value={analyzeTargetRole}
                    onChange={(e) => setAnalyzeTargetRole(e.target.value)}
                  />
                </div>

                <div className="rsd-modal-footer">
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-secondary"
                    onClick={() => setShowAnalyzeModal(false)}
                    disabled={aiLoading}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-primary"
                    onClick={handleRunExistingAnalysis}
                    disabled={aiLoading || (analyzeTab === "upload" && !selectedFile) || (analyzeTab === "paste" && !pastedText.trim())}
                  >
                    <BrainCircuit size={16} /> Analyze with AI Core
                  </button>
                </div>
              </div>
            ) : (
              /* Analysis Result & Confirmation View */
              <div className="rsd-modal-form">
                <div className="rsd-analysis-header-card">
                  <div className="rsd-detected-badge">
                    <CheckCircle2 size={18} color="#059669" />
                    <span>RESUME DETECTED &amp; ANALYZED ✓</span>
                  </div>

                  <div className="rsd-analysis-score-pill">
                    <span className="rsd-score-num">{analysisResult.atsScore || 80}%</span>
                    <span className="rsd-score-sub">ATS Diagnostic</span>
                  </div>
                </div>

                <div className="rsd-sections-detected-grid">
                  <h4 className="rsd-result-heading">Detected Resume Sections:</h4>
                  <div className="rsd-sections-list">
                    {Object.entries(analysisResult.sectionsFound || {}).map(([sec, found]) => (
                      <div key={sec} className={`rsd-section-status-pill ${found ? "found" : "missing"}`}>
                        {found ? <CheckCircle2 size={14} color="#059669" /> : <AlertCircle size={14} color="#D97706" />}
                        <span style={{ textTransform: "capitalize" }}>{sec}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {analysisResult.improvementSuggestions?.length > 0 && (
                  <div style={{ marginBottom: "1.25rem" }}>
                    <h4 className="rsd-result-heading">High-Priority Diagnostic Feedback</h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                      {analysisResult.improvementSuggestions.slice(0, 3).map((sugg, i) => (
                        <div key={i} style={{ background: "var(--bg-soft)", border: "1px solid var(--border)", borderRadius: "10px", padding: "0.85rem 1rem" }}>
                          <strong style={{ fontSize: "0.86rem", color: "var(--text-primary)" }}>{sugg.title}</strong>
                          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0.25rem 0 0" }}>{sugg.advice}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rsd-truth-notice">
                  <AlertCircle size={16} color="#4338CA" />
                  <span>
                    Imported claims are preserved as <strong>Imported Resume Data</strong> (external claims are never fabricated as Verified AcadX Capstones).
                  </span>
                </div>

                <div className="rsd-modal-footer">
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-secondary"
                    onClick={() => setAnalysisResult(null)}
                  >
                    Back to Upload
                  </button>
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-primary"
                    onClick={handleImportAnalyzedResume}
                    disabled={actionLoading}
                  >
                    <ArrowRight size={16} /> {actionLoading ? "Importing..." : "Import as New Resume"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ResumeStudioDashboard;
