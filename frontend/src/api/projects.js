// frontend/src/api/projects.js
import api from "./client";

/**
 * Submit project proposal to AI Project Review Agent
 * POST /api/projects/:id/submit-for-review
 */
export const submitProjectForReview = async (projectId) => {
  const response = await api.post(`/projects/${projectId}/submit-for-review`);
  return response.data;
};

/**
 * Get latest AI review for project
 * GET /api/projects/:id/ai-review
 */
export const getProjectAiReview = async (projectId) => {
  const response = await api.get(`/projects/${projectId}/ai-review`);
  return response.data;
};

/**
 * Get review version history for project
 * GET /api/projects/:id/ai-review/history
 */
export const getProjectAiReviewHistory = async (projectId) => {
  const response = await api.get(`/projects/${projectId}/ai-review/history`);
  return response.data;
};

/**
 * Fetch all projects for logged-in student
 * GET /api/projects/my
 */
export const getMyProjects = async () => {
  const response = await api.get("/projects/my");
  return response.data;
};

/**
 * Fetch single project by ID
 * GET /api/projects/:id
 */
export const getProjectById = async (projectId) => {
  const response = await api.get(`/projects/${projectId}`);
  return response.data;
};

/**
 * Trigger on-demand AI Progress Review
 * POST /api/projects/:id/progress-review
 */
export const triggerProjectProgressReview = async (projectId, options = {}) => {
  const response = await api.post(`/projects/${projectId}/progress-review`, options);
  return response.data;
};

/**
 * Get latest AI Progress Review
 * GET /api/projects/:id/progress-review
 */
export const getLatestProgressReview = async (projectId) => {
  const response = await api.get(`/projects/${projectId}/progress-review`);
  return response.data;
};

/**
 * Get AI Progress Review history
 * GET /api/projects/:id/progress-review/history
 */
export const getProgressReviewHistory = async (projectId) => {
  const response = await api.get(`/projects/${projectId}/progress-review/history`);
  return response.data;
};

/**
 * Add official Faculty Intervention / guidance / blocker note
 * POST /api/projects/:id/interventions
 */
export const addFacultyIntervention = async (projectId, interventionData) => {
  const response = await api.post(`/projects/${projectId}/interventions`, interventionData);
  return response.data;
};

