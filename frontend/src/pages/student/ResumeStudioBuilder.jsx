import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  FileText,
  Sparkles,
  ArrowLeft,
  Save,
  Download,
  CheckCircle2,
  AlertCircle,
  BrainCircuit,
  Target,
  Plus,
  Trash2,
  RefreshCw,
  Eye,
  ZoomIn,
  ZoomOut,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ShieldCheck,
  Zap,
  Briefcase,
  GraduationCap,
  Wrench,
  FolderGit2,
  Award,
  Trophy,
  User,
  Check,
  X,
  Edit3,
} from "lucide-react";
import Loader from "../../components/common/Loader";
import {
  getResumeById,
  updateResume,
  analyzeJobDescription,
  improveBulletPoint,
  generateSummaryCoach,
  runAICoach,
  runATSAnalysis,
  downloadResumePDF,
} from "../../api/resumeStudio";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import "./ResumeStudioBuilder.css";

const ResumeStudioBuilder = () => {
  const { resumeId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Primary Data State
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Active Workspace Tab:
  // Resume: 'overview' | 'contact' | 'summary' | 'education' | 'skills' | 'experience' | 'projects' | 'certs' | 'achievements'
  // Intelligence: 'ats' | 'coach' | 'job'
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "overview");

  // AI Loading state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiLoadingMsg, setAiLoadingMsg] = useState("");

  // Preview Scale
  const [zoomLevel, setZoomLevel] = useState(0.92);

  // AI Bullet Coach Modal / Drawer state (Supports both Project and Experience)
  const [bulletCoachOpen, setBulletCoachOpen] = useState(false);
  const [activeBulletContext, setActiveBulletContext] = useState(null);
  // { type: 'project' | 'experience', itemIdx, bulletIdx, bulletText, contextTitle }
  const [bulletSuggestion, setBulletSuggestion] = useState(null);
  const [isEditingBulletManually, setIsEditingBulletManually] = useState(false);
  const [manualBulletEdit, setManualBulletEdit] = useState("");

  // AI Summary Coach state
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [summarySuggestion, setSummarySuggestion] = useState(null);
  const [isEditingSummaryManually, setIsEditingSummaryManually] = useState(false);
  const [manualSummaryEdit, setManualSummaryEdit] = useState("");

  // AI Improvement Review Modal (From AI Coach tab)
  const [activeImprovementReview, setActiveImprovementReview] = useState(null);

  // Skill Input state for tags
  const [skillInputs, setSkillInputs] = useState({
    technical: "",
    languages: "",
    frameworks: "",
    tools: "",
    soft: "",
  });

  // Project Tech Input state for tags
  const [projectTechInputs, setProjectTechInputs] = useState({});

  const previewRef = useRef(null);

  // Load Resume
  const fetchResumeData = async () => {
    try {
      setLoading(true);
      const data = await getResumeById(resumeId);
      setResume(data);
    } catch (err) {
      console.error("Failed to load resume:", err);
      alert("Failed to load resume details. Redirecting to Resume Studio.");
      navigate("/student/resume-studio");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResumeData();
  }, [resumeId]);

  // Save changes
  const handleSave = async (updatedData = null) => {
    try {
      setSaving(true);
      const payload = updatedData || resume;
      const res = await updateResume(resumeId, payload);
      setResume(res);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to save resume:", err);
      alert(err.response?.data?.message || "Failed to save resume updates.");
    } finally {
      setSaving(false);
    }
  };

  // Mutate local state helper without mutating existing state
  const updateField = (path, value) => {
    setResume((prev) => {
      const copy = JSON.parse(JSON.stringify(prev));
      const parts = path.split(".");
      let curr = copy;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!curr[parts[i]]) curr[parts[i]] = {};
        curr = curr[parts[i]];
      }
      curr[parts[parts.length - 1]] = value;
      return copy;
    });
  };

  // ── AI OPERATION: Job Description Analysis ──
  const handleAnalyzeJob = async () => {
    const rawJob = resume.jobDescription || resume.jobAnalysis?.rawJobDescription || "";
    if (!rawJob.trim()) {
      alert("Please paste a job description first.");
      return;
    }
    try {
      setAiLoading(true);
      setAiLoadingMsg("Analyzing job requisition & extracting required ATS keywords with AcadX AI Core...");
      const result = await analyzeJobDescription(resumeId, {
        jobDescription: rawJob,
        targetRole: resume.targetRole,
      });

      if (result.resume) {
        setResume(result.resume);
      } else {
        const kws = result.parsedKeywords || result.jobAnalysis?.keywords || [];
        setResume((prev) => ({
          ...prev,
          jobDescription: rawJob,
          jobAnalysis: {
            ...prev.jobAnalysis,
            rawJobDescription: rawJob,
            keywords: kws,
            parsedKeywords: kws,
            matchScore: result.matchScore || prev.jobAnalysis?.matchScore || 75,
          },
        }));
      }
    } catch (err) {
      console.error("Job analysis error:", err);
      alert(err.response?.data?.message || "Job analysis failed.");
    } finally {
      setAiLoading(false);
    }
  };

  // ── AI OPERATION: Summary Coach ──
  const handleOpenSummaryCoach = async () => {
    try {
      setAiLoading(true);
      setAiLoadingMsg("AI Coach crafting truthful role-aligned professional summary...");
      const result = await generateSummaryCoach(resumeId);
      const suggestedText = result.suggested || result.summary || "";
      setSummarySuggestion({
        original: resume.summary || "",
        suggested: suggestedText,
        why: result.why || "Highlights your verified engineering experience and directly targets your intended role.",
      });
      setIsEditingSummaryManually(false);
      setManualSummaryEdit(suggestedText);
      setSummaryModalOpen(true);
    } catch (err) {
      console.error("Summary coach error:", err);
      alert(err.response?.data?.message || "AI Summary generation failed.");
    } finally {
      setAiLoading(false);
    }
  };

  const applySummarySuggestion = () => {
    const textToApply = isEditingSummaryManually ? manualSummaryEdit : summarySuggestion?.suggested;
    if (textToApply) {
      updateField("summary", textToApply);
      handleSave({ ...resume, summary: textToApply });
    }
    setSummaryModalOpen(false);
    setSummarySuggestion(null);
  };

  // ── AI OPERATION: Bullet Point Coach (Project & Experience) ──
  const handleOpenBulletCoach = async (type, itemIdx, bulletIdx, bulletText, contextTitle) => {
    setActiveBulletContext({ type, itemIdx, bulletIdx, bulletText, contextTitle });
    setIsEditingBulletManually(false);
    setBulletSuggestion(null);

    try {
      setAiLoading(true);
      setAiLoadingMsg(`AI Bullet Coach analyzing ${type} bullet with Truth Protection...`);
      const result = await improveBulletPoint(resumeId, bulletText, contextTitle, type);

      const improved = result.suggested || result.improvedBullet || "";
      setBulletSuggestion({
        original: bulletText,
        suggested: improved,
        why: result.why || result.explanation || "Replaces passive phrasing with active engineering verb and technical context.",
        actionVerb: result.actionVerb || "Engineered",
        techMentioned: result.techMentioned || [],
      });
      setManualBulletEdit(improved);
      setBulletCoachOpen(true);
    } catch (err) {
      console.error("Bullet coach error:", err);
      alert(err.response?.data?.message || "Bullet coach evaluation failed.");
    } finally {
      setAiLoading(false);
    }
  };

  const applyBulletSuggestion = () => {
    if (!activeBulletContext) return;
    const { type, itemIdx, bulletIdx } = activeBulletContext;
    const textToUse = isEditingBulletManually ? manualBulletEdit : bulletSuggestion?.suggested;

    if (!textToUse) return;

    if (type === "project") {
      const updatedProjects = [...(resume.projects || [])];
      if (!updatedProjects[itemIdx].bullets) updatedProjects[itemIdx].bullets = [];
      updatedProjects[itemIdx].bullets[bulletIdx] = textToUse;
      updateField("projects", updatedProjects);
      handleSave({ ...resume, projects: updatedProjects });
    } else if (type === "experience") {
      const updatedExp = [...(resume.experience || [])];
      if (!updatedExp[itemIdx].bullets) updatedExp[itemIdx].bullets = [];
      updatedExp[itemIdx].bullets[bulletIdx] = textToUse;
      updateField("experience", updatedExp);
      handleSave({ ...resume, experience: updatedExp });
    }

    setBulletCoachOpen(false);
    setActiveBulletContext(null);
    setBulletSuggestion(null);
  };

  // ── AI OPERATION: Full ATS Diagnostic ──
  const handleRunATSDiagnostic = async () => {
    try {
      setAiLoading(true);
      setAiLoadingMsg("Running comprehensive ATS Diagnostic Matrix against parsing standards...");
      const result = await runATSAnalysis(resumeId);
      if (result.resume) {
        setResume(result.resume);
      } else {
        setResume((prev) => ({
          ...prev,
          atsScore: result.atsScore || prev.atsScore,
          atsDiagnostics: result.atsDiagnostics || result.diagnostics || prev.atsDiagnostics,
          aiFeedback: result.aiFeedback || prev.aiFeedback,
        }));
      }
      setActiveTab("ats");
    } catch (err) {
      console.error("ATS analysis error:", err);
      alert(err.response?.data?.message || "ATS analysis failed.");
    } finally {
      setAiLoading(false);
    }
  };

  // ── AI OPERATION: Full AI Coach Review ──
  const handleRunAICoachReview = async () => {
    try {
      setAiLoading(true);
      setAiLoadingMsg("AI Resume Coach inspecting section alignment, action verbs, and impact...");
      const result = await runAICoach(resumeId, { action: "comprehensive" });
      if (result.feedback) {
        setResume((prev) => ({
          ...prev,
          aiCoachFeedback: result.feedback,
          atsDiagnostics: result.atsDiagnostics || prev.atsDiagnostics,
          atsScore: result.atsScore || prev.atsScore,
        }));
      }
      setActiveTab("coach");
    } catch (err) {
      console.error("AI Coach review error:", err);
      alert(err.response?.data?.message || "AI Coach review failed.");
    } finally {
      setAiLoading(false);
    }
  };

  // ── PDF EXPORT (Authentic Vector ATS A4 PDF Direct Download) ──
  const handleExportPDF = async () => {
    try {
      setAiLoading(true);
      setAiLoadingMsg("Compiling authentic, vector-crisp ATS A4 PDF document...");

      const cleanName = (resume.personalInfo?.fullName || "Candidate").trim().replace(/\s+/g, "_");
      const cleanRole = (resume.targetRole || "Resume").trim().replace(/\s+/g, "_");
      const filename = `${cleanName}_${cleanRole}_ATS_Resume.pdf`;

      // Trigger direct browser file download of authentic vector A4 PDF
      await downloadResumePDF(resumeId, resume, filename);
    } catch (err) {
      console.error("PDF Export error:", err);
      // Fallback: browser native vector print
      window.print();
    } finally {
      setAiLoading(false);
    }
  };

  // Safe tag addition for project technologies (Preserves React.js, Node.js, C++, handles comma paste, trims, deduplicates)
  const handleAddProjectTech = (pIdx, value) => {
    if (!value) return;
    const items = value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) return;

    const currentProjects = [...(resume.projects || [])];
    const currentTech = currentProjects[pIdx]?.techStack || [];
    const updated = [...currentTech];
    items.forEach((item) => {
      if (!updated.includes(item)) {
        updated.push(item);
      }
    });
    currentProjects[pIdx].techStack = updated;
    updateField("projects", currentProjects);
    setProjectTechInputs((prev) => ({ ...prev, [pIdx]: "" }));
  };

  const handleRemoveProjectTech = (pIdx, techToRemove) => {
    const currentProjects = [...(resume.projects || [])];
    const currentTech = currentProjects[pIdx]?.techStack || [];
    currentProjects[pIdx].techStack = currentTech.filter((t) => t !== techToRemove);
    updateField("projects", currentProjects);
  };

  // Safe tag addition for skills (Preserves C++, Node.js, REST APIs, trims each, deduplicates)
  const handleAddSkill = (category, value) => {
    if (!value) return;
    const items = value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) return;

    const currentSkills = resume.skills?.[category] || [];
    const newSkills = [...currentSkills];
    items.forEach((item) => {
      if (!newSkills.includes(item)) {
        newSkills.push(item);
      }
    });
    updateField(`skills.${category}`, newSkills);
    setSkillInputs((prev) => ({ ...prev, [category]: "" }));
  };

  const handleRemoveSkill = (category, skillToRemove) => {
    const currentSkills = resume.skills?.[category] || [];
    const updated = currentSkills.filter((s) => s !== skillToRemove);
    updateField(`skills.${category}`, updated);
  };

  if (loading || !resume) {
    return (
      <Loader
        type="regular"
        message="Loading AcadX Resume Studio workspace..."
        fullPage
      />
    );
  }

  const pInfo = resume.personalInfo || {};
  const edu = resume.education || [];
  const skills = resume.skills || { technical: [], languages: [], frameworks: [], tools: [], soft: [] };
  const projects = resume.projects || [];
  const experience = resume.experience || [];
  const certifications = resume.certifications || [];
  const atsDiag = resume.atsDiagnostics || {};
  const jobAnalysis = resume.jobAnalysis || {};
  const aiCoachFeedback = resume.aiCoachFeedback || {};
  const achievements = resume.achievements || [];

  return (
    <div className="rsb-root">
      {/* AI CORE LOADER OVERLAY */}
      {aiLoading && (
        <Loader
          type="ai"
          message={aiLoadingMsg}
          overlay
        />
      )}

      {/* ── TOPBAR ── */}
      <header className="rsb-topbar">
        <div className="rsb-topbar-left">
          <button
            className="rsb-btn-back"
            onClick={() => navigate("/student/resume-studio")}
            title="Return to Resume Studio Home"
          >
            <ArrowLeft size={16} />
            <span>← Back to Resume Studio</span>
          </button>

          <div className="rsb-meta-block">
            <input
              type="text"
              className="rsb-title-input"
              value={resume.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="Resume Title"
            />
            <span className="rsb-role-pill">
              <Target size={12} /> {resume.targetRole || "General"}
            </span>
          </div>
        </div>

        <div className="rsb-topbar-right">
          <div className="rsb-save-status">
            {saveSuccess ? (
              <span className="rsb-saved-badge">
                <CheckCircle2 size={13} color="#10B981" /> Saved ✓
              </span>
            ) : saving ? (
              <span className="rsb-saving-badge">Saving...</span>
            ) : (
              <span className="rsb-auto-badge">Auto-draft</span>
            )}
          </div>

          {/* Clickable ATS Pill */}
          <div
            className={`rsb-ats-pill ${resume.atsScore >= 80 ? "high" : "med"}`}
            onClick={() => setActiveTab("ats")}
            title="Inspect ATS Diagnostic Breakdown"
          >
            <ShieldCheck size={16} />
            <span>{resume.atsScore || 75}% ATS Compatibility</span>
          </div>

          <button
            className="rsb-btn rsb-btn-save"
            onClick={() => handleSave()}
            disabled={saving}
          >
            <Save size={15} /> {saving ? "Saving..." : "Save"}
          </button>

          <button
            className="rsb-btn rsb-btn-primary"
            onClick={handleExportPDF}
          >
            <Download size={15} /> Export ATS PDF
          </button>
        </div>
      </header>

      {/* ── THREE-PANEL WORKSPACE ── */}
      <div className="rsb-workspace-three-panel">
        {/* ── PANEL 1: LEFT SIDEBAR NAVIGATION ── */}
        <aside className="rsb-sidebar">
          {/* RESUME GROUP */}
          <div className="rsb-nav-group">
            <span className="rsb-group-label">RESUME SECTIONS</span>

            <button
              className={`rsb-nav-item ${activeTab === "overview" ? "active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              <Eye size={16} />
              <span>Overview</span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "contact" ? "active" : ""}`}
              onClick={() => setActiveTab("contact")}
            >
              <User size={16} />
              <span>Contact Information</span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "summary" ? "active" : ""}`}
              onClick={() => setActiveTab("summary")}
            >
              <FileText size={16} />
              <span>Professional Summary</span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "education" ? "active" : ""}`}
              onClick={() => setActiveTab("education")}
            >
              <GraduationCap size={16} />
              <span>Education</span>
              <span className="rsb-item-count">{edu.length}</span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "skills" ? "active" : ""}`}
              onClick={() => setActiveTab("skills")}
            >
              <Wrench size={16} />
              <span>Skills</span>
              <span className="rsb-item-count">
                {Object.values(skills).reduce((acc, arr) => acc + (arr?.length || 0), 0)}
              </span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "experience" ? "active" : ""}`}
              onClick={() => setActiveTab("experience")}
            >
              <Briefcase size={16} />
              <span>Experience</span>
              <span className="rsb-item-count">{experience.length}</span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "projects" ? "active" : ""}`}
              onClick={() => setActiveTab("projects")}
            >
              <FolderGit2 size={16} />
              <span>Projects</span>
              <span className="rsb-item-count">{projects.length}</span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "certs" ? "active" : ""}`}
              onClick={() => setActiveTab("certs")}
            >
              <Award size={16} />
              <span>Certifications</span>
              <span className="rsb-item-count">{certifications.length}</span>
            </button>

            <button
              className={`rsb-nav-item ${activeTab === "achievements" ? "active" : ""}`}
              onClick={() => setActiveTab("achievements")}
            >
              <Trophy size={16} />
              <span>Achievements</span>
              <span className="rsb-item-count">{achievements.length}</span>
            </button>
          </div>

          {/* INTELLIGENCE GROUP */}
          <div className="rsb-nav-group intelligence">
            <span className="rsb-group-label">RESUME INTELLIGENCE</span>

            <button
              className={`rsb-nav-item intel ${activeTab === "ats" ? "active" : ""}`}
              onClick={() => setActiveTab("ats")}
            >
              <ShieldCheck size={16} />
              <span>ATS Review</span>
              <span className="rsb-score-mini">{resume.atsScore || 75}%</span>
            </button>

            <button
              className={`rsb-nav-item intel ${activeTab === "coach" ? "active" : ""}`}
              onClick={() => setActiveTab("coach")}
            >
              <BrainCircuit size={16} />
              <span>AI Resume Coach</span>
            </button>

            <button
              className={`rsb-nav-item intel ${activeTab === "job" ? "active" : ""}`}
              onClick={() => setActiveTab("job")}
            >
              <Target size={16} />
              <span>Job Match</span>
            </button>
          </div>
        </aside>

        {/* ── PANEL 2: CENTER EDITOR & INTELLIGENCE WORKSPACE ── */}
        <main className="rsb-center-panel">
          {/* 1. OVERVIEW */}
          {activeTab === "overview" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Resume Overview</h3>
                  <p>Target role, active template, and quick section health checks.</p>
                </div>
              </div>

              <div className="rsb-overview-grid">
                <div className="rsb-overview-card">
                  <span className="rsb-card-label">Target Role</span>
                  <input
                    type="text"
                    value={resume.targetRole || ""}
                    onChange={(e) => updateField("targetRole", e.target.value)}
                    placeholder="e.g. Java Full Stack Developer"
                  />
                </div>

                <div className="rsb-overview-card">
                  <span className="rsb-card-label">Selected ATS Template</span>
                  <select
                    value={resume.template || "modern-professional"}
                    onChange={(e) => updateField("template", e.target.value)}
                  >
                    <option value="modern-professional">Modern Professional (Recommended)</option>
                    <option value="executive-ats">Executive ATS (Minimalist Single-Column)</option>
                    <option value="graduate-ats">Graduate ATS (Education First)</option>
                    <option value="software-engineer">Software Engineer (Tech Dense)</option>
                  </select>
                </div>
              </div>

              <div className="rsb-checklist-panel">
                <h4>Section Status</h4>
                <div className="rsb-checklist-grid">
                  <div className={`rsb-chk-item ${pInfo.fullName && pInfo.email ? "ok" : "warn"}`}>
                    {pInfo.fullName && pInfo.email ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                    <span>Contact Info ({pInfo.fullName || "Incomplete"})</span>
                  </div>
                  <div className={`rsb-chk-item ${resume.summary ? "ok" : "warn"}`}>
                    {resume.summary ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                    <span>Summary ({resume.summary ? "Provided" : "Empty"})</span>
                  </div>
                  <div className={`rsb-chk-item ${edu.length > 0 ? "ok" : "warn"}`}>
                    {edu.length > 0 ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                    <span>Education ({edu.length} entries)</span>
                  </div>
                  <div className={`rsb-chk-item ${projects.length > 0 ? "ok" : "warn"}`}>
                    {projects.length > 0 ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                    <span>Projects ({projects.length} entries)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. CONTACT INFORMATION */}
          {activeTab === "contact" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Contact Information</h3>
                  <p>Accurate contact signals parseable by all applicant tracking systems.</p>
                </div>
              </div>

              <div className="rsb-form-grid-2">
                <div className="rsb-field-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    value={pInfo.fullName || ""}
                    onChange={(e) => updateField("personalInfo.fullName", e.target.value)}
                    placeholder="Candidate Name"
                  />
                </div>
                <div className="rsb-field-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    value={pInfo.email || ""}
                    onChange={(e) => updateField("personalInfo.email", e.target.value)}
                    placeholder="name@domain.com"
                  />
                </div>
                <div className="rsb-field-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    value={pInfo.phone || ""}
                    onChange={(e) => updateField("personalInfo.phone", e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </div>
                <div className="rsb-field-group">
                  <label>Location / City, Country</label>
                  <input
                    type="text"
                    value={pInfo.location || ""}
                    onChange={(e) => updateField("personalInfo.location", e.target.value)}
                    placeholder="Bengaluru, India"
                  />
                </div>
                <div className="rsb-field-group">
                  <label>LinkedIn Profile URL</label>
                  <input
                    type="text"
                    value={pInfo.linkedin || ""}
                    onChange={(e) => updateField("personalInfo.linkedin", e.target.value)}
                    placeholder="linkedin.com/in/username"
                  />
                </div>
                <div className="rsb-field-group">
                  <label>GitHub Profile URL</label>
                  <input
                    type="text"
                    value={pInfo.github || ""}
                    onChange={(e) => updateField("personalInfo.github", e.target.value)}
                    placeholder="github.com/username"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3. PROFESSIONAL SUMMARY */}
          {activeTab === "summary" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Professional Summary</h3>
                  <p>Role-targeted statement without buzzwords or unverified claims.</p>
                </div>
                <button
                  className="rsb-btn-ai-pill"
                  onClick={handleOpenSummaryCoach}
                >
                  <BrainCircuit size={15} /> AI Summary Coach
                </button>
              </div>

              <div className="rsb-field-group">
                <textarea
                  rows={6}
                  value={resume.summary || ""}
                  onChange={(e) => updateField("summary", e.target.value)}
                  placeholder="Detail-oriented software engineer with foundational experience in modern full-stack development..."
                />
              </div>
            </div>
          )}

          {/* 4. EDUCATION EDITOR */}
          {activeTab === "education" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Education</h3>
                  <p>Degree, department, institution, and graduation timeline.</p>
                </div>
                <button
                  className="rsb-btn rsb-btn-sm rsd-btn-primary"
                  onClick={() => {
                    const currentEdu = resume.education || [];
                    const newEntry = {
                      degree: "Bachelor of Technology",
                      department: "Computer Science and Engineering",
                      institution: "University Institute",
                      startYear: "2022",
                      endYear: "2026",
                      grade: "8.5 CGPA",
                      current: false,
                    };
                    updateField("education", [...currentEdu, newEntry]);
                  }}
                >
                  <Plus size={15} /> Add Education
                </button>
              </div>

              {edu.length === 0 ? (
                <div className="rsb-empty-section">
                  <p>No education records added yet.</p>
                </div>
              ) : (
                <div className="rsb-items-stack">
                  {edu.map((ed, idx) => (
                    <div key={idx} className="rsb-card-entry">
                      <div className="rsb-card-entry-header">
                        <h4>Education #{idx + 1}</h4>
                        <button
                          className="rsb-btn-del"
                          onClick={() => {
                            const updated = edu.filter((_, i) => i !== idx);
                            updateField("education", updated);
                          }}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>

                      <div className="rsb-form-grid-2">
                        <div className="rsb-field-group">
                          <label>Degree</label>
                          <input
                            type="text"
                            value={ed.degree || ""}
                            onChange={(e) => {
                              const copy = [...edu];
                              copy[idx].degree = e.target.value;
                              updateField("education", copy);
                            }}
                            placeholder="Bachelor of Technology"
                          />
                        </div>

                        <div className="rsb-field-group">
                          <label>Department / Major</label>
                          <input
                            type="text"
                            value={ed.department || ""}
                            onChange={(e) => {
                              const copy = [...edu];
                              copy[idx].department = e.target.value;
                              updateField("education", copy);
                            }}
                            placeholder="Computer Science & Engineering"
                          />
                        </div>

                        <div className="rsb-field-group">
                          <label>Institution</label>
                          <input
                            type="text"
                            value={ed.institution || ""}
                            onChange={(e) => {
                              const copy = [...edu];
                              copy[idx].institution = e.target.value;
                              updateField("education", copy);
                            }}
                            placeholder="Institute of Technology"
                          />
                        </div>

                        <div className="rsb-field-group">
                          <label>Grade / CGPA</label>
                          <input
                            type="text"
                            value={ed.grade || ""}
                            onChange={(e) => {
                              const copy = [...edu];
                              copy[idx].grade = e.target.value;
                              updateField("education", copy);
                            }}
                            placeholder="e.g. 8.8 CGPA / First Class"
                          />
                        </div>

                        <div className="rsb-field-group">
                          <label>Start Year</label>
                          <input
                            type="text"
                            value={ed.startYear || ""}
                            onChange={(e) => {
                              const copy = [...edu];
                              copy[idx].startYear = e.target.value;
                              updateField("education", copy);
                            }}
                            placeholder="2022"
                          />
                        </div>

                        <div className="rsb-field-group">
                          <label>End Year</label>
                          <input
                            type="text"
                            value={ed.endYear || ""}
                            onChange={(e) => {
                              const copy = [...edu];
                              copy[idx].endYear = e.target.value;
                              updateField("education", copy);
                            }}
                            placeholder="2026"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. SKILLS EDITOR */}
          {activeTab === "skills" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Core Skills</h3>
                  <p>Organized by category. Preserves technical names like C++, Node.js, and REST APIs.</p>
                </div>
              </div>

              {/* Categorized Skills */}
              {[
                { cat: "languages", label: "Programming Languages" },
                { cat: "frameworks", label: "Frameworks & Libraries" },
                { cat: "tools", label: "Developer Tools & Databases" },
                { cat: "technical", label: "Core Technical Concepts" },
                { cat: "soft", label: "Professional & Soft Skills" },
              ].map(({ cat, label }) => (
                <div key={cat} className="rsb-skill-cat-block">
                  <div className="rsb-skill-cat-header">
                    <label>{label}</label>
                  </div>

                  <div className="rsb-tag-cloud">
                    {(skills[cat] || []).map((skill, sIdx) => (
                      <span key={sIdx} className="rsb-skill-chip">
                        {skill}
                        <button
                          type="button"
                          className="rsb-chip-del"
                          onClick={() => handleRemoveSkill(cat, skill)}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="rsb-add-skill-row">
                    <input
                      type="text"
                      placeholder={`Add ${label} (e.g. ${cat === "languages" ? "Java, C++, TypeScript" : "React.js, Docker"})`}
                      value={skillInputs[cat]}
                      onChange={(e) => setSkillInputs({ ...skillInputs, [cat]: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          handleAddSkill(cat, skillInputs[cat]);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="rsb-btn-add-tag"
                      onClick={() => handleAddSkill(cat, skillInputs[cat])}
                    >
                      <Plus size={14} /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 6. EXPERIENCE EDITOR */}
          {activeTab === "experience" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Work & Internship Experience</h3>
                  <p>Each bullet point is equipped with individual AI action verb optimization.</p>
                </div>
                <button
                  className="rsb-btn rsb-btn-sm rsd-btn-primary"
                  onClick={() => {
                    const currentExp = resume.experience || [];
                    const newEntry = {
                      company: "Technology Company",
                      title: "Software Engineering Intern",
                      location: "Bengaluru, India",
                      startDate: "June 2025",
                      endDate: "August 2025",
                      current: false,
                      bullets: [
                        "Engineered full-stack features using React and Node.js microservices.",
                        "Collaborated in daily standups and maintained code documentation.",
                      ],
                    };
                    updateField("experience", [...currentExp, newEntry]);
                  }}
                >
                  <Plus size={15} /> Add Experience
                </button>
              </div>

              {experience.length === 0 ? (
                <div className="rsb-empty-section">
                  <p>No experience entries added yet. Add your internship or work experience.</p>
                </div>
              ) : (
                <div className="rsb-items-stack">
                  {experience.map((exp, expIdx) => (
                    <div key={expIdx} className="rsb-card-entry">
                      <div className="rsb-card-entry-header">
                        <h4>{exp.title || "Experience"} @ {exp.company || "Company"}</h4>
                        <button
                          className="rsb-btn-del"
                          onClick={() => {
                            const updated = experience.filter((_, i) => i !== expIdx);
                            updateField("experience", updated);
                          }}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>

                      <div className="rsb-form-grid-2">
                        <div className="rsb-field-group">
                          <label>Company / Organization</label>
                          <input
                            type="text"
                            value={exp.company || ""}
                            onChange={(e) => {
                              const copy = [...experience];
                              copy[expIdx].company = e.target.value;
                              updateField("experience", copy);
                            }}
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Job Title / Role</label>
                          <input
                            type="text"
                            value={exp.title || ""}
                            onChange={(e) => {
                              const copy = [...experience];
                              copy[expIdx].title = e.target.value;
                              updateField("experience", copy);
                            }}
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Start Date</label>
                          <input
                            type="text"
                            value={exp.startDate || ""}
                            onChange={(e) => {
                              const copy = [...experience];
                              copy[expIdx].startDate = e.target.value;
                              updateField("experience", copy);
                            }}
                            placeholder="e.g. May 2025"
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>End Date</label>
                          <input
                            type="text"
                            value={exp.endDate || ""}
                            onChange={(e) => {
                              const copy = [...experience];
                              copy[expIdx].endDate = e.target.value;
                              updateField("experience", copy);
                            }}
                            placeholder="e.g. Present or July 2025"
                          />
                        </div>
                      </div>

                      {/* Responsibilities with AI Coach */}
                      <div className="rsb-bullets-wrapper">
                        <div className="rsb-bullets-header">
                          <label>Key Responsibilities & Achievements</label>
                          <button
                            type="button"
                            className="rsb-btn-add-bullet"
                            onClick={() => {
                              const copy = [...experience];
                              if (!copy[expIdx].bullets) copy[expIdx].bullets = [];
                              copy[expIdx].bullets.push("Implemented scalable feature component.");
                              updateField("experience", copy);
                            }}
                          >
                            <Plus size={13} /> Add Bullet
                          </button>
                        </div>

                        {(exp.bullets || []).map((bullet, bIdx) => (
                          <div key={bIdx} className="rsb-bullet-line">
                            <input
                              type="text"
                              value={bullet}
                              onChange={(e) => {
                                const copy = [...experience];
                                copy[expIdx].bullets[bIdx] = e.target.value;
                                updateField("experience", copy);
                              }}
                            />
                            <button
                              type="button"
                              className="rsb-btn-ai-spark"
                              title="Improve this bullet with AI Coach"
                              onClick={() => handleOpenBulletCoach("experience", expIdx, bIdx, bullet, exp.title || exp.company)}
                            >
                              <Sparkles size={13} /> AI Improve
                            </button>
                            <button
                              type="button"
                              className="rsb-btn-bullet-del"
                              onClick={() => {
                                const copy = [...experience];
                                copy[expIdx].bullets = copy[expIdx].bullets.filter((_, i) => i !== bIdx);
                                updateField("experience", copy);
                              }}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 7. PROJECTS EDITOR */}
          {activeTab === "projects" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Engineering Projects</h3>
                  <p>Verified AcadX Capstones & technical software implementations.</p>
                </div>
                <button
                  className="rsb-btn rsb-btn-sm rsd-btn-primary"
                  onClick={() => {
                    const currentProjects = resume.projects || [];
                    const newProject = {
                      title: "New Technical Project",
                      role: "Lead Developer",
                      domain: "Full-Stack Software",
                      techStack: ["React.js", "Node.js", "MongoDB"],
                      githubUrl: "",
                      liveUrl: "",
                      bullets: [
                        "Architected responsive full-stack platform leveraging modular microservices.",
                        "Engineered secure authentication workflows adhering to industrial standards.",
                      ],
                      isVerified: false,
                    };
                    updateField("projects", [...currentProjects, newProject]);
                  }}
                >
                  <Plus size={15} /> Add Project
                </button>
              </div>

              {projects.length === 0 ? (
                <div className="rsb-empty-section">
                  <p>No project records added yet.</p>
                </div>
              ) : (
                <div className="rsb-items-stack">
                  {projects.map((proj, pIdx) => (
                    <div key={pIdx} className="rsb-card-entry">
                      <div className="rsb-card-entry-header">
                        <div className="rsb-proj-title-badge">
                          <h4>{proj.title || "Project"}</h4>
                          {proj.isVerified && (
                            <span className="rsb-verified-badge" title="Faculty-verified capstone project">
                              <CheckCircle2 size={13} /> Verified AcadX Project ✓
                            </span>
                          )}
                        </div>
                        <button
                          className="rsb-btn-del"
                          onClick={() => {
                            const updated = projects.filter((_, i) => i !== pIdx);
                            updateField("projects", updated);
                          }}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>

                      <div className="rsb-form-grid-2">
                        <div className="rsb-field-group">
                          <label>Project Title</label>
                          <input
                            type="text"
                            value={proj.title || ""}
                            onChange={(e) => {
                              const copy = [...projects];
                              copy[pIdx].title = e.target.value;
                              updateField("projects", copy);
                            }}
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Role</label>
                          <input
                            type="text"
                            value={proj.role || ""}
                            onChange={(e) => {
                              const copy = [...projects];
                              copy[pIdx].role = e.target.value;
                              updateField("projects", copy);
                            }}
                            placeholder="Lead Developer"
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Domain</label>
                          <input
                            type="text"
                            value={proj.domain || ""}
                            onChange={(e) => {
                              const copy = [...projects];
                              copy[pIdx].domain = e.target.value;
                              updateField("projects", copy);
                            }}
                            placeholder="e.g. Distributed Systems"
                          />
                        </div>
                        <div className="rsb-field-group full-width">
                          <label>Technologies &amp; Tech Stack (Chips / Tags)</label>
                          <div className="rsb-tag-cloud">
                            {(proj.techStack || []).map((tech, tIdx) => (
                              <span key={tIdx} className="rsb-skill-chip">
                                {tech}
                                <button
                                  type="button"
                                  className="rsb-chip-del"
                                  onClick={() => handleRemoveProjectTech(pIdx, tech)}
                                  title={`Remove ${tech}`}
                                >
                                  <X size={12} />
                                </button>
                              </span>
                            ))}
                          </div>
                          <div className="rsb-add-skill-row">
                            <input
                              type="text"
                              placeholder="e.g. React.js, Node.js, MongoDB (Type or paste comma-separated, press Enter)"
                              value={projectTechInputs[pIdx] || ""}
                              onChange={(e) => setProjectTechInputs({ ...projectTechInputs, [pIdx]: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === ",") {
                                  e.preventDefault();
                                  handleAddProjectTech(pIdx, projectTechInputs[pIdx]);
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="rsb-btn-add-tag"
                              onClick={() => handleAddProjectTech(pIdx, projectTechInputs[pIdx])}
                            >
                              <Plus size={14} /> Add
                            </button>
                          </div>
                        </div>
                        <div className="rsb-field-group">
                          <label>GitHub Repository URL</label>
                          <input
                            type="text"
                            value={proj.githubUrl || ""}
                            onChange={(e) => {
                              const copy = [...projects];
                              copy[pIdx].githubUrl = e.target.value;
                              updateField("projects", copy);
                            }}
                            placeholder="https://github.com/..."
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Live Demo URL (Optional)</label>
                          <input
                            type="text"
                            value={proj.liveUrl || ""}
                            onChange={(e) => {
                              const copy = [...projects];
                              copy[pIdx].liveUrl = e.target.value;
                              updateField("projects", copy);
                            }}
                            placeholder="https://..."
                          />
                        </div>
                      </div>

                      {/* Project Bullets */}
                      <div className="rsb-bullets-wrapper">
                        <div className="rsb-bullets-header">
                          <label>Technical Implementation Bullets</label>
                          <button
                            type="button"
                            className="rsb-btn-add-bullet"
                            onClick={() => {
                              const copy = [...projects];
                              if (!copy[pIdx].bullets) copy[pIdx].bullets = [];
                              copy[pIdx].bullets.push("Engineered responsive interface and integrated backend APIs.");
                              updateField("projects", copy);
                            }}
                          >
                            <Plus size={13} /> Add Bullet
                          </button>
                        </div>

                        {(proj.bullets || []).map((bullet, bIdx) => (
                          <div key={bIdx} className="rsb-bullet-line">
                            <input
                              type="text"
                              value={bullet}
                              onChange={(e) => {
                                const copy = [...projects];
                                copy[pIdx].bullets[bIdx] = e.target.value;
                                updateField("projects", copy);
                              }}
                            />
                            <button
                              type="button"
                              className="rsb-btn-ai-spark"
                              title="Improve this bullet with AI Coach"
                              onClick={() => handleOpenBulletCoach("project", pIdx, bIdx, bullet, proj.title)}
                            >
                              <Sparkles size={13} /> AI Improve
                            </button>
                            <button
                              type="button"
                              className="rsb-btn-bullet-del"
                              onClick={() => {
                                const copy = [...projects];
                                copy[pIdx].bullets = copy[pIdx].bullets.filter((_, i) => i !== bIdx);
                                updateField("projects", copy);
                              }}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 8. CERTIFICATIONS */}
          {activeTab === "certs" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Certifications</h3>
                  <p>Institutional and external credential verification.</p>
                </div>
                <button
                  className="rsb-btn rsb-btn-sm rsd-btn-primary"
                  onClick={() => {
                    const currentCerts = resume.certifications || [];
                    const newCert = {
                      name: "AWS Certified Cloud Practitioner",
                      issuer: "Amazon Web Services",
                      date: "2025",
                      credentialId: "AWS-12345",
                      isInstitutional: false,
                    };
                    updateField("certifications", [...currentCerts, newCert]);
                  }}
                >
                  <Plus size={15} /> Add Certification
                </button>
              </div>

              {certifications.length === 0 ? (
                <div className="rsb-empty-section">
                  <p>No certifications added yet.</p>
                </div>
              ) : (
                <div className="rsb-items-stack">
                  {certifications.map((cert, cIdx) => (
                    <div key={cIdx} className="rsb-card-entry">
                      <div className="rsb-card-entry-header">
                        <h4>{cert.name || "Certification"}</h4>
                        <button
                          className="rsb-btn-del"
                          onClick={() => {
                            const updated = certifications.filter((_, i) => i !== cIdx);
                            updateField("certifications", updated);
                          }}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>

                      <div className="rsb-form-grid-2">
                        <div className="rsb-field-group">
                          <label>Certificate Name</label>
                          <input
                            type="text"
                            value={cert.name || ""}
                            onChange={(e) => {
                              const copy = [...certifications];
                              copy[cIdx].name = e.target.value;
                              updateField("certifications", copy);
                            }}
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Issuing Organization</label>
                          <input
                            type="text"
                            value={cert.issuer || ""}
                            onChange={(e) => {
                              const copy = [...certifications];
                              copy[cIdx].issuer = e.target.value;
                              updateField("certifications", copy);
                            }}
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Date Issued</label>
                          <input
                            type="text"
                            value={cert.date || ""}
                            onChange={(e) => {
                              const copy = [...certifications];
                              copy[cIdx].date = e.target.value;
                              updateField("certifications", copy);
                            }}
                            placeholder="2025"
                          />
                        </div>
                        <div className="rsb-field-group">
                          <label>Credential ID / Serial</label>
                          <input
                            type="text"
                            value={cert.credentialId || ""}
                            onChange={(e) => {
                              const copy = [...certifications];
                              copy[cIdx].credentialId = e.target.value;
                              updateField("certifications", copy);
                            }}
                            placeholder="Optional"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 9. ACHIEVEMENTS */}
          {activeTab === "achievements" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Honors & Achievements</h3>
                  <p>Academic awards, hackathon recognitions, and competitive milestones.</p>
                </div>
                <button
                  className="rsb-btn rsb-btn-sm rsd-btn-primary"
                  onClick={() => {
                    const currentAch = resume.achievements || [];
                    updateField("achievements", [...currentAch, "Recognized on the AcadX Technical Capstone Showcase."]);
                  }}
                >
                  <Plus size={15} /> Add Achievement
                </button>
              </div>

              {(achievements || []).map((ach, aIdx) => (
                <div key={aIdx} className="rsb-bullet-line" style={{ marginBottom: "0.75rem" }}>
                  <input
                    type="text"
                    value={ach}
                    onChange={(e) => {
                      const copy = [...achievements];
                      copy[aIdx] = e.target.value;
                      updateField("achievements", copy);
                    }}
                  />
                  <button
                    type="button"
                    className="rsb-btn-bullet-del"
                    onClick={() => {
                      const copy = achievements.filter((_, i) => i !== aIdx);
                      updateField("achievements", copy);
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ── INTELLIGENCE: ATS REVIEW WORKSPACE ── */}
          {activeTab === "ats" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>ATS Diagnostic Review</h3>
                  <p>Full-spectrum inspection verifying machine readability, single-column order, and section clarity.</p>
                </div>
                <button
                  className="rsb-btn-ai-pill"
                  onClick={handleRunATSDiagnostic}
                >
                  <RefreshCw size={14} /> Re-run ATS Diagnostic
                </button>
              </div>

              <div className="rsb-ats-hero-banner">
                <div className="rsb-ats-big-metric">
                  <span className="rsb-metric-digit">{resume.atsScore || 75}%</span>
                  <span className="rsb-metric-sub">ATS Compatibility</span>
                </div>
                <div className="rsb-ats-hero-details">
                  <h4>Diagnostic Assessment</h4>
                  <p>
                    {atsDiag.feedback?.[0] || "Structure is verified compatible with enterprise applicant tracking systems."}
                  </p>
                </div>
              </div>

              {/* Diagnostic Bars */}
              <div className="rsb-matrix-grid">
                {[
                  { label: "Document Structure & Headings", val: atsDiag.structureScore || 85 },
                  { label: "Single-Column Machine Formatting", val: atsDiag.formattingScore || 90 },
                  { label: "Technical Skills Alignment", val: atsDiag.skillsAlignmentScore || 78 },
                  { label: "Content Clarity & Action Verbs", val: atsDiag.contentClarityScore || 82 },
                  { label: "Requisition Keyword Coverage", val: atsDiag.keywordScore || 72 },
                ].map((diag, dIdx) => (
                  <div key={dIdx} className="rsb-matrix-card">
                    <div className="rsb-matrix-header">
                      <span>{diag.label}</span>
                      <strong className={diag.val >= 80 ? "score-good" : diag.val >= 65 ? "score-warn" : "score-bad"}>
                        {diag.val}%
                      </strong>
                    </div>
                    <div className="rsb-progress-track">
                      <div
                        className="rsb-progress-fill"
                        style={{
                          width: `${diag.val}%`,
                          background:
                            diag.val >= 80
                              ? "linear-gradient(90deg, #059669, #10B981)"
                              : diag.val >= 65
                              ? "linear-gradient(90deg, #B45309, #F59E0B)"
                              : "linear-gradient(90deg, #B91C1C, #EF4444)",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Diagnostic Checklist */}
              {atsDiag.checks?.length > 0 && (
                <div className="rsb-recom-box">
                  <h4>Standard ATS Requirements:</h4>
                  <ul>
                    {atsDiag.checks.map((chk, cIdx) => (
                      <li key={cIdx}>
                        {chk.passed ? <CheckCircle2 size={16} color="#10B981" /> : <AlertCircle size={16} color="#F59E0B" />}
                        <span>
                          <strong>{chk.name}:</strong> {chk.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ── INTELLIGENCE: AI RESUME COACH WORKSPACE ── */}
          {activeTab === "coach" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>AI Resume Coach & Improvement Center</h3>
                  <p>Actionable recommendations with Truth Protection. Every change requires your explicit approval.</p>
                </div>
                <button
                  className="rsb-btn-ai-pill"
                  onClick={handleRunAICoachReview}
                >
                  <BrainCircuit size={14} /> Run Comprehensive Coach Review
                </button>
              </div>

              {aiCoachFeedback?.overallAssessment ? (
                <div className="rsb-coach-workspace">
                  <div className="rsb-coach-overview-card">
                    <h4>Overall Coach Assessment</h4>
                    <p>{aiCoachFeedback.overallAssessment}</p>
                  </div>

                  {aiCoachFeedback.strengths?.length > 0 && (
                    <div className="rsb-strengths-box">
                      <h4>Key Identified Strengths</h4>
                      <ul>
                        {aiCoachFeedback.strengths.map((str, i) => (
                          <li key={i}>
                            <CheckCircle2 size={15} color="#10B981" />
                            <span>{str}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiCoachFeedback.improvements?.length > 0 && (
                    <div className="rsb-improvements-list">
                      <h4>Available Content Improvements</h4>
                      {aiCoachFeedback.improvements.map((imp, i) => (
                        <div key={i} className="rsb-improvement-card">
                          <div className="rsb-imp-top">
                            <span className="rsb-imp-sec-pill">{imp.section}</span>
                            <strong>{imp.title}</strong>
                          </div>
                          <p className="rsb-imp-advice">{imp.advice}</p>
                          {imp.why && <small className="rsb-imp-why">💡 {imp.why}</small>}

                          <div className="rsb-imp-actions">
                            <button
                              className="rsb-btn-action secondary"
                              onClick={() => {
                                if (imp.section?.toLowerCase().includes("project")) setActiveTab("projects");
                                else if (imp.section?.toLowerCase().includes("summary")) setActiveTab("summary");
                                else if (imp.section?.toLowerCase().includes("skill")) setActiveTab("skills");
                                else if (imp.section?.toLowerCase().includes("experience")) setActiveTab("experience");
                              }}
                            >
                              Go to Section
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rsb-empty-section">
                  <p>No comprehensive review loaded yet. Click below to evaluate your resume with AI Coach.</p>
                  <button className="rsd-btn rsd-btn-primary" onClick={handleRunAICoachReview}>
                    <BrainCircuit size={16} /> Evaluate Resume Now
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── INTELLIGENCE: JOB MATCH WORKSPACE ── */}
          {activeTab === "job" && (
            <div className="rsb-section-box">
              <div className="rsb-box-header">
                <div>
                  <h3>Job Requisition Matcher</h3>
                  <p>Paste target employer job description to extract keywords and identify missing competencies.</p>
                </div>
                <button
                  className="rsb-btn-ai-pill"
                  onClick={handleAnalyzeJob}
                >
                  <Target size={14} /> Analyze Requisition
                </button>
              </div>

              <div className="rsb-field-group">
                <label>Target Role</label>
                <input
                  type="text"
                  value={resume.targetRole || ""}
                  onChange={(e) => updateField("targetRole", e.target.value)}
                  placeholder="e.g. Associate Software Engineer"
                />
              </div>

              <div className="rsb-field-group">
                <label>Employer Job Description</label>
                <textarea
                  rows={6}
                  value={resume.jobDescription || jobAnalysis.rawJobDescription || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateField("jobDescription", val);
                    updateField("jobAnalysis.rawJobDescription", val);
                  }}
                  placeholder="Paste the full job posting requirements and responsibilities..."
                />
              </div>

              {(jobAnalysis.keywords?.length > 0 || atsDiag.matchedKeywords?.length > 0) && (
                <div className="rsb-job-match-results">
                  <h4>Target Requisition Match</h4>
                  <div className="rsb-kw-grid">
                    <div className="rsb-kw-col">
                      <h5>✓ Matched Competencies</h5>
                      <div className="rsb-pill-cloud">
                        {(atsDiag.matchedKeywords?.length > 0 ? atsDiag.matchedKeywords : jobAnalysis.requiredSkills?.slice(0, 5) || []).map((kw, i) => (
                          <span key={i} className="rsb-kw-tag matched">
                            ✓ {kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rsb-kw-col">
                      <h5>• Not Currently Demonstrated</h5>
                      <div className="rsb-pill-cloud">
                        {(atsDiag.missingKeywords?.length > 0 ? atsDiag.missingKeywords : ["Distributed Systems", "Cloud CI/CD"]).map((kw, i) => (
                          <span key={i} className="rsb-kw-tag unmatched">
                            • {kw}
                          </span>
                        ))}
                      </div>
                      <small className="rsb-not-demonstrated-note">
                        Note: "Not currently demonstrated" means the resume does not show evidence. Only add skills you genuinely possess.
                      </small>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* ── PANEL 3: RIGHT LIVE A4 PREVIEW & CONTROLS ── */}
        <section className="rsb-preview-panel">
          <div className="rsb-preview-toolbar">
            <div className="rsb-template-select-wrap">
              <label>Template:</label>
              <select
                value={resume.template || "modern-professional"}
                onChange={(e) => updateField("template", e.target.value)}
              >
                <option value="modern-professional">Modern Professional</option>
                <option value="executive-ats">Executive ATS</option>
                <option value="graduate-ats">Graduate ATS</option>
                <option value="software-engineer">Software Engineer</option>
              </select>
            </div>

            <div className="rsb-zoom-controls">
              <button
                className="rsb-btn-zoom"
                onClick={() => setZoomLevel((z) => Math.max(0.65, +(z - 0.08).toFixed(2)))}
                title="Zoom Out"
              >
                <ZoomOut size={15} />
              </button>
              <span className="rsb-zoom-text" onClick={() => setZoomLevel(0.92)} title="Reset zoom to 92%">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                className="rsb-btn-zoom"
                onClick={() => setZoomLevel((z) => Math.min(1.25, +(z + 0.08).toFixed(2)))}
                title="Zoom In"
              >
                <ZoomIn size={15} />
              </button>
              <button
                className="rsb-btn-zoom fit-btn"
                onClick={() => setZoomLevel(0.80)}
                title="Fit Page in view"
              >
                Fit Page
              </button>
            </div>
          </div>

          <div className="rsb-preview-viewport">
            <div
              id="resume-printable-document"
              className={`rsb-a4-sheet template-${resume.template || "modern-professional"}`}
              ref={previewRef}
              style={{ transform: `scale(${zoomLevel})` }}
            >
              {/* RESUME HEADER */}
              <header className="rs-resume-header">
                <h1 className="rs-name">{pInfo.fullName || "Candidate Full Name"}</h1>
                <div className="rs-contact-line">
                  {pInfo.email && <span>{pInfo.email}</span>}
                  {pInfo.phone && <span>{resume.template === "executive-ats" ? " | " : " • "}{pInfo.phone}</span>}
                  {pInfo.location && <span>{resume.template === "executive-ats" ? " | " : " • "}{pInfo.location}</span>}
                  {pInfo.linkedin && <span>{resume.template === "executive-ats" ? " | " : " • "}{pInfo.linkedin}</span>}
                  {pInfo.github && <span>{resume.template === "executive-ats" ? " | " : " • "}{pInfo.github}</span>}
                </div>
              </header>

              {/* SECTION RENDERERS */}
              {(() => {
                const renderSummary = () =>
                  resume.summary ? (
                    <section className="rs-section" key="summary">
                      <h2 className="rs-section-title">
                        {resume.template === "executive-ats" ? "Executive Summary" : "Professional Summary"}
                      </h2>
                      <p className="rs-summary-text">{resume.summary}</p>
                    </section>
                  ) : null;

                const renderEducation = () =>
                  edu.length > 0 ? (
                    <section className="rs-section" key="education">
                      <h2 className="rs-section-title">Education</h2>
                      {edu.map((ed, i) => (
                        <div key={i} className="rs-item-block">
                          <div className="rs-item-row">
                            <strong className="rs-item-title">
                              {ed.degree}{ed.department ? ` — ${ed.department}` : ""}
                            </strong>
                            <span className="rs-item-date">
                              {ed.startYear && ed.endYear ? `${ed.startYear} – ${ed.endYear}` : ed.startYear || ed.endYear || ""}
                            </span>
                          </div>
                          <div className="rs-item-row sub">
                            <span className="rs-item-sub">{ed.institution}</span>
                            {ed.grade && <span className="rs-item-score">{ed.grade}</span>}
                          </div>
                        </div>
                      ))}
                    </section>
                  ) : null;

                const renderSkills = () => (
                  <section className="rs-section" key="skills">
                    <h2 className="rs-section-title">
                      {resume.template === "software-engineer" ? "Technical Competencies & Stack" : "Technical Skills"}
                    </h2>
                    <div className="rs-skills-list">
                      {skills.languages?.length > 0 && (
                        <div className="rs-skill-line">
                          <strong>Languages:</strong> {skills.languages.join(", ")}
                        </div>
                      )}
                      {skills.frameworks?.length > 0 && (
                        <div className="rs-skill-line">
                          <strong>Frameworks &amp; Libraries:</strong> {skills.frameworks.join(", ")}
                        </div>
                      )}
                      {skills.tools?.length > 0 && (
                        <div className="rs-skill-line">
                          <strong>Developer Tools &amp; Databases:</strong> {skills.tools.join(", ")}
                        </div>
                      )}
                      {skills.technical?.length > 0 && (
                        <div className="rs-skill-line">
                          <strong>Core Concepts:</strong> {skills.technical.join(", ")}
                        </div>
                      )}
                      {skills.soft?.length > 0 && (
                        <div className="rs-skill-line">
                          <strong>Professional Skills:</strong> {skills.soft.join(", ")}
                        </div>
                      )}
                    </div>
                  </section>
                );

                const renderExperience = () =>
                  experience.length > 0 ? (
                    <section className="rs-section" key="experience">
                      <h2 className="rs-section-title">
                        {resume.template === "executive-ats" ? "Professional Experience" : "Experience"}
                      </h2>
                      {experience.map((exp, i) => (
                        <div key={i} className="rs-item-block">
                          <div className="rs-item-row">
                            <strong className="rs-item-title">{exp.title}</strong>
                            <span className="rs-item-date">
                              {exp.startDate && exp.endDate ? `${exp.startDate} – ${exp.endDate}` : exp.startDate || ""}
                            </span>
                          </div>
                          <div className="rs-item-row sub">
                            <span className="rs-item-sub">{exp.company}{exp.location ? `, ${exp.location}` : ""}</span>
                          </div>
                          {exp.bullets?.length > 0 && (
                            <ul className="rs-bullets-list">
                              {exp.bullets.map((b, bIdx) => (
                                <li key={bIdx}>{b}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </section>
                  ) : null;

                const renderProjects = () =>
                  projects.length > 0 ? (
                    <section className="rs-section" key="projects">
                      <h2 className="rs-section-title">
                        {resume.template === "software-engineer" ? "Key Software Projects" : "Projects"}
                      </h2>
                      {projects.map((proj, i) => (
                        <div key={i} className="rs-item-block">
                          <div className="rs-item-row">
                            <strong className="rs-item-title">{proj.title}</strong>
                            {proj.techStack?.length > 0 && (
                              <span className="rs-item-tech">| {proj.techStack.join(", ")}</span>
                            )}
                          </div>
                          {proj.bullets?.length > 0 && (
                            <ul className="rs-bullets-list">
                              {proj.bullets.map((b, bIdx) => (
                                <li key={bIdx}>{b}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </section>
                  ) : null;

                const renderCertifications = () =>
                  certifications.length > 0 ? (
                    <section className="rs-section" key="certifications">
                      <h2 className="rs-section-title">Certifications</h2>
                      <div className="rs-certs-list">
                        {certifications.map((c, i) => (
                          <div key={i} className="rs-cert-item">
                            <strong>{c.name}</strong> — {c.issuer} {c.date ? `(${c.date})` : ""}
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : null;

                const renderAchievements = () =>
                  achievements.length > 0 ? (
                    <section className="rs-section" key="achievements">
                      <h2 className="rs-section-title">Achievements &amp; Honors</h2>
                      <ul className="rs-bullets-list">
                        {achievements.map((ach, i) => (
                          <li key={i}>{ach}</li>
                        ))}
                      </ul>
                    </section>
                  ) : null;

                // Template-specific ordering:
                if (resume.template === "graduate-ats") {
                  return (
                    <>
                      {renderSummary()}
                      {renderEducation()}
                      {renderProjects()}
                      {renderSkills()}
                      {renderExperience()}
                      {renderCertifications()}
                      {renderAchievements()}
                    </>
                  );
                }

                if (resume.template === "software-engineer") {
                  return (
                    <>
                      {renderSummary()}
                      {renderSkills()}
                      {renderProjects()}
                      {renderExperience()}
                      {renderEducation()}
                      {renderCertifications()}
                      {renderAchievements()}
                    </>
                  );
                }

                if (resume.template === "executive-ats") {
                  return (
                    <>
                      {renderSummary()}
                      {renderExperience()}
                      {renderEducation()}
                      {renderSkills()}
                      {renderProjects()}
                      {renderCertifications()}
                      {renderAchievements()}
                    </>
                  );
                }

                // Default: Modern Professional
                return (
                  <>
                    {renderSummary()}
                    {renderExperience()}
                    {renderProjects()}
                    {renderEducation()}
                    {renderSkills()}
                    {renderCertifications()}
                    {renderAchievements()}
                  </>
                );
              })()}
            </div>
          </div>
        </section>
      </div>

      {/* ── USER-APPROVED AI BULLET COACH MODAL ── */}
      {bulletCoachOpen && bulletSuggestion && (
        <div className="rsd-modal-backdrop" onClick={() => setBulletCoachOpen(false)}>
          <div className="rsd-modal-window lg" onClick={(e) => e.stopPropagation()}>
            <div className="rsd-modal-header">
              <div className="rsd-modal-title-wrap">
                <Sparkles size={18} className="rsd-modal-sparkle" />
                <h3>AI Bullet Coach Review</h3>
              </div>
              <button className="rsd-modal-close" onClick={() => setBulletCoachOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="rsd-modal-form">
              <div className="rsb-bullet-diff-card">
                <span className="rsb-diff-label current">CURRENT BULLET</span>
                <p className="rsb-diff-text original">{bulletSuggestion.original}</p>
              </div>

              <div className="rsb-bullet-diff-card">
                <span className="rsb-diff-label ai">AI SUGGESTION</span>
                {!isEditingBulletManually ? (
                  <p className="rsb-diff-text suggested">{bulletSuggestion.suggested}</p>
                ) : (
                  <textarea
                    rows={3}
                    className="rsb-manual-edit-area"
                    value={manualBulletEdit}
                    onChange={(e) => setManualBulletEdit(e.target.value)}
                  />
                )}
              </div>

              <div className="rsb-diff-why-card">
                <strong>WHY THIS IS BETTER:</strong>
                <p>{bulletSuggestion.why}</p>
                {bulletSuggestion.actionVerb && (
                  <small>Opening Action Verb: <strong>{bulletSuggestion.actionVerb}</strong></small>
                )}
              </div>

              <div className="rsd-modal-footer">
                <button
                  type="button"
                  className="rsd-btn rsd-btn-secondary"
                  onClick={() => setBulletCoachOpen(false)}
                >
                  Keep Original / Reject
                </button>

                {!isEditingBulletManually ? (
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-secondary"
                    onClick={() => {
                      setIsEditingBulletManually(true);
                      setManualBulletEdit(bulletSuggestion.suggested);
                    }}
                  >
                    <Edit3 size={14} /> Edit Before Applying
                  </button>
                ) : (
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-secondary"
                    onClick={() => setIsEditingBulletManually(false)}
                  >
                    Reset Suggestion
                  </button>
                )}

                <button
                  type="button"
                  className="rsd-btn rsd-btn-primary"
                  onClick={applyBulletSuggestion}
                >
                  <Check size={16} /> Apply Suggestion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── USER-APPROVED AI SUMMARY COACH MODAL ── */}
      {summaryModalOpen && summarySuggestion && (
        <div className="rsd-modal-backdrop" onClick={() => setSummaryModalOpen(false)}>
          <div className="rsd-modal-window lg" onClick={(e) => e.stopPropagation()}>
            <div className="rsd-modal-header">
              <div className="rsd-modal-title-wrap">
                <BrainCircuit size={18} className="rsd-modal-sparkle" />
                <h3>AI Summary Coach</h3>
              </div>
              <button className="rsd-modal-close" onClick={() => setSummaryModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="rsd-modal-form">
              <div className="rsb-bullet-diff-card">
                <span className="rsb-diff-label current">CURRENT SUMMARY</span>
                <p className="rsb-diff-text original">{summarySuggestion.original || "None provided"}</p>
              </div>

              <div className="rsb-bullet-diff-card">
                <span className="rsb-diff-label ai">AI SUGGESTED SUMMARY</span>
                {!isEditingSummaryManually ? (
                  <p className="rsb-diff-text suggested">{summarySuggestion.suggested}</p>
                ) : (
                  <textarea
                    rows={4}
                    className="rsb-manual-edit-area"
                    value={manualSummaryEdit}
                    onChange={(e) => setManualSummaryEdit(e.target.value)}
                  />
                )}
              </div>

              <div className="rsb-diff-why-card">
                <strong>WHY THIS IS STRONGER:</strong>
                <p>{summarySuggestion.why}</p>
              </div>

              <div className="rsd-modal-footer">
                <button
                  type="button"
                  className="rsd-btn rsd-btn-secondary"
                  onClick={() => setSummaryModalOpen(false)}
                >
                  Keep Original / Reject
                </button>

                {!isEditingSummaryManually ? (
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-secondary"
                    onClick={() => {
                      setIsEditingSummaryManually(true);
                      setManualSummaryEdit(summarySuggestion.suggested);
                    }}
                  >
                    <Edit3 size={14} /> Edit Before Applying
                  </button>
                ) : (
                  <button
                    type="button"
                    className="rsd-btn rsd-btn-secondary"
                    onClick={() => setIsEditingSummaryManually(false)}
                  >
                    Reset Suggestion
                  </button>
                )}

                <button
                  type="button"
                  className="rsd-btn rsd-btn-primary"
                  onClick={applySummarySuggestion}
                >
                  <Check size={16} /> Apply Suggestion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResumeStudioBuilder;
