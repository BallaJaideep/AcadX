import { generateGeminiContent, hasGeminiKey } from "../config/gemini.js";

/**
 * Generate specific project details based on student choices
 * @param {Object} params - { domain, techStack, semester, projectType, department }
 */
export const generateProjectDetails = async (params) => {
  const { domain, techStack, semester, projectType, department, suggestionSteps, currentProblemStatement, description } = params;
  const studentDescription = (currentProblemStatement || description || "").trim();

  if (!hasGeminiKey) {
    console.warn("⚠️ GEMINI_API_KEY missing → AI Project Details fallback triggered");
    return getFallbackDetails(params);
  }

  try {
    const timestamp = new Date().toISOString();
    const prompt = `
You are a Principal Enterprise Systems Architect and Senior University Project Supervisor. 
Synthesize an EXHAUSTIVE, high-density, production-grade technical project specification.

${studentDescription ? `
STUDENT'S CORE DESCRIPTION & PROBLEM FOUNDATION:
"""
${studentDescription.substring(0, 4000)}
"""

MANDATORY SYNTHESIS DIRECTIVE:
The student has provided their own project description and technical problem statement above. 
You MUST anchor the entire generated proposal directly on this description:
1. Elevate and expand their description into an exhaustive, rigorous, multi-paragraph Problem Statement (500+ words) that deepens their architectural vision, addresses latency/throughput/security bottlenecks, and details legacy inefficiencies.
2. Derive concrete, quantifiable Technical Objectives directly aligned with the features described.
3. Define Deliverable Specifications & Outcome that directly realize the product they described.
` : `
DOMAIN CONTEXT:
Synthesize an innovative, highly specific enterprise-grade engineering proposal for the ${domain} domain in the ${department} department.
`}
${suggestionSteps ? `
FACULTY / MENTOR REVISION SUGGESTIONS & NEXT STEPS:
"""
${suggestionSteps.trim()}
"""

MANDATORY REVISION INTEGRATION:
The student is revising their proposal to address these specific suggestion steps. You MUST explicitly integrate, resolve, and detail these exact implementation steps inside the "problemStatement", "objective", and "outcome".
` : ""}

PARAMETERS:
- Domain: ${domain}
- Tech Stack: ${Array.isArray(techStack) ? techStack.join(", ") : techStack}
- Semester: ${semester}
- Project Type: ${projectType}
- Department: ${department}
- Reference Time: ${timestamp}

INDUSTRIAL QUALITY STANDARDS:
- TITLE: Must be a professional enterprise-grade name.
- PROBLEM STATEMENT: An exhaustive, multi-paragraph (500+ words) deep-dive into industrial inefficiencies, architectural vacuums, and concrete technical solutions.
- OBJECTIVES: 3-5 strategic quantifiable technical goals.
- OUTCOME: Production-ready deliverable specifications including UI/UX fidelity, performance KPIs (latency, throughput), and deployment architecture.
- BUDGET: Itemized, realistic financial breakdown in USD (Cloud Infrastructure, API quotas, DevOps tools, engineering man-hours).

RETURN ONLY A VALID JSON OBJECT (No markdown outside the JSON, no extra commentary):
{
  "title": "Industrial Enterprise Name",
  "problemStatement": "Exhaustive technical analysis (500+ words)...",
  "objective": "1. Strategic quantifiable technical goal... 2. Scalability objective... 3. Reliability objective...",
  "outcome": "Comprehensive deliverable specifications and performance KPIs...",
  "budget": "Accurate financial and resource breakdown with specific numbers..."
}
`;

    const text = await generateGeminiContent(prompt, {
      modelConfig: {
        generationConfig: {
          temperature: 0.45,
          topP: 0.9,
          topK: 40,
          maxOutputTokens: 3500,
        }
      }
    });

    const cleanedText = text.replace(/```json/gi, "").replace(/```/g, "").trim();
    const match = cleanedText.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("Invalid Gemini response format");
    }

    const aiData = JSON.parse(match[0]);

    // ABSOLUTE DATA INTEGRITY: Ensure all fields are valid strings for Mongoose
    const sanitized = {
      title: String(aiData.title || `${domain} Enterprise Solution`),
      problemStatement: String(aiData.problemStatement || studentDescription || ""),
      objective: String(aiData.objective || "1. Deliver production-ready architecture. 2. Implement automated validation."),
      outcome: String(aiData.outcome || "Production-ready deployable deliverable with 99.9% uptime and zero-trust verification."),
      budget: String(aiData.budget || "$6,500 Total: $2,000 (Cloud Hosting), $1,500 (APIs), $3,000 (Engineering Effort)")
    };

    Object.keys(sanitized).forEach(key => {
      if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
        sanitized[key] = JSON.stringify(sanitized[key], null, 2);
      }
    });

    return sanitized;

  } catch (error) {
    console.error("❌ Gemini API Error (Project Details):", error.message);
    
    // High-fidelity fallback incorporating student inputs and description
    const techList = Array.isArray(techStack) && techStack.length > 0 ? techStack.join(", ") : "Modern Distributed Technologies";
    const primaryTech = Array.isArray(techStack) && techStack.length > 0 ? techStack[0] : "Cloud";
    const userDesc = studentDescription;

    const uniqueTitle = `${domain.charAt(0).toUpperCase() + domain.slice(1)} Autonomous ${primaryTech} Architecture`;
    let uniqueProblem = userDesc
      ? `${userDesc}\n\n[INDUSTRIAL ARCHITECTURAL ANALYSIS]: Within the ${domain} sector, enterprise implementations require high-throughput integration of ${techList}. This project systematically addresses the latency bottlenecks, distributed state management, and real-time synchronization requirements inherent in ${department} standards. By deploying an industrial-grade ${primaryTech} pipeline, it eliminates legacy fragmentation observed in ${projectType} scale environments.`
      : `INDUSTRIAL TECHNICAL ANALYSIS: The ${domain} sector is currently experiencing an architectural vacuum in the implementation of ${techList} solutions. This project addresses the specific scalability bottlenecks and real-time data ingestion latencies inherent in ${department} standards. By leveraging a high-fidelity ${primaryTech} architecture, we establish a robust synchronization layer that eliminates the legacy fragmentation typically observed in ${projectType} scale deployments.`;

    if (suggestionSteps) {
      uniqueProblem += `\n\n[ADDRESSED SUGGESTIONS & REVISED IMPLEMENTATION STEPS]:\n${suggestionSteps.trim()}`;
    }

    const uniqueObjective = `1. Engineer a production-grade ${domain} synchronization engine using ${techList}.\n2. Optimize deployment architecture for sub-500ms industrial response latency.\n3. Establish verified ${department} quality and security compliance standards.`;
    const uniqueOutcome = `A high-fidelity ${projectType} deliverable featuring 99.9% architectural uptime, comprehensive ${primaryTech} deployment manifests, and a verified industrial performance record.`;
    
    return {
      title: uniqueTitle,
      problemStatement: uniqueProblem,
      objective: uniqueObjective,
      outcome: uniqueOutcome,
      budget: "$8,500 Total Breakdown: $2,500 (Enterprise Cloud Infrastructure), $1,200 (Premium API Quotas), $4,800 (Senior Engineering Man-hours - 120 hrs @ $40/hr)"
    };
  }
};

