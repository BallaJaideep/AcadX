import React, { useState, useEffect } from "react";
import api from "../../api/client";
import { 
  Award, 
  BookOpen, 
  CheckCircle2, 
  Download, 
  FileSpreadsheet, 
  FileText, 
  GitBranch, 
  Layers, 
  PieChart, 
  Printer, 
  RefreshCw, 
  Scale, 
  ShieldCheck, 
  TrendingUp, 
  UserCheck, 
  Users 
} from "lucide-react";
import "./AccreditationReports.css";

const AccreditationReports = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterDomain, setFilterDomain] = useState("ALL");

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get("/hod/accreditation-analytics");
      setData(res.data);
    } catch (err) {
      console.error("Failed to fetch accreditation analytics", err);
      setError(err.response?.data?.message || "Failed to load accreditation data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleExportCSV = () => {
    if (!data || !data.projectRoster) return;
    const headers = ["Project ID", "Title", "Student", "Student Email", "Mentor", "Domain", "Status", "Progress", "Final Score", "Grade", "GitHub Repo", "Certificate Serial"];
    const rows = data.projectRoster.map(p => [
      `"${p.id}"`,
      `"${p.title.replace(/"/g, '""')}"`,
      `"${p.studentName}"`,
      `"${p.studentEmail}"`,
      `"${p.mentorName}"`,
      `"${p.domain}"`,
      `"${p.status}"`,
      `${p.progress}%`,
      p.finalScore !== null ? p.finalScore : "N/A",
      `"${p.grade}"`,
      p.hasGithub ? "Attached" : "Missing",
      p.certificateSerial ? `"${p.certificateSerial}"` : "None"
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `AcadX_Accreditation_Report_${data.department || "Dept"}_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJSON = () => {
    if (!data) return;
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(data, null, 2))}`;
    const link = document.createElement("a");
    link.setAttribute("href", jsonString);
    link.setAttribute("download", `AcadX_Accreditation_Dossier_${data.department || "Dept"}_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="accred-loading-container">
        <div className="executive-spinner"></div>
        <p className="accred-loading-text">Aggregating Institutional Accreditation Dossier (NAAC/NBA)...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="accred-error-box">
        <ShieldCheck size={36} className="text-red" />
        <h3>Accreditation Engine Notice</h3>
        <p>{error}</p>
        <button className="reauth-btn" onClick={fetchAnalytics}>
          <RefreshCw size={14} /> Retry Aggregation
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { overview, domainDistribution, gradeDistribution, rubricAverages, aiAdvisoryAlignment, facultyMentorship, projectRoster, accreditationCompliance } = data;

  const filteredRoster = (projectRoster || []).filter(p => {
    if (filterDomain === "ALL") return true;
    return p.domain === filterDomain;
  });

  return (
    <div className="accreditation-view">
      {/* ACTION BAR */}
      <div className="accred-action-bar">
        <div className="accred-meta-badge">
          <Award size={16} className="text-gold" />
          <span>Institutional Quality Assurance Cell (IQAC) • {data.department}</span>
        </div>
        <div className="accred-export-buttons">
          <button className="btn-export-sec" onClick={handleExportJSON}>
            <Download size={14} /> Export JSON Dossier
          </button>
          <button className="btn-export-sec" onClick={handleExportCSV}>
            <FileSpreadsheet size={14} /> Export CSV Roster
          </button>
          <button className="btn-export-pri" onClick={() => window.print()}>
            <Printer size={14} /> Print Formal Report
          </button>
        </div>
      </div>

      {/* COMPLIANCE SCORECARD GRID */}
      <div className="compliance-scorecard-grid">
        <div className="compliance-card nba-card">
          <div className="compliance-header">
            <div className="compliance-icon-wrap">
              <TrendingUp size={20} />
            </div>
            <span className={`compliance-tag ${accreditationCompliance.nbaOutcomeAttainment.status === "COMPLIANT" ? "tag-pass" : "tag-warn"}`}>
              {accreditationCompliance.nbaOutcomeAttainment.status}
            </span>
          </div>
          <div className="compliance-body">
            <h4 className="criterion-title">NBA Criterion 3 / CO-PO Attainment</h4>
            <p className="criterion-metric">Capstone Outcome Attainment (Score &ge; 60%)</p>
            <div className="compliance-stat-row">
              <span className="stat-label">Actual:</span>
              <span className="stat-val-highlight">{accreditationCompliance.nbaOutcomeAttainment.actual}</span>
            </div>
            <div className="compliance-target">Target: {accreditationCompliance.nbaOutcomeAttainment.target}</div>
          </div>
        </div>

        <div className="compliance-card naac-card">
          <div className="compliance-header">
            <div className="compliance-icon-wrap">
              <GitBranch size={20} />
            </div>
            <span className={`compliance-tag ${accreditationCompliance.naacPracticalExposure.status === "COMPLIANT" ? "tag-pass" : "tag-warn"}`}>
              {accreditationCompliance.naacPracticalExposure.status}
            </span>
          </div>
          <div className="compliance-body">
            <h4 className="criterion-title">NAAC Criterion 1.3 / Rigor & Exposure</h4>
            <p className="criterion-metric">Source Code Version Control Attachment</p>
            <div className="compliance-stat-row">
              <span className="stat-label">Adoption Rate:</span>
              <span className="stat-val-highlight">{accreditationCompliance.naacPracticalExposure.actual}</span>
            </div>
            <div className="compliance-target">Target: {accreditationCompliance.naacPracticalExposure.target}</div>
          </div>
        </div>

        <div className="compliance-card faculty-card">
          <div className="compliance-header">
            <div className="compliance-icon-wrap">
              <UserCheck size={20} />
            </div>
            <span className={`compliance-tag ${accreditationCompliance.naacMentorshipEquity.status === "COMPLIANT" ? "tag-pass" : "tag-warn"}`}>
              {accreditationCompliance.naacMentorshipEquity.status}
            </span>
          </div>
          <div className="compliance-body">
            <h4 className="criterion-title">NAAC Criterion 2.4 / Mentorship Equity</h4>
            <p className="criterion-metric">Student-to-Faculty Mentorship Balance</p>
            <div className="compliance-stat-row">
              <span className="stat-label">Ratio:</span>
              <span className="stat-val-highlight">{accreditationCompliance.naacMentorshipEquity.actual}</span>
            </div>
            <div className="compliance-target">Norm: {accreditationCompliance.naacMentorshipEquity.target}</div>
          </div>
        </div>

        <div className="compliance-card cert-card">
          <div className="compliance-header">
            <div className="compliance-icon-wrap">
              <ShieldCheck size={20} />
            </div>
            <span className={`compliance-tag ${accreditationCompliance.credentialVerification.status === "COMPLIANT" ? "tag-pass" : "tag-neutral"}`}>
              {accreditationCompliance.credentialVerification.status}
            </span>
          </div>
          <div className="compliance-body">
            <h4 className="criterion-title">NAAC Criterion 2.6 / Digital Credentials</h4>
            <p className="criterion-metric">Verifiable Capstone Completion Certificates</p>
            <div className="compliance-stat-row">
              <span className="stat-label">Certified:</span>
              <span className="stat-val-highlight">{accreditationCompliance.credentialVerification.actual}</span>
            </div>
            <div className="compliance-target">Target: {accreditationCompliance.credentialVerification.target}</div>
          </div>
        </div>
      </div>

      {/* CORE ANALYTICS SECTION: DOMAINS & GRADES */}
      <div className="accred-analytics-split">
        {/* DOMAIN DISTRIBUTION */}
        <div className="accred-panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <PieChart size={18} className="text-gold" />
              <h3>Specialization & Domain Distribution</h3>
            </div>
            <span className="panel-badge">{domainDistribution?.length || 0} Tracks</span>
          </div>
          <p className="panel-desc">Curriculum specialization breakdown across active departmental capstone cohorts.</p>

          <div className="domain-bars-stack">
            {(domainDistribution || []).map((d, idx) => (
              <div key={idx} className="domain-bar-item">
                <div className="domain-bar-label-row">
                  <span className="domain-name">{d.domain}</span>
                  <span className="domain-count-pct">{d.count} Projects ({d.percentage}%)</span>
                </div>
                <div className="domain-rail-bg">
                  <div 
                    className="domain-rail-fill" 
                    style={{ 
                      width: `${d.percentage}%`,
                      backgroundColor: idx === 0 ? "#8b5cf6" : idx === 1 ? "#3b82f6" : idx === 2 ? "#10b981" : "#f59e0b"
                    }}
                  ></div>
                </div>
              </div>
            ))}
            {(!domainDistribution || domainDistribution.length === 0) && (
              <div className="empty-domain-notice">No domain distribution data recorded yet.</div>
            )}
          </div>
        </div>

        {/* GRADE DISTRIBUTION & RUBRIC BREAKDOWN */}
        <div className="accred-panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <Scale size={18} className="text-gold" />
              <h3>Academic Performance & Grade Bands</h3>
            </div>
            <span className="panel-badge">Avg: {overview?.averageFinalScore || 0}%</span>
          </div>
          <p className="panel-desc">Summative faculty evaluation outcomes categorized into institutional grading bands.</p>

          <div className="grade-bands-grid">
            <div className="grade-band-tile grade-distinction">
              <div className="grade-tile-top">
                <span className="grade-band-name">Distinction</span>
                <span className="grade-range">&ge; 85%</span>
              </div>
              <div className="grade-tile-number">{gradeDistribution?.outstanding?.count || 0}</div>
              <div className="grade-tile-pct">{gradeDistribution?.outstanding?.percentage || 0}% of cohort</div>
            </div>

            <div className="grade-band-tile grade-first">
              <div className="grade-tile-top">
                <span className="grade-band-name">First Class</span>
                <span className="grade-range">70 - 84%</span>
              </div>
              <div className="grade-tile-number">{gradeDistribution?.proficient?.count || 0}</div>
              <div className="grade-tile-pct">{gradeDistribution?.proficient?.percentage || 0}% of cohort</div>
            </div>

            <div className="grade-band-tile grade-second">
              <div className="grade-tile-top">
                <span className="grade-band-name">Second Class</span>
                <span className="grade-range">50 - 69%</span>
              </div>
              <div className="grade-tile-number">{gradeDistribution?.acceptable?.count || 0}</div>
              <div className="grade-tile-pct">{gradeDistribution?.acceptable?.percentage || 0}% of cohort</div>
            </div>

            <div className="grade-band-tile grade-remedial">
              <div className="grade-tile-top">
                <span className="grade-band-name">Remedial</span>
                <span className="grade-range">&lt; 50%</span>
              </div>
              <div className="grade-tile-number">{gradeDistribution?.needsImprovement?.count || 0}</div>
              <div className="grade-tile-pct">{gradeDistribution?.needsImprovement?.percentage || 0}% of cohort</div>
            </div>
          </div>

          {/* RUBRIC AVERAGES */}
          {rubricAverages && rubricAverages.sampleSize > 0 && (
            <div className="rubric-averages-box">
              <h4 className="rubric-box-title">Official Rubric Sub-Scores (Cohort Mean)</h4>
              <div className="rubric-mean-pills">
                <div className="rubric-mean-pill">
                  <span className="r-label">Tech Implementation</span>
                  <span className="r-val">{rubricAverages.technicalImplementation} / 20</span>
                </div>
                <div className="rubric-mean-pill">
                  <span className="r-label">Milestone Delivery</span>
                  <span className="r-val">{rubricAverages.milestoneCompletion} / 25</span>
                </div>
                <div className="rubric-mean-pill">
                  <span className="r-label">Report Quality</span>
                  <span className="r-val">{rubricAverages.submissionQuality} / 25</span>
                </div>
                <div className="rubric-mean-pill">
                  <span className="r-label">Git Commits</span>
                  <span className="r-val">{rubricAverages.githubConsistency} / 20</span>
                </div>
                <div className="rubric-mean-pill">
                  <span className="r-label">Timeline Adherence</span>
                  <span className="r-val">{rubricAverages.timelineAdherence} / 10</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AI ADVISORY ALIGNMENT & FACULTY MENTORSHIP AUDIT */}
      <div className="accred-analytics-split">
        {/* AI ADVISORY ALIGNMENT */}
        <div className="accred-panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <ShieldCheck size={18} className="text-gold" />
              <h3>AI Advisory vs. Faculty Authoritative Grading</h3>
            </div>
            <span className="panel-badge">{aiAdvisoryAlignment?.status || "Synchronized"}</span>
          </div>
          <p className="panel-desc">Monitoring statistical alignment between Phase 11 AI suggestions and Phase 12 faculty grading.</p>

          <div className="ai-alignment-metrics">
            <div className="ai-align-col">
              <span className="ai-align-label">Evaluated Cohort</span>
              <span className="ai-align-val">{aiAdvisoryAlignment?.evaluatedCount || 0} Submissions</span>
            </div>
            <div className="ai-align-col">
              <span className="ai-align-label">AI Mean Advisory</span>
              <span className="ai-align-val">{aiAdvisoryAlignment?.averageAiScore || 0}%</span>
            </div>
            <div className="ai-align-col">
              <span className="ai-align-label">Faculty Authoritative</span>
              <span className="ai-align-val highlight-gold">{aiAdvisoryAlignment?.averageFacultyScore || 0}%</span>
            </div>
            <div className="ai-align-col">
              <span className="ai-align-label">System Alignment</span>
              <span className="ai-align-val text-green">{aiAdvisoryAlignment?.alignmentScore || 100}%</span>
            </div>
          </div>
        </div>

        {/* FACULTY MENTORSHIP & INTERVENTIONS AUDIT */}
        <div className="accred-panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <Users size={18} className="text-gold" />
              <h3>Faculty Mentorship & Intervention Audit</h3>
            </div>
            <span className="panel-badge">{facultyMentorship?.length || 0} Mentors</span>
          </div>
          <p className="panel-desc">Tracking faculty guidance intensity and intervention logging (Criterion 2.4).</p>

          <div className="mentorship-audit-table-wrap">
            <table className="mentorship-audit-table">
              <thead>
                <tr>
                  <th>FACULTY MEMBER</th>
                  <th>ASSIGNED</th>
                  <th>COMPLETED</th>
                  <th>INTERVENTIONS</th>
                  <th>AVG HEALTH</th>
                </tr>
              </thead>
              <tbody>
                {(facultyMentorship || []).map(f => (
                  <tr key={f.facultyId}>
                    <td>
                      <div className="faculty-td-name">
                        <span className="f-name">{f.name}</span>
                        <span className="f-email">{f.email}</span>
                      </div>
                    </td>
                    <td>{f.assignedProjects}</td>
                    <td>{f.completedProjects}</td>
                    <td>
                      <span className="badge-interventions">{f.interventionsCount} Logs</span>
                    </td>
                    <td>
                      <span className={`badge-health ${f.averageProjectHealth >= 80 ? "health-good" : "health-mid"}`}>
                        {f.averageProjectHealth}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* PROJECT ROSTER ANNEXURE */}
      <div className="accred-panel full-width">
        <div className="panel-header">
          <div className="panel-title-group">
            <FileText size={18} className="text-gold" />
            <h3>Institutional Capstone Project Roster (Accreditation Annexure)</h3>
          </div>
          <div className="roster-filters">
            <select 
              value={filterDomain} 
              onChange={(e) => setFilterDomain(e.target.value)}
              className="roster-select"
            >
              <option value="ALL">All Specializations ({projectRoster?.length || 0})</option>
              {(domainDistribution || []).map(d => (
                <option key={d.domain} value={d.domain}>{d.domain} ({d.count})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="roster-table-wrap">
          <table className="roster-table">
            <thead>
              <tr>
                <th>PROJECT TITLE</th>
                <th>STUDENT</th>
                <th>MENTOR</th>
                <th>DOMAIN</th>
                <th>GITHUB</th>
                <th>SCORE</th>
                <th>GRADE</th>
                <th>CERTIFICATE</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoster.map(p => (
                <tr key={p.id}>
                  <td>
                    <span className="roster-title-text">{p.title}</span>
                  </td>
                  <td>
                    <div className="roster-entity">
                      <span className="r-entity-name">{p.studentName}</span>
                      <span className="r-entity-sub">{p.studentEmail}</span>
                    </div>
                  </td>
                  <td>
                    <span className="roster-mentor-name">{p.mentorName}</span>
                  </td>
                  <td>
                    <span className="roster-domain-tag">{p.domain}</span>
                  </td>
                  <td>
                    {p.hasGithub ? (
                      <span className="roster-git-badge attached">Attached</span>
                    ) : (
                      <span className="roster-git-badge missing">Missing</span>
                    )}
                  </td>
                  <td>
                    <span className="roster-score-val">
                      {p.finalScore !== null ? `${p.finalScore}/100` : "Pending"}
                    </span>
                  </td>
                  <td>
                    <span className={`roster-grade-badge grade-${p.grade.toLowerCase().replace(/\s+/g, '-')}`}>
                      {p.grade}
                    </span>
                  </td>
                  <td>
                    {p.hasCertificate ? (
                      <span className="roster-cert-badge verified" title={p.certificateSerial}>
                        <CheckCircle2 size={12} /> Issued
                      </span>
                    ) : (
                      <span className="roster-cert-badge uncertified">Pending</span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredRoster.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">
                    No projects found for the selected specialization filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AccreditationReports;
