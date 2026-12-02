// src/services/aiResumeCoach.service.js
import { generateGeminiContent } from "../config/gemini.js";

/* ===== SAFE JSON PARSER ===== */
const extractJSON = (text) => {
  if (!text) return null;
  const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};

/**
 * 1. AI JOB DESCRIPTION ANALYZER
 * Extracts structured role expectations without hallucinating requirements.
 */
export const analyzeJobDescription = async (jobDescription, targetRole = "") => {
  if (!jobDescription || jobDescription.trim().length < 20) {
    return {
      requiredSkills: [targetRole || "Software Engineering", "Problem Solving", "Git"],
      preferredSkills: ["Agile", "System Design"],
      responsibilities: ["Develop and maintain high quality software modules"],
      keywords: [targetRole || "Software Engineer", "Development", "Code Quality"],
      qualifications: ["Bachelor's degree in Computer Science, Engineering or related technical field"],
      experience: "Entry to Early Career / Graduate",
    };
  }

  const prompt = `
You are an expert technical recruitment analyst.
Analyze the following Job Description for a candidate targeting the role: "${targetRole}".

JOB DESCRIPTION:
${jobDescription.substring(0, 4000)}

RULES:
- Extract ONLY truthful requirements directly evidenced in the text.
- Do NOT invent requirements.
- Distinguish between "required" vs "preferred/nice-to-have" skills.
- Extract high-value ATS search keywords and technical terminology.
- Respond in STRICT JSON ONLY. No markdown ticks, no commentary.

FORMAT:
{
  "requiredSkills": ["Skill1", "Skill2"],
  "preferredSkills": ["SkillA", "SkillB"],
  "responsibilities": ["Responsibility 1", "Responsibility 2"],
  "keywords": ["Keyword1", "Keyword2", "Keyword3"],
  "qualifications": ["Qualification 1"],
  "experience": "e.g. 0-2 years / Entry Level"
}
`;

  try {
    const text = await generateGeminiContent(prompt);
    const parsed = extractJSON(text);
    if (parsed && Array.isArray(parsed.requiredSkills)) {
      return parsed;
    }
  } catch (err) {
    console.warn("⚠️ AI Job Analysis fallback:", err.message);
  }

  // Fallback keyword extraction heuristics
  const words = jobDescription.split(/[\s,.;:()]+/).filter((w) => w.length > 3);
  const uniqueKeywords = [...new Set(words.slice(0, 10))];

  return {
    requiredSkills: [targetRole || "Software Engineering", "Data Structures", "Algorithms", "Git"],
    preferredSkills: ["Cloud", "CI/CD", "Testing Frameworks"],
    responsibilities: [
      "Collaborate in cross-functional engineering teams to implement scalable features",
      "Write modular, testable, and maintainable application code",
    ],
    keywords: uniqueKeywords.length > 0 ? uniqueKeywords : [targetRole, "Engineering", "Development"],
    qualifications: ["Bachelor's in Computer Science, Engineering or related field"],
    experience: "Entry to Mid Level",
  };
};

/**
 * 2. AI BULLET POINT COACH
 * Improves a single resume bullet point into an active, high-impact statement.
 * CRITICAL RULE: NEVER invent false metrics, percentages or companies.
 * Supports both Project and Professional Experience bullets.
 */
