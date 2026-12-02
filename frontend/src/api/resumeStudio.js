import api from "./client";

/**
 * AcadX Resume Studio API Client
 */

// Fetch all student resumes
export const getMyResumes = async () => {
  const res = await api.get("/resume-studio/my");
  return res.data.resumes || [];
};

// Fetch specific resume details by ID
export const getResumeById = async (id) => {
  const res = await api.get(`/resume-studio/${id}`);
  return res.data.resume;
};

// Initialize / Create a new resume prefilled from AcadX
export const createResume = async (payload) => {
  const res = await api.post("/resume-studio", payload);
  return res.data.resume;
};

// Update resume (Autosave / manual save)
export const updateResume = async (id, payload) => {
  const res = await api.put(`/resume-studio/${id}`, payload);
  return res.data.resume;
};

// Duplicate resume for tailoring to a specific job role
export const duplicateResume = async (id, targetRole) => {
  const res = await api.post(`/resume-studio/${id}/duplicate`, { targetRole });
  return res.data.resume;
};

// Delete resume
export const deleteResume = async (id) => {
  const res = await api.delete(`/resume-studio/${id}`);
  return res.data;
};

// Analyze target job description via AI
export const analyzeJobDescription = async (id, jobDescription) => {
  const payload = typeof jobDescription === "object" ? jobDescription : { jobDescription };
  const res = await api.post(`/resume-studio/${id}/analyze-job`, payload);
  return res.data;
};

// Run AI Resume Coach (bullet improvement, summary, or full review)
export const runAICoach = async (id, payload) => {
  const res = await api.post(`/resume-studio/${id}/ai-coach`, payload);
  return res.data;
};

// Dedicated Helper: Improve Bullet Point (for Projects or Experience)
export const improveBulletPoint = async (
  id,
  currentBullet,
  contextText = "",
  contextType = "project"
) => {
  const payload = {
    action: "improve-bullet",
    currentBullet,
    contextType,
    projectContext: contextType === "project" ? contextText : "",
    experienceContext: contextType === "experience" ? contextText : "",
  };
  const res = await api.post(`/resume-studio/${id}/ai-coach`, payload);
  return res.data.result;
};

// Dedicated Helper: Generate Summary Coach
export const generateSummaryCoach = async (id) => {
  const res = await api.post(`/resume-studio/${id}/ai-coach`, {
    action: "summary",
  });
  return res.data.result;
};

// Run ATS Compatibility Diagnostic & Job Match
export const runATSAnalysis = async (id) => {
  const res = await api.post(`/resume-studio/${id}/ats-diagnostic`);
  return res.data;
};

// Analyze Existing Resume (File Upload or Raw Text Paste)
export const analyzeExistingResume = async (data) => {
  const res = await api.post("/resume-studio/analyze-existing", data);
  return res.data;
};

// Import Existing Resume into Resume Studio workspace
export const importExistingResume = async (payload) => {
  const res = await api.post("/resume-studio/import-existing", payload);
  return res.data.resume;
};

// Download authentic vector ATS A4 PDF directly
export const downloadResumePDF = async (id, resumeData = null, customFilename = null) => {
  const payload = resumeData ? { resumeData } : {};
  const res = await api.post(`/resume-studio/${id}/export-pdf`, payload, {
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "application/pdf" });
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;

  const fallbackName = customFilename || "AcadX_ATS_Resume.pdf";
  link.setAttribute("download", fallbackName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(downloadUrl);
  return true;
};