/**
 * Generate project ideas based on student preferences
 * @param {Object} params - { degree, department, semester, skills, interestArea }
 */
export const generateProjectIdeas = async (params) => {
  if (!hasGeminiKey) {
    console.warn("⚠️ GEMINI_API_KEY missing → AI Project Ideas fallback triggered");
    return getFallbackIdeas(params.department);
  }

  const { degree, department, semester, skills, interestArea } = params;

  try {
    const prompt = `
You are a Senior Academic Project Supervisor for a university. 
Your goal is to suggest 3-5 high-quality, feasible, and academically sound project ideas for a student.

STUDENT PROFILE:
- Degree: ${degree}
- Department: ${department}
- Semester: ${semester}
- Skills: ${Array.isArray(skills) ? skills.join(", ") : skills}
- Interest Area: ${interestArea}

RULES:
- Ideas must be appropriate for the student's semester level.
- Provide a mix of difficulty (Beginner, Intermediate, Advanced).
- Tech stack must be modern and relevant to the industry.
- Return ONLY a valid JSON array.

JSON STRUCTURE:
[
  {
    "title": "Project Title",
    "problemStatement": "A concise description of the problem being solved.",
    "objective": "The main goal of the project.",
    "expectedOutcome": "What will be the final result/deliverable.",
    "techStack": ["Technology 1", "Technology 2"],
    "difficulty": "Intermediate",
    "estimatedBudget": "Minimal / Low / Medium",
    "academicValue": "Why this is a good project for their semester."
  }
]
`;

    const text = await generateGeminiContent(prompt);

    // Extract JSON from the response text
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) {
      throw new Error("Invalid Gemini response format");
    }

    const ideas = JSON.parse(match[0]);
    return ideas;

  } catch (error) {
    console.error("❌ Gemini API Error (Project Ideas):", error.message);
    return getFallbackIdeas(department);
  }
};

/**
 * Fallback project ideas if AI fails
 */
const getFallbackIdeas = (dept) => {
  return [
    {
      title: `Advanced ${dept || 'Department'} Management System`,
      problemStatement: "Organizations struggle to manage internal records efficiently.",
      objective: "Build a secure, scalable management portal.",
      expectedOutcome: "A fully functional web application with role-based access.",
      techStack: ["React", "Node.js", "MongoDB"],
      difficulty: "Intermediate",
      estimatedBudget: "Minimal",
      academicValue: "Covers full-stack development and security best practices."
    }
  ];
};