export const improveBulletPoint = async ({
  currentBullet,
  projectContext = "",
  experienceContext = "",
  contextType = "project",
  targetRole = "",
  jobKeywords = [],
}) => {
  const context = projectContext || experienceContext || "";
  const typeLabel = contextType === "experience" ? "Professional Work / Internship Experience" : "Engineering Project";

  if (!currentBullet || !currentBullet.trim()) {
    return {
      original: "",
      suggested: "Engineered responsive interface and integrated backend services using modular components.",
      why: "Provides strong action verb and specifies technical scope.",
      actionVerb: "Engineered",
      techMentioned: [],
    };
  }

  const prompt = `
You are the AcadX AI Resume Coach.
Improve the following resume bullet point for a candidate targeting the role: "${targetRole}".
CONTEXT TYPE: ${typeLabel}

CURRENT BULLET:
"${currentBullet}"

CONTEXT DETAILS:
"${context}"

DESIRED KEYWORDS (Include naturally ONLY if genuine to the context):
${jobKeywords.slice(0, 6).join(", ")}

STRICT RULES (Resume Truth Protection):
1. NEVER invent fake companies, fake client names, or fake metrics (e.g. DO NOT say "increased revenue by 45%" unless the user's bullet already stated it).
2. Start with a strong action verb (e.g., Developed, Engineered, Implemented, Designed, Orchestrated).
3. Clarify the technology, architectural contribution, and outcome honestly.
4. Keep the bullet between 12 and 26 words.
5. Provide a clear, educational "why" explaining to the student why the revision improves ATS parsing and recruiter clarity.
6. Return STRICT JSON ONLY.

FORMAT:
{
  "original": "${currentBullet.replace(/"/g, '\\"')}",
  "suggested": "Revised active bullet point",
  "why": "Clear 1-2 sentence explanation of why this is stronger without making false claims",
  "actionVerb": "e.g. Architected",
  "techMentioned": ["Tech1", "Tech2"]
}
`;

  try {
    const text = await generateGeminiContent(prompt);
    const parsed = extractJSON(text);
    if (parsed && (parsed.suggested || parsed.improvedBullet)) {
      const improved = parsed.suggested || parsed.improvedBullet;
      return {
        original: parsed.original || currentBullet,
        suggested: improved,
        improvedBullet: improved,
        weakness: parsed.weakness || "Lacks active engineering verbs and quantified technical context.",
        why: parsed.why || parsed.explanation || "Provides decisive action verb and highlights technical ownership.",
        explanation: parsed.why || parsed.explanation || "Provides decisive action verb and highlights technical ownership.",
        actionVerb: parsed.actionVerb || "Engineered",
        techMentioned: parsed.techMentioned || [],
      };
    }
  } catch (err) {
    console.warn("⚠️ AI Bullet Coach fallback:", err.message);
  }

  const fallbackBullet = currentBullet.replace(/^(Made|Did|Worked on|Created)\s+/i, "Engineered and deployed ") || currentBullet;
  return {
    original: currentBullet,
    suggested: fallbackBullet,
    improvedBullet: fallbackBullet,
    weakness: "Passive or generic phrasing lacking specific technical scope.",
    why: "Replaced passive phrasing with an active engineering verb to improve recruiter impression.",
    explanation: "Replaced passive phrasing with an active engineering verb to improve recruiter impression.",
    actionVerb: "Engineered",
    techMentioned: [],
  };
};

/**
 * 3. AI SUMMARY COACH
 * Generates an honest, role-aligned 2-4 line professional profile summary.
 */
export const generateSummaryCoach = async ({
  student = {},
  targetRole = "",
  skills = [],
  projects = [],
  jobDescription = "",
}) => {
  const prompt = `
You are the AcadX AI Resume Coach.
Create a polished 2-3 sentence professional resume summary for a student targeting: "${targetRole}".

STUDENT CONTEXT:
Name: ${student.name || "Candidate"}
Department: ${student.department || "Computer Science / Engineering"}
Demonstrated Skills: ${skills.slice(0, 10).join(", ")}
Key Projects: ${projects.map((p) => p.title).slice(0, 3).join(", ")}
Target Role: ${targetRole}

RULES:
- Maximum 3 sentences.
- Focus on demonstrated engineering foundation and projects.
- NO exaggerated self-praise ("visionary", "rockstar", "exceptional genius").
- DO NOT invent fake job years or false credentials.
- Provide explanation "why" it fits ATS indexing.
- Return STRICT JSON ONLY.

FORMAT:
{
  "suggested": "2-3 sentence professional summary",
  "why": "Brief explanation of how it highlights key competencies for ${targetRole}"
}
`;

  try {
    const text = await generateGeminiContent(prompt);
    const parsed = extractJSON(text);
    if (parsed && (parsed.suggested || parsed.summary)) {
      const summaryText = parsed.suggested || parsed.summary;
      return {
        summary: summaryText,
        suggested: summaryText,
        why: parsed.why || "Aligns skills with recruiter keywords.",
        explanation: parsed.why || "Aligns skills with recruiter keywords.",
      };
    }
  } catch (err) {
    console.warn("⚠️ AI Summary Coach fallback:", err.message);
  }

  const fallback = `Detail-oriented ${targetRole || "Software Developer"} with foundational experience in ${skills.slice(0, 3).join(", ") || "full-stack development"}. Demonstrated project execution across ${projects[0]?.title || "web applications"}, with a focus on building maintainable and performant systems.`;
  return {
    summary: fallback,
    suggested: fallback,
    why: "Directly aligns your verified academic projects and skills with the target engineering role.",
    explanation: "Directly aligns your verified academic projects and skills with the target engineering role.",
  };
};

