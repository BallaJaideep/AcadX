import api from "./client";

/**
 * Student submits final project deliverables (PPT & PDF)
 * POST /api/final-submission/submit/:projectId
 */
export const submitFinalSubmission = async (projectId, formData) => {
  const res = await api.post(`/final-submission/submit/${projectId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

/**
 * Get final submission and evaluation by project ID
 * GET /api/final-submission/project/:projectId
 */
export const getFinalSubmission = async (projectId) => {
  const res = await api.get(`/final-submission/project/${projectId}`);
  return res.data;
};

/**
 * Faculty/Mentor reviews and grades final submission
 * PATCH /api/final-submission/review/:submissionId
 */
export const reviewFinalSubmission = async (submissionId, payload) => {
  const res = await api.patch(
    `/final-submission/review/${submissionId}`,
    payload
  );
  return res.data;
};

