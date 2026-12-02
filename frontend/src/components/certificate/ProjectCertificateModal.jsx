import React, { useRef } from "react";
import { Award, Download, CheckCircle, ShieldCheck, X, ExternalLink, Printer } from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import "./ProjectCertificateModal.css";

const ProjectCertificateModal = ({ certificate, onClose }) => {
  const certRef = useRef(null);

  if (!certificate) return null;

  const handleDownloadPDF = async () => {
    if (!certRef.current) return;
    try {
      const canvas = await html2canvas(certRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("landscape", "mm", "a4");
      const imgWidth = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, "PNG", 0, (210 - imgHeight) / 2, imgWidth, imgHeight);
      pdf.save(`${certificate.serialNumber}_Certificate.pdf`);
    } catch (err) {
      console.error("Certificate PDF generation error:", err);
      alert("Failed to export certificate PDF.");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="cert-modal-backdrop" onClick={onClose}>
      <div className="cert-modal-dialog" onClick={(e) => e.stopPropagation()}>
        
        <div className="cert-modal-header">
          <h3 className="cert-modal-title">
            <Award size={22} color="#f59e0b" /> Academic Completion Certificate
          </h3>
          <button className="cert-close-btn" onClick={onClose} title="Close">
            <X size={20} />
          </button>
        </div>

        {/* Certificate Printable Canvas */}
        <div className="cert-paper" ref={certRef}>
          <div className="cert-watermark">ACADX</div>

          <div className="cert-univ-header">
            <h2 className="cert-univ-name">AcadX Institutional Academy</h2>
            <div className="cert-univ-sub">Department of {certificate.department || "Computer Science & Engineering"}</div>
          </div>

          <h1 className="cert-main-heading">Certificate of Project Completion</h1>
          <div className="cert-subtitle">This is to officially certify that</div>

          <div className="cert-student-name">{certificate.studentName}</div>

          <p className="cert-body-text">
            has successfully designed, developed, and defended the academic capstone engineering project entitled{" "}
            <strong className="cert-project-title">"{certificate.projectTitle}"</strong>, fulfilling all institutional
            curriculum standards, milestone deliverables, and technical defense requirements.
          </p>

          <div className="cert-grade-badge">
            Official Grade: {certificate.finalScore} / 100 • Verdict: {certificate.verdict || "OUTSTANDING"}
          </div>

          <div className="cert-footer-grid">
            <div className="cert-sig-block">
              <div className="cert-sig-line" />
              <div className="cert-sig-name">{certificate.mentorName || "Faculty Advisor"}</div>
              <div className="cert-sig-role">Presiding Faculty Mentor</div>
            </div>

            <div style={{ textAlign: "center" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "#16a34a", fontSize: "0.8rem", fontWeight: 700, marginBottom: 4 }}>
                <ShieldCheck size={16} /> Cryptographically Verified
              </div>
              <div className="cert-serial-tag">Serial: {certificate.serialNumber}</div>
              <div style={{ fontSize: "0.7rem", color: "#64748b", marginTop: 4 }}>
                Issued: {new Date(certificate.issuedAt || Date.now()).toLocaleDateString()}
              </div>
            </div>

            <div className="cert-sig-block">
              <div className="cert-sig-line" />
              <div className="cert-sig-name">Academic Dean & Board</div>
              <div className="cert-sig-role">Institutional Controller</div>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="cert-modal-actions">
          <button className="cert-btn cert-btn-ghost" onClick={handlePrint}>
            <Printer size={16} /> Print
          </button>
          <button className="cert-btn cert-btn-primary" onClick={handleDownloadPDF}>
            <Download size={16} /> Download Official PDF
          </button>
        </div>

      </div>
    </div>
  );
};

export default ProjectCertificateModal;