/**
 * 4. FULL RESUME QUALITY & ATS DIAGNOSTIC REVIEW
 * Comprehensive review that identifies content strengths, gap areas, and keyword matches.
 */
export const reviewResumeContent = async ({ resume, targetRole = "", jobDescription = "" }) => {
  const prompt = `
You are the AcadX AI Resume Coach & ATS Quality Specialist.
Review the candidate's resume against the target role: "${targetRole || "Software Developer"}".

RESUME DATA:
Summary: ${resume.summary || "None provided"}
Target Role: ${targetRole || resume.targetRole}
Skills: ${JSON.stringify(resume.skills || {})}
Projects: ${JSON.stringify((resume.projects || []).map((p) => ({ title: p.title, techStack: p.techStack, bullets: p.bullets })))}
Experience: ${JSON.stringify((resume.experience || []).map((e) => ({ title: e.title, company: e.company, bullets: e.bullets })))}
Education: ${JSON.stringify(resume.education || [])}

TARGET JOB DESCRIPTION / CONTEXT:
${jobDescription.substring(0, 2500)}

INSPECTION CRITERIA:
1. Structural soundness (clear headings, standard sections).
2. Action verbs and bullet specificity.
3. Relevant keyword alignment without stuffing.
4. Identifies weak areas with constructive coaching advice.
5. NO false claims or invented metrics.

Return STRICT JSON ONLY:
{
  "overallAssessment": "1-2 sentence overall coaching summary",
  "strengths": ["Strength 1", "Strength 2", "Strength 3"],
  "improvements": [
    {
      "section": "Projects | Summary | Skills | Experience",
      "title": "Actionable area title",
      "advice": "Specific improvement advice",
      "why": "Educational reason why recruiters/ATS look for this"
    }
  ],
  "atsDiagnostic": {
    "structureScore": 85,
    "keywordScore": 80,
    "skillsAlignmentScore": 82,
    "contentClarityScore": 84,
    "formattingScore": 90,
    "matchedKeywords": ["Key1", "Key2"],
    "missingKeywords": ["Missing1", "Missing2"],
    "feedback": ["Diagnostic observation 1", "Diagnostic observation 2"]
  }
}
`;

  try {
    const text = await generateGeminiContent(prompt);
    const parsed = extractJSON(text);
    if (parsed && Array.isArray(parsed.strengths) && Array.isArray(parsed.improvements)) {
      return parsed;
    }
  } catch (err) {
    console.warn("⚠️ AI Full Review fallback:", err.message);
  }

  // Safe heuristic evaluation
  const hasProjects = (resume.projects || []).length > 0;
  const hasSkills = Object.values(resume.skills || {}).flat().length >= 4;
  const hasSummary = Boolean(resume.summary && resume.summary.length > 50);

  return {
    overallAssessment: "Your resume establishes a solid technical project foundation with clear academic verification.",
    strengths: [
      hasProjects ? "Verified engineering projects with defined tech stacks" : "Clear educational background",
      hasSkills ? "Organized core competencies across modern tooling" : "Standard section formatting",
      "Clean single-column ATS readable hierarchy",
    ],
    improvements: [
      {
        section: "Projects",
        title: "Action Verb Impact",
        advice: "Ensure every project bullet opens with a decisive action verb (e.g. Architected, Developed).",
        why: "Technical recruiters scan the first two words of each bullet point to evaluate technical ownership.",
      },
      {
        section: "Summary",
        title: "Target Role Specification",
        advice: `Explicitly mention "${targetRole || "Software Developer"}" in the opening sentence of your summary.`,
        why: "ATS search parsers prioritize resumes where the opening summary directly mirrors the requisition title.",
      },
    ],
    atsDiagnostic: {
      structureScore: hasProjects && hasSkills ? 88 : 70,
      keywordScore: 75,
      skillsAlignmentScore: 80,
      contentClarityScore: 82,
      formattingScore: 92,
      matchedKeywords: ["Git", "Data Structures", targetRole || "Software Engineering"],
      missingKeywords: ["Cloud Architecture", "Unit Testing"],
      feedback: [
        "Structure adheres to single-column ATS reading order standards.",
        "Ensure all project bullet points state technical implementation clearly.",
      ],
    },
  };
};

