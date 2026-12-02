import PDFDocument from "pdfkit";

/**
 * Generates an authentic, vector-crisp, multi-page ATS-friendly A4 PDF document.
 * @param {Object} resume - Resume data object conforming to Resume model schema
 * @param {WritableStream} outputStream - Stream to pipe PDF data into (e.g. Express res)
 */
export const generateResumePDF = (resume, outputStream) => {
  const template = resume.template || "modern-professional";
  const pInfo = resume.personalInfo || {};
  const edu = resume.education || [];
  const skills = resume.skills || { technical: [], languages: [], frameworks: [], tools: [], soft: [] };
  const projects = resume.projects || [];
  const experience = resume.experience || [];
  const certifications = resume.certifications || [];
  const achievements = resume.achievements || [];

  const cleanName = (pInfo.fullName || "Candidate").trim();
  const targetRole = (resume.targetRole || "Resume").trim();

  // Template Theme Colors & Fonts
  let primaryColor = "#0F172A";
  let accentColor = "#4338CA";
  let mutedColor = "#64748B";
  let headerFont = "Helvetica-Bold";
  let bodyFont = "Helvetica";
  let centerHeader = false;

  if (template === "executive-ats") {
    primaryColor = "#0F172A";
    accentColor = "#1E293B";
    mutedColor = "#475569";
    headerFont = "Times-Bold";
    bodyFont = "Times-Roman";
    centerHeader = true;
  } else if (template === "graduate-ats") {
    primaryColor = "#0F172A";
    accentColor = "#7C3AED";
    mutedColor = "#64748B";
    headerFont = "Helvetica-Bold";
    bodyFont = "Helvetica";
    centerHeader = false;
  } else if (template === "software-engineer") {
    primaryColor = "#0F172A";
    accentColor = "#1E1B4B";
    mutedColor = "#475569";
    headerFont = "Helvetica-Bold";
    bodyFont = "Helvetica";
    centerHeader = false;
  }

  const doc = new PDFDocument({
    size: "A4",
    margin: 40,
    bufferPages: true,
    info: {
      Title: `${cleanName.replace(/\s+/g, "_")}_${targetRole.replace(/\s+/g, "_")}_ATS_Resume`,
      Author: cleanName,
      Subject: `${targetRole} Curriculum Vitae - AcadX Resume Studio`,
      Keywords: "ATS, Resume, Software Engineer, Curriculum Vitae, AcadX",
      Creator: "AcadX Resume Studio - Flagship AI University Career System",
    },
  });

  doc.pipe(outputStream);

  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - 80; // 595.28 - 80 = 515.28

  // Helper: Page Break Guard
  const ensureSpace = (neededHeight = 40) => {
    if (doc.y + neededHeight > doc.page.height - 45) {
      doc.addPage();
    }
  };

  // ── 1. HEADER (CANDIDATE NAME & CONTACT) ──
  doc
    .font(headerFont)
    .fontSize(centerHeader ? 21 : 22)
    .fillColor(primaryColor)
    .text(cleanName.toUpperCase(), { align: centerHeader ? "center" : "left" });

  doc.moveDown(0.2);

  // Build Contact Items Line
  const contactParts = [];
  if (pInfo.email) contactParts.push(pInfo.email);
  if (pInfo.phone) contactParts.push(pInfo.phone);
  if (pInfo.location) contactParts.push(pInfo.location);
  if (pInfo.linkedin) contactParts.push(pInfo.linkedin);
  if (pInfo.github) contactParts.push(pInfo.github);
  if (pInfo.portfolio) contactParts.push(pInfo.portfolio);

  const contactDivider = template === "executive-ats" ? "  |  " : "  •  ";
  doc
    .font(bodyFont)
    .fontSize(9)
    .fillColor(mutedColor)
    .text(contactParts.join(contactDivider), {
      align: centerHeader ? "center" : "left",
      lineGap: 1.5,
    });

  doc.moveDown(0.6);

  // Helper: Render Section Heading
  const renderSectionHeading = (title) => {
    ensureSpace(50);
    doc.moveDown(0.4);

    doc
      .font(headerFont)
      .fontSize(11)
      .fillColor(accentColor)
      .text(title.toUpperCase(), {
        align: centerHeader ? "center" : "left",
        characterSpacing: 0.5,
      });

    // Horizontal Rule
    const yPos = doc.y + 2;
    doc
      .strokeColor(template === "executive-ats" ? "#94A3B8" : "#E2E8F0")
      .lineWidth(0.8)
      .moveTo(40, yPos)
      .lineTo(pageWidth - 40, yPos)
      .stroke();

    doc.moveDown(0.4);
  };

  // ── SECTION: PROFESSIONAL SUMMARY ──
  const renderSummary = () => {
    if (!resume.summary) return;
    renderSectionHeading(template === "executive-ats" ? "Executive Summary" : "Professional Summary");
    ensureSpace(30);
    doc
      .font(bodyFont)
      .fontSize(9.5)
      .fillColor(primaryColor)
      .text(resume.summary, {
        align: "justify",
        lineGap: 2,
      });
  };

  // ── SECTION: EDUCATION ──
  const renderEducation = () => {
    if (edu.length === 0) return;
    renderSectionHeading("Education");

    edu.forEach((item) => {
      ensureSpace(36);
      const degreeText = `${item.degree || "Degree"}${item.department ? ` — ${item.department}` : ""}`;
      const yearText = item.startYear && item.endYear ? `${item.startYear} – ${item.endYear}` : item.startYear || item.endYear || "";

      doc
        .font(headerFont)
        .fontSize(10)
        .fillColor(primaryColor)
        .text(degreeText, { continued: Boolean(yearText) });

      if (yearText) {
        doc
          .font(bodyFont)
          .fontSize(9.5)
          .fillColor(mutedColor)
          .text(yearText, { align: "right" });
      }

      const subText = `${item.institution || "Institution"}${item.grade ? `  •  Grade: ${item.grade}` : ""}`;
      doc
        .font(bodyFont)
        .fontSize(9)
        .fillColor(mutedColor)
        .text(subText);

      doc.moveDown(0.3);
    });
  };

  // ── SECTION: TECHNICAL SKILLS ──
  const renderSkills = () => {
    const hasSkills = Object.values(skills).some((arr) => arr?.length > 0);
    if (!hasSkills) return;

    renderSectionHeading(template === "software-engineer" ? "Technical Competencies & Stack" : "Technical Skills");

    const skillCategories = [
      { label: "Languages", list: skills.languages },
      { label: "Frameworks & Libraries", list: skills.frameworks },
      { label: "Developer Tools & Databases", list: skills.tools },
      { label: "Core Concepts", list: skills.technical },
      { label: "Professional Skills", list: skills.soft },
    ];

    skillCategories.forEach((cat) => {
      if (cat.list && cat.list.length > 0) {
        ensureSpace(18);
        doc
          .font(headerFont)
          .fontSize(9.5)
          .fillColor(primaryColor)
          .text(`${cat.label}: `, { continued: true })
          .font(bodyFont)
          .fillColor(primaryColor)
          .text(cat.list.join(", "));
        doc.moveDown(0.15);
      }
    });
  };

  // ── SECTION: EXPERIENCE ──
  const renderExperience = () => {
    if (experience.length === 0) return;
    renderSectionHeading(template === "executive-ats" ? "Professional Experience" : "Work Experience");

    experience.forEach((exp) => {
      ensureSpace(45);
      const titleText = exp.title || "Role";
      const dateText = exp.startDate && exp.endDate ? `${exp.startDate} – ${exp.endDate}` : exp.startDate || "";

      doc
        .font(headerFont)
        .fontSize(10)
        .fillColor(primaryColor)
        .text(titleText, { continued: Boolean(dateText) });

      if (dateText) {
        doc
          .font(bodyFont)
          .fontSize(9.5)
          .fillColor(mutedColor)
          .text(dateText, { align: "right" });
      }

      const companyText = `${exp.company || "Company"}${exp.location ? `, ${exp.location}` : ""}`;
      doc
        .font(bodyFont)
        .fontSize(9)
        .fillColor(mutedColor)
        .text(companyText);

      doc.moveDown(0.2);

      if (exp.bullets && exp.bullets.length > 0) {
        exp.bullets.forEach((b) => {
          ensureSpace(20);
          doc
            .font(bodyFont)
            .fontSize(9)
            .fillColor(primaryColor)
            .text(`•   ${b}`, {
              indent: 10,
              lineGap: 1.5,
            });
          doc.moveDown(0.12);
        });
      }
      doc.moveDown(0.25);
    });
  };

  // ── SECTION: PROJECTS ──
  const renderProjects = () => {
    if (projects.length === 0) return;
    renderSectionHeading(template === "software-engineer" ? "Key Software Projects" : "Engineering Projects");

    projects.forEach((proj) => {
      ensureSpace(45);
      const titleText = proj.title || "Project";
      const techStackText = proj.techStack?.length > 0 ? `  |  ${proj.techStack.join(", ")}` : "";

      doc
        .font(headerFont)
        .fontSize(10)
        .fillColor(primaryColor)
        .text(titleText, { continued: Boolean(techStackText) });

      if (techStackText) {
        doc
          .font(bodyFont)
          .fontSize(8.5)
          .fillColor(mutedColor)
          .text(techStackText);
      }

      if (proj.role || proj.domain) {
        const meta = [proj.role, proj.domain].filter(Boolean).join("  •  ");
        doc
          .font(bodyFont)
          .fontSize(8.5)
          .fillColor(mutedColor)
          .text(meta);
      }

      doc.moveDown(0.2);

      if (proj.bullets && proj.bullets.length > 0) {
        proj.bullets.forEach((b) => {
          ensureSpace(20);
          doc
            .font(bodyFont)
            .fontSize(9)
            .fillColor(primaryColor)
            .text(`•   ${b}`, {
              indent: 10,
              lineGap: 1.5,
            });
          doc.moveDown(0.12);
        });
      }
      doc.moveDown(0.25);
    });
  };

  // ── SECTION: CERTIFICATIONS ──
  const renderCertifications = () => {
    if (certifications.length === 0) return;
    renderSectionHeading("Certifications");

    certifications.forEach((cert) => {
      ensureSpace(22);
      const certLine = `${cert.name || "Certification"} — ${cert.issuer || "Issuer"}${cert.date ? ` (${cert.date})` : ""}`;
      doc
        .font(bodyFont)
        .fontSize(9)
        .fillColor(primaryColor)
        .text(`•   ${certLine}`, { indent: 10 });
      doc.moveDown(0.15);
    });
  };

  // ── SECTION: ACHIEVEMENTS ──
  const renderAchievements = () => {
    if (achievements.length === 0) return;
    renderSectionHeading("Achievements & Honors");

    achievements.forEach((ach) => {
      ensureSpace(20);
      doc
        .font(bodyFont)
        .fontSize(9)
        .fillColor(primaryColor)
        .text(`•   ${ach}`, { indent: 10, lineGap: 1.5 });
      doc.moveDown(0.15);
    });
  };

  // ── RENDER ACCORDING TO TEMPLATE SECTION ORDERING ──
  if (template === "graduate-ats") {
    renderSummary();
    renderEducation();
    renderProjects();
    renderSkills();
    renderExperience();
    renderCertifications();
    renderAchievements();
  } else if (template === "software-engineer") {
    renderSummary();
    renderSkills();
    renderProjects();
    renderExperience();
    renderEducation();
    renderCertifications();
    renderAchievements();
  } else if (template === "executive-ats") {
    renderSummary();
    renderExperience();
    renderEducation();
    renderSkills();
    renderProjects();
    renderCertifications();
    renderAchievements();
  } else {
    // Default: Modern Professional
    renderSummary();
    renderExperience();
    renderProjects();
    renderEducation();
    renderSkills();
    renderCertifications();
    renderAchievements();
  }

  // Finalize Document
  doc.end();
};
