// src/services/ats.service.js
export const checkATSScore = async (portfolio = {}) => {
  let score = 20; // Base score
  const feedback = [];

  const projects = Array.isArray(portfolio.projectsSummary)
    ? portfolio.projectsSummary
    : Array.isArray(portfolio.projects)
    ? portfolio.projects
    : [];

  const completed = projects.filter((p) => p.status?.toLowerCase() === "completed").length;
  if (completed >= 2) {
    score += 30;
    feedback.push("✅ Strong Project Completion: Having multiple completed projects is excellent for ATS ranking.");
  } else if (completed >= 1) {
    score += 20;
    feedback.push("✅ Verified Capstone Project: Having a completed verified project significantly boosts recruiter ranking.");
  } else {
    feedback.push("💡 Resume Guide: Convert 'In Progress' projects to 'Completed'. Recruiters prioritize finished outcomes.");
  }

  const skills = Array.isArray(portfolio.skills) ? portfolio.skills : [];
  if (skills.length >= 6) {
    score += 25;
    feedback.push("✅ High Keyword Density: Your skill cloud contains high-value industry keywords.");
  } else {
    feedback.push("💡 Resume Guide: Add more specific framework keywords (e.g., Node.js, React, MongoDB) to pass automated filters.");
  }

  const about = typeof portfolio.about === "string" ? portfolio.about : "";
  if (about.length >= 80) {
    score += 25;
    feedback.push("✅ Narrative Depth: Your professional summary is detailed enough to be indexed well.");
  } else {
    feedback.push("💡 Resume Guide: Elaborate on your 'About Me'. Mention specific tools you used to solve problems.");
  }

  return { score: Math.min(score, 100), feedback };
};