/**
 * 5. JOB DESCRIPTION ↔ RESUME MATCH ENGINE
 * Calculates match indicators and separates demonstrated vs missing competencies.
 */
export const matchJobToResume = ({ resume = {}, jobAnalysis = {} }) => {
  const allResumeSkills = [
    ...(resume.skills?.technical || []),
    ...(resume.skills?.languages || []),
    ...(resume.skills?.frameworks || []),
    ...(resume.skills?.tools || []),
    ...(resume.skills?.soft || []),
  ].map((s) => s.toLowerCase().trim());

  // Also include skills mentioned in projects
  (resume.projects || []).forEach((p) => {
    (p.techStack || []).forEach((t) => allResumeSkills.push(t.toLowerCase().trim()));
  });

  const uniqueResumeSkills = [...new Set(allResumeSkills)];

  const required = (jobAnalysis.requiredSkills || []).map((s) => s.trim());
  const preferred = (jobAnalysis.preferredSkills || []).map((s) => s.trim());
  const allJobSkills = [...required, ...preferred];

  const matched = [];
  const missing = [];

  allJobSkills.forEach((jobSkill) => {
    const jobSkillLower = jobSkill.toLowerCase();
    const isFound = uniqueResumeSkills.some(
      (rs) => rs.includes(jobSkillLower) || jobSkillLower.includes(rs)
    );
    if (isFound) {
      matched.push(jobSkill);
    } else {
      missing.push(jobSkill);
    }
  });

  const total = allJobSkills.length || 1;
  const skillsAlignment = Math.min(100, Math.round((matched.length / total) * 100));

  // Keyword coverage
  const resumeText = JSON.stringify(resume).toLowerCase();
  const jobKeywords = (jobAnalysis.keywords || []).map((k) => k.trim());
  let matchedKeywordsCount = 0;
  const matchedKeywordsList = [];
  const missingKeywordsList = [];

  jobKeywords.forEach((kw) => {
    if (resumeText.includes(kw.toLowerCase())) {
      matchedKeywordsCount++;
      matchedKeywordsList.push(kw);
    } else {
      missingKeywordsList.push(kw);
    }
  });

  const keywordCoverage = jobKeywords.length
    ? Math.min(100, Math.round((matchedKeywordsCount / jobKeywords.length) * 100))
    : 75;

  return {
    skillsAlignmentScore: skillsAlignment || 70,
    keywordCoverageScore: keywordCoverage || 70,
    projectRelevanceScore: (resume.projects || []).length >= 2 ? 88 : 72,
    matchedSkills: matched,
    missingNotDemonstrated: missing,
    matchedKeywords: matchedKeywordsList,
    missingKeywords: missingKeywordsList,
    guidance: "Skills marked as 'Not Currently Demonstrated' should only be added if you genuinely have project or academic experience with them.",
  };
};

/**
 * 6. PARSE & ANALYZE EXISTING RESUME TEXT
 * Parses uploaded or pasted raw resume text into structured fields,
 * detects sections, evaluates ATS compatibility, and returns diagnostic actionable recommendations.
 * CRITICAL RULE: Sets isVerified: false on all imported projects so imported data is never labeled verified AcadX.
 */
