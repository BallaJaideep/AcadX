import React, { useEffect, useState } from "react";
import { useParams, Navigate, useNavigate, Link, useSearchParams } from "react-router-dom";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { 
  ArrowLeft, Calendar, User, Shield, BarChart2, 
  CheckCircle, Clock, FileText, ChevronRight,
  MessageSquare, AlertCircle, Zap, Hash, Info, Lock, Globe, Download, Trash, Activity, Sparkles, RefreshCw
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import AIReviewCard from "../../components/AIReviewCard";
import Loader from "../../components/common/Loader";
import { submitProjectForReview, getProjectAiReview } from "../../api/projects";
import "./ProjectDetails.css";

const ProjectDetails = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const shouldFocusReview = searchParams.get("review") === "1";
  const navigate = useNavigate();
  const auth = useAuth();
  
  // Guard for null auth context
  const isAuthenticated = auth ? auth.isAuthenticated : false;
  const user = auth ? auth.user : null;

  const [project, setProject] = useState(null);
  const [aiReview, setAiReview] = useState(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  useEffect(() => {
    const loadProjectAndReview = async () => {
      try {
        // Fetch project and AI review concurrently to cut load time in half
        const [projRes, reviewData] = await Promise.all([
          api.get(`/projects/${id}`),
          getProjectAiReview(id).catch(() => null)
        ]);

        const proj = projRes.data.project || projRes.data;
        setProject(proj);

        if (reviewData?.review) {
          setAiReview(reviewData.review);
        }
      } catch (err) {
        setError(err?.response?.data?.message || "Failed to load project");
      } finally {
        setLoading(false);
      }
    };
    if (id) loadProjectAndReview();
  }, [id]);

  // Auto-scroll to AI Review section if requested
  useEffect(() => {
    if (aiReview && shouldFocusReview) {
      setTimeout(() => {
        const el = document.getElementById("ai-review-section");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 350);
    }
  }, [aiReview, shouldFocusReview]);

  const handleSubmitForReview = async () => {
    setIsSubmittingReview(true);
    setReviewError("");
    try {
      const data = await submitProjectForReview(id);
      setProject(data.project);
      setAiReview(data.review);
    } catch (err) {
      setReviewError(err?.response?.data?.message || "AI review submission failed. Please retry shortly.");
    } finally {
      setIsSubmittingReview(false);
    }
  };


  if (!isAuthenticated) return <Navigate to="/login" replace />;
  
  if (loading) {
    return (
      <Loader
        type="regular"
        message="Authenticating project record..."
        fullPage
      />
    );
  }

  if (error || !project) return (
    <div className="vp-root vp-error-root">
      <div className="vp-error-panel">
        <AlertCircle size={48} className="vp-error-ico" />
        <h2>{error || "Project Not Found"}</h2>
        <p>The system was unable to verify the integrity of this project dossier.</p>
        <button className="vp-btn-primary" onClick={() => navigate("/student/projects")}>
          Return to Registry
        </button>
      </div>
    </div>
  );

  const handleDeleteProject = async () => {
    if (!window.confirm("Are you sure you want to discard this project? This action cannot be undone.")) return;
    setIsDeleting(true);
    try {
      await api.delete(`/projects/${id}`);
      navigate("/student/projects");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete project");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSendMessage = async () => {
    if (!messageText.trim()) return;
    setIsSendingMsg(true);
    try {
      const res = await api.post(`/projects/${id}/message`, { text: messageText });
      setProject(res.data.project);
      setMessageText("");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to send message");
    } finally {
      setIsSendingMsg(false);
    }
  };

  const handleDownloadPDF = async () => {
    const input = document.getElementById("industrial-report-content");
    if (!input) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(input, {
        scale: 3,
        useCORS: true,
        backgroundColor: "#0f172a", // Obsidian Base
        onclone: (clonedDoc) => {
          const clonedRecord = clonedDoc.getElementById("industrial-report-content");
          if (clonedRecord) {
            // Force WHITE Print-Optimized Theme for Capture
            clonedRecord.style.setProperty("background", "#ffffff", "important");
            clonedRecord.style.setProperty("color", "#020617", "important");
            clonedRecord.style.setProperty("padding-bottom", "124px", "important");
            clonedRecord.style.setProperty("border", "1px solid #e2e8f0", "important");
            
            const titles = clonedRecord.querySelectorAll(".ai-detail-label");
            titles.forEach(t => t.style.setProperty("color", "#7c3aed", "important")); // Darker lavender for contrast
            
            const texts = clonedRecord.querySelectorAll(".industrial-long-text");
            texts.forEach(t => t.style.setProperty("color", "#334155", "important"));

            const header = clonedRecord.querySelector(".pdf-only-header");
            if (header) header.style.setProperty("border-bottom", "2px solid #020617", "important");

            const brand = clonedRecord.querySelector(".pdf-brand");
            if (brand) brand.style.setProperty("color", "#020617", "important");

            const footer = clonedRecord.querySelector(".pdf-only-footer");
            if (footer) {
              footer.style.setProperty("background", "#f8fafc", "important");
              footer.style.setProperty("border-top", "1px solid #e2e8f0", "important");
              footer.style.setProperty("color", "#64748b", "important");
            }

            // Restore Budget Section Background for PDF Distinction
            const budgetPaper = clonedRecord.querySelector(".industrial-budget-paper");
            if (budgetPaper) {
              budgetPaper.style.setProperty("background", "#0f172a", "important"); 
              budgetPaper.style.setProperty("color", "#ffffff", "important");
              const budgetTexts = budgetPaper.querySelectorAll("p");
              budgetTexts.forEach(p => p.style.setProperty("color", "#ffffff", "important"));
            }
          }
        }
      });
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      
      const pdfWidth = 210; // Standard A4 Width
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      // Initialize with dynamic height to prevent extra page
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [pdfWidth, pdfHeight]
      });
      
      pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");
      pdf.save(`${project.title.replace(/\s+/g, "_")}_Industrial_Report.pdf`);
    } catch (err) {
      console.error("PDF Export Error:", err);
      alert("Failed to generate PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  const getStatusCfg = (status) => {
    const s = (status || "pending").toLowerCase();
    if (s === "completed") return { cls: "completed", label: "Completed", bar: "#10b981" };
    if (s === "in_progress" || s === "active") return { cls: "active", label: "Active", bar: "var(--brand)" };
    return { cls: "pending", label: "Pending", bar: "#f59e0b" };
  };

  const cfg = getStatusCfg(project.status || project.derivedStatus);

  // New projects from ~March 31, 2026 onwards get the Github Analytics feature
  const isNewFeatureEligible = new Date(project.createdAt) >= new Date("2026-03-31T00:00:00Z");
  
  // Is it marked as completed?
  const isProjectCompleted = (project.status || project.derivedStatus || "pending").toLowerCase() === "completed";

  return (
    <div className="vp-root">
      {/* AI Review Submission Overlay */}
      {isSubmittingReview && (
        <Loader
          type="ai"
          message="AI is reviewing your project proposal & generating feedback..."
          overlay
        />
      )}
      <div className="vp-container vp-ticket-flow">
        <div className="vp-ticket">
          <div className="vp-ticket-accent" style={{ background: cfg.bar }} />
          <div className="vp-ticket-header">
            <div className="vp-ticket-nav">
              <button className="vp-back-btn-minimal" onClick={() => navigate(-1)}>
                <ArrowLeft size={20} />
              </button>
              <div className="vp-ticket-meta-top">
                <span className="vp-ticket-category">Research Record</span>
                <span className="vp-ticket-id">ENT: {project._id ? project._id.slice(-8).toUpperCase() : "N/A"}</span>
              </div>
              {user?.role === "student" && user?._id === (project.studentId?._id || project.studentId) && (
                <button className="vp-btn-discard" onClick={handleDeleteProject} disabled={isDeleting}>
                  <Trash size={14} /> {isDeleting ? "Discarding..." : "Discard"}
                </button>
              )}
            </div>
            <div className="vp-ticket-main-hd">
              <h1 className="vp-ticket-title">{project.title}</h1>
              <div className="vp-ticket-actions-row">
                <div className={`vp-ticket-status ${cfg.cls}`}>
                  <div className="status-indicator" /> {cfg.label}
                </div>
                {user?.role === "student" && user?._id === (project.studentId?._id || project.studentId) && (
                  <button 
                    className="vp-btn-download-main" 
                    style={{ background: "#4f46e5", borderColor: "#6366f1", color: "#ffffff" }}
                    onClick={() => {
                      const stepsList = (aiReview?.recommendations || []).concat(aiReview?.suggestedChanges || []);
                      const stepsText = stepsList.length > 0 ? stepsList.map((s, i) => `${i + 1}. ${s}`).join("\n") : (project.suggestionSteps || "");
                      const reasonText = (aiReview?.concerns || []).join("; ");
                      const q = `?suggestions=${encodeURIComponent(stepsText)}&reason=${encodeURIComponent(reasonText)}&source=details`;
                      navigate(`/student/edit-project/${project._id}${q}`);
                    }}
                  >
                    <FileText size={16} /> Edit Proposal
                  </button>
                )}
                <button className="vp-btn-download-main" onClick={handleDownloadPDF} disabled={isExporting}>
                  <Download size={16} /> {isExporting ? "Generating..." : "Download Report"}
                </button>
              </div>
            </div>
              <div className="vp-ticket-basic-info">
                <div className="vp-info-blob">
                  <Calendar size={14} /> 
                  <span>Registered: {new Date(project.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="vp-info-blob">
                  <Zap size={14} /> 
                  <span>Domain: {project.domain || "N/A"}</span>
                </div>
                <div className="vp-info-blob">
                  <Hash size={14} /> 
                  <span>Type: {project.projectType || "N/A"}</span>
                </div>
                {project.mentorId && (
                  <div className="vp-info-blob mentor-active">
                    <Shield size={14} /> 
                    <span>Expert Secured</span>
                  </div>
                )}
              </div>
          </div>

          <div className="vp-ticket-body">
            <div id="industrial-report-content" className="vp-ai-proposal-details">
              <div className="pdf-only-header">
                <div className="pdf-brand">ELOR PORTAL INDUSTRIAL RECORD</div>
                <div className="pdf-meta">ID: {project._id} | DATE: {new Date().toLocaleDateString()}</div>
              </div>
              <div className="ai-detail-item">
                <div className="ai-detail-label"><Info size={16} /> Industrial Problem Analysis</div>
                <p className="industrial-long-text">{project.problemStatement || "No analysis available."}</p>
              </div>
              <div className="ai-proposal-grid">
                <div className="ai-detail-item">
                  <div className="ai-detail-label"><CheckCircle size={16} /> Strategic Technical Objectives</div>
                  <p className="industrial-long-text">{project.objective || "N/A"}</p>
                </div>
                <div className="ai-detail-item">
                  <div className="ai-detail-label"><Zap size={16} /> Deliverable Specifications & Outcome</div>
                  <p className="industrial-long-text">{project.outcome || "N/A"}</p>
                </div>
              </div>
              <div className="ai-detail-item">
                <div className="ai-detail-label"><FileText size={16} /> Resource Breakdown & Estimated Budget</div>
                <div className="industrial-budget-paper">
                  <p>{project.budget || "Minimal"}</p>
                </div>
              </div>
              <footer className="pdf-only-footer">
                <p>Technological Stack: {Array.isArray(project.techStack) ? project.techStack.join(" · ") : project.techStack}</p>
                <p>© {new Date().getFullYear()} ELOR Portal · Industrial Record Verification</p>
              </footer>
            </div>

            {/* ── AI Project Review Action Banner ── */}
            {!aiReview && ["draft", "needs_revision", "insufficient_information", "pending"].includes((project.status || "").toLowerCase()) && (
              <div className="vp-ai-review-banner">
                <div className="vp-ai-banner-content">
                  <div className="vp-ai-banner-title">
                    <Sparkles size={20} color="#a78bfa" />
                    <span>AI Project Review Required</span>
                  </div>
                  <p className="vp-ai-banner-desc">
                    Before requesting a faculty mentor, your proposal must be evaluated by the AcadX AI Project Review Agent for curriculum alignment and technical feasibility.
                  </p>
                  {reviewError && <div className="vp-alert error" style={{ marginTop: "12px", background: "rgba(239, 68, 68, 0.15)", border: "1px solid #ef4444", color: "#fca5a5", padding: "8px 12px", borderRadius: "8px" }}>{reviewError}</div>}
                </div>
                <button 
                  type="button" 
                  className="vp-ai-review-trigger-btn"
                  onClick={handleSubmitForReview}
                  disabled={isSubmittingReview}
                >
                  <Sparkles size={16} className={isSubmittingReview ? "air-spin" : ""} />
                  <span>{isSubmittingReview ? "AI Agent Reviewing..." : "Submit for AI Review"}</span>
                </button>
              </div>
            )}

            {/* ── AI Project Review Dossier Card ── */}
            {aiReview && (
              <div id="ai-review-section" style={{ scrollMarginTop: "24px" }}>
                <AIReviewCard
                  review={aiReview}
                  project={project}
                  onResubmit={handleSubmitForReview}
                  isSubmitting={isSubmittingReview}
                  isFaculty={["faculty", "hod", "admin"].includes(user?.role)}
                />
              </div>
            )}

            <div className="vp-ticket-row">
              <div className="vp-ticket-section large">
                <div className="vp-section-label"><BarChart2 size={16} /> Implementation Progress</div>
                <div className="vp-ticket-progress-hub">
                  <div className="vp-ticket-progress-data">
                    <span className="vp-big-percent">{project.progress || 0}%</span>
                    <span className="vp-progress-sub">Validation Status</span>
                  </div>
                  <div className="vp-ticket-rail">
                    <div className="vp-ticket-fill" style={{ width: `${project.progress || 0}%`, background: cfg.bar }} />
                  </div>
                  <Link to="/milestones" className="vp-ticket-link">
                    Open Roadmap <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
              
              {/* DEVELOPER VELOCITY WIDGET (ONLY FOR ELIGIBLE NEW PROJECTS) */}
              {isNewFeatureEligible && (
                <div className="vp-ticket-section large">
                  <div className="vp-section-label"><Activity size={16} /> Developer Velocity</div>
                  <div className="vp-ticket-progress-hub">
                    
                    {/* Warning if completed but no github repo */}
                    {isProjectCompleted && !project.githubUrl && (
                      <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', color: '#ef4444', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <AlertCircle size={18} />
                        <span><strong>Warning:</strong> Project is marked as completed, but there is no GitHub repository matching. Please link your repository in the Analytics Dashboard to correct this issue.</span>
                      </div>
                    )}

                    <div className="vp-analytics-card">
                      <div className="vp-analytics-info">
                         <h3>Performance Analytics Dashboard</h3>
                         <p>View commit heatmaps, pull requests, and real-time health scores.</p>
                      </div>
                      <Link to={`/student/project/${id}/analytics`} className="vp-analytics-btn">
                        Open Analytics
                      </Link>
                    </div>

                  </div>
                </div>
              )}
            </div>

            <div className="vp-ticket-row">
              <div className="vp-ticket-section">
                <div className="vp-section-label"><Shield size={16} /> Technical Mentorship</div>
                {!project.mentorId ? (
                  <div className="vp-ticket-mentor empty">
                    <p>No mentor allocated.</p>
                    {user?.role === "student" && (
                      <Link to={`/student/request-mentor?projectId=${project._id}`} className="vp-ticket-btn-action">Request Expert</Link>
                    )}
                  </div>
                ) : (
                  <div className="vp-ticket-mentor">
                    <div className="vp-mentor-orb" style={{ background: "var(--G-vibrant)" }}>
                      {project.mentorId.name?.charAt(0).toUpperCase() || "E"}
                    </div>
                    <div className="vp-mentor-details">
                      <span className="vp-mentor-name">{project.mentorId.name}</span>
                      <span className="vp-mentor-role">Expert Advisor</span>
                    </div>
                  </div>
                )}
              </div>
            </div>


            <div className="vp-ticket-footer">
              <div className="vp-ticket-actions-hub">
                {user?.role === "student" && (
                  <button onClick={() => navigate(`/student/final-submission/${project._id}`)} className="vp-ticket-btn-solid">
                    <FileText size={18} /> Submit Materials
                  </button>
                )}
                <Link to="/milestones" className="vp-ticket-btn-outline"><Clock size={18} /> Milestones</Link>
              </div>
              <div className="vp-ticket-meta-grid">
                <div className="vp-meta-cell"><span>Department</span><strong>{user?.department || "N/A"}</strong></div>
                {project.mentorId && (
                   <div className="vp-meta-cell mentor-cell">
                     <span>Expert Advisor</span>
                     <strong>{project.mentorId.name}</strong>
                   </div>
                )}
                <div className="vp-meta-cell"><span>Current Phase</span><strong>{project.progress >= 100 ? "Final Review" : "Research Stage"}</strong></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="vp-bottom-spacer" />
    </div>
  );
};

export default ProjectDetails;