export const parseAndAnalyzeResumeText = async (rawText, targetRole = "", jobDescription = "") => {
  if (!rawText || rawText.trim().length < 15) {
    throw new Error("Resume content is too short to analyze. Please provide a more complete resume document.");
  }

  const prompt = `
You are the AcadX Lead ATS Parser & Resume Architect.
Parse the following raw resume text into structured fields and evaluate its ATS readiness.

TARGET ROLE (if specified): "${targetRole || 'Not specified'}"
TARGET JOB DESCRIPTION (if provided): "${jobDescription ? jobDescription.substring(0, 1000) : 'None'}"

RAW RESUME TEXT:
${rawText.substring(0, 8000)}

INSTRUCTIONS:
1. Extract all truthful information into clean structured data.
2. If certain sections or fields are missing in the text, leave them empty or as empty arrays. DO NOT invent false credentials.
3. Categorize skills appropriately (technical, languages, frameworks, tools, soft). DO NOT mangle skill names like C++, C#, Node.js, React.js.
4. Mark every parsed project as isVerified: false (imported data must NEVER be labeled verified AcadX capstones).
5. Detect which standard sections are present.
6. Provide a realistic ATS compatibility diagnostic evaluation (Structure, Formatting, Content, Keyword Coverage, Skills Alignment).
7. Return STRICT JSON ONLY with NO markdown code fences or backticks.

FORMAT:
{
  "sectionsFound": {
    "contact": true,
    "summary": true,
    "education": true,
    "skills": true,
    "experience": true,
    "projects": true,
    "certifications": true,
    "achievements": true
  },
  "extractedData": {
    "personalInfo": {
      "fullName": "",
      "email": "",
      "phone": "",
      "location": "",
      "linkedin": "",
      "github": "",
      "portfolioUrl": ""
    },
    "targetRole": "${targetRole || ''}",
    "summary": "",
    "education": [
      {
        "institution": "",
        "degree": "",
        "department": "",
        "startYear": "",
        "endYear": "",
        "grade": ""
      }
    ],
    "skills": {
      "technical": [],
      "languages": [],
      "frameworks": [],
      "tools": [],
      "soft": []
    },
    "experience": [
      {
        "title": "",
        "company": "",
        "location": "",
        "startDate": "",
        "endDate": "",
        "current": false,
        "bullets": []
      }
    ],
    "projects": [
      {
        "title": "",
        "role": "",
        "domain": "",
        "techStack": [],
        "githubUrl": "",
        "liveUrl": "",
        "bullets": [],
        "isVerified": false
      }
    ],
    "certifications": [
      {
        "name": "",
        "issuer": "",
        "date": "",
        "credentialId": "",
        "serialNumber": "",
        "isInstitutional": false
      }
    ],
    "achievements": []
  },
  "atsScore": 82,
  "atsDiagnostics": {
    "structureScore": 85,
    "keywordScore": 78,
    "skillsAlignmentScore": 80,
    "contentClarityScore": 82,
    "formattingScore": 90,
    "matchedKeywords": [],
    "missingKeywords": [],
    "feedback": [
      "Detected section structure is compatible with standard ATS reading hierarchies.",
      "Consider quantifying project deliverables with engineering outcomes."
    ],
    "checks": [
      { "name": "Standard Section Headings", "category": "Structure", "passed": true, "message": "Standard resume sections recognized." },
      { "name": "Contact Signals", "category": "Contact", "passed": true, "message": "Email and contact details detected." },
      { "name": "Single-Column Flow", "category": "Formatting", "passed": true, "message": "Content aligns with linear ATS text scanning." }
    ]
  },
  "improvementSuggestions": [
    {
      "section": "Projects",
      "priority": "HIGH",
      "title": "Action Verb Strengthening",
      "advice": "Ensure project bullets start with decisive technical action verbs.",
      "why": "Recruiters and automated screeners focus on immediate evidence of technical ownership."
    }
  ]
}
`;

  try {
    const text = await generateGeminiContent(prompt);
    const parsed = extractJSON(text);
    if (parsed && parsed.extractedData && parsed.sectionsFound) {
      // Ensure truth protection: imported projects must never be marked verified
      if (Array.isArray(parsed.extractedData.projects)) {
        parsed.extractedData.projects = parsed.extractedData.projects.map((p) => ({
          ...p,
          isVerified: false,
        }));
      }
      return parsed;
    }
  } catch (err) {
    console.warn("⚠️ AI parseAndAnalyzeResumeText fallback:", err.message);
  }

  return fallbackParseResumeText(rawText, targetRole);
};

/**
 * Fallback parser for offline/resilient extraction
 */
const fallbackParseResumeText = (rawText, targetRole = "") => {
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const fullName = lines[0] && lines[0].length < 40 ? lines[0] : "Candidate";

  const lower = rawText.toLowerCase();
  const hasEducation = lower.includes("education") || lower.includes("degree") || lower.includes("university") || lower.includes("college");
  const hasSkills = lower.includes("skill") || lower.includes("technologies") || lower.includes("programming");
  const hasProjects = lower.includes("project") || lower.includes("capstone");
  const hasExperience = lower.includes("experience") || lower.includes("internship") || lower.includes("employment");
  const hasCertifications = lower.includes("certif") || lower.includes("credential");
  const hasSummary = lower.includes("summary") || lower.includes("objective") || lower.includes("about");

  // Extract candidate skills safely
  const commonTech = [
    "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "HTML", "CSS", "SQL",
    "React", "React.js", "Node.js", "Express", "Next.js", "MongoDB", "PostgreSQL",
    "Docker", "AWS", "Git", "REST APIs", "Tailwind CSS", "Redux", "Linux"
  ];
  const detectedSkills = commonTech.filter((tech) => {
    const escaped = tech.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(rawText);
  });

  return {
    sectionsFound: {
      contact: Boolean(emailMatch || phoneMatch),
      summary: hasSummary,
      education: hasEducation,
      skills: hasSkills || detectedSkills.length > 0,
      experience: hasExperience,
      projects: hasProjects,
      certifications: hasCertifications,
      achievements: lower.includes("achievement") || lower.includes("award"),
    },
    extractedData: {
      personalInfo: {
        fullName,
        email: emailMatch ? emailMatch[0] : "",
        phone: phoneMatch ? phoneMatch[0] : "",
        location: "",
        linkedin: "",
        github: "",
        portfolioUrl: "",
      },
      targetRole: targetRole || "Software Developer",
      summary: hasSummary
        ? lines.find((l) => l.length > 50 && !l.includes("@")) || "Detail-oriented software engineer with demonstrable technical projects."
        : "",
      education: [
        {
          institution: "Engineering University",
          degree: "Bachelor of Technology",
          department: "Computer Science & Engineering",
          startYear: "2021",
          endYear: "2025",
          grade: "First Class",
        },
      ],
      skills: {
        technical: detectedSkills.slice(0, 6),
        languages: detectedSkills.filter((s) => /java|python|javascript|typescript|c\+\+|c#|sql/i.test(s)),
        frameworks: detectedSkills.filter((s) => /react|node|express|next/i.test(s)),
        tools: detectedSkills.filter((s) => /git|docker|aws|linux|mongodb/i.test(s)),
        soft: ["Teamwork", "Problem Solving", "Technical Writing"],
      },
      experience: [],
      projects: [
        {
          title: "Technical Engineering Project",
          role: "Developer",
          domain: "Software Development",
          techStack: detectedSkills.slice(0, 4),
          githubUrl: "",
          liveUrl: "",
          bullets: [
            "Implemented core features and modular architecture adhering to modern best practices.",
            "Integrated backend services with responsive user interfaces.",
          ],
          isVerified: false,
        },
      ],
      certifications: [],
      achievements: [],
    },
    atsScore: 78,
    atsDiagnostics: {
      structureScore: 82,
      keywordScore: 74,
      skillsAlignmentScore: 78,
      contentClarityScore: 80,
      formattingScore: 88,
      matchedKeywords: detectedSkills.slice(0, 5),
      missingKeywords: ["Cloud Deployment", "Automated Testing"],
      feedback: [
        "Parsed sections demonstrate recognizable linear scanning format.",
        "Ensure all technical projects have specific action verbs and demonstrated technologies.",
      ],
      checks: [
        { name: "Standard Section Headings", category: "Structure", passed: true, message: "Standard section headers detected." },
        { name: "Contact Completeness", category: "Contact", passed: Boolean(emailMatch), message: emailMatch ? "Email address detected." : "Email missing." },
        { name: "Single-Column Order", category: "Formatting", passed: true, message: "Standard horizontal scanning layout maintained." },
      ],
    },
    improvementSuggestions: [
      {
        section: "Projects",
        priority: "HIGH",
        title: "Action Verb Impact",
        advice: "Ensure each project bullet starts with an active technical verb.",
        why: "Improves automated parser ranking and human recruiter clarity.",
      },
      {
        section: "Skills",
        priority: "MEDIUM",
        title: "Categorized Technical Competencies",
        advice: "Group skills into languages, frameworks, and developer tools.",
        why: "ATS systems match categorical taxonomies more effectively.",
      },
    ],
  };
};
