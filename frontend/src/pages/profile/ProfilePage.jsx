import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/client";
import { fileUrl } from "../../utils/fileUrl";
import {
  User as UserIcon,
  Mail,
  Phone,
  Hash,
  Building2,
  GraduationCap,
  ShieldCheck,
  Lock,
  Plus,
  X,
  Camera,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Save,
  ArrowLeft,
  Sparkles,
  Briefcase,
  Layers,
} from "lucide-react";
import Loader from "../../components/common/Loader";
import "./ProfilePage.css";

const ProfilePage = () => {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const isStudent = user?.role === "student";
  const isFaculty = ["faculty", "hod", "admin"].includes(user?.role);

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "", subText: "" });

  // Form state initialized from user
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    registrationNumber: "",
    department: "",
    semester: 1,
  });

  // Skills state (Students only)
  const [skills, setSkills] = useState([]);
  const [newSkillInput, setNewSkillInput] = useState("");

  const syncUserData = (userData) => {
    setFormData({
      name: userData.name || "",
      email: userData.email || "",
      phone: userData.phone || "",
      registrationNumber: userData.registrationNumber || "",
      department: userData.department || "",
      semester: userData.semester || 1,
    });
    setSkills(Array.isArray(userData.skills) ? [...userData.skills] : []);
  };

  // Load fresh profile on mount
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get("/users/profile");
        if (res.data?.user) {
          syncUserData(res.data.user);
          setUser(res.data.user);
        }
      } catch {
        // Fallback to existing auth user
        if (user) {
          syncUserData(user);
        }
      } finally {
        setFetching(false);
      }
    };

    fetchProfile();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "semester" ? Number(value) : value,
    }));
  };

  /* ─── Skill Tag Management ─── */
  const handleAddSkill = (e) => {
    if (e) e.preventDefault();
    const trimmed = newSkillInput.trim();
    if (!trimmed) return;

    if (trimmed.length > 40) {
      setMessage({
        type: "error",
        text: "Skill name is too long (maximum 40 characters)",
      });
      return;
    }

    const lower = trimmed.toLowerCase();
    const alreadyExists = skills.some((s) => s.toLowerCase() === lower);

    if (alreadyExists) {
      setMessage({
        type: "error",
        text: `Skill "${trimmed}" is already added`,
      });
      return;
    }

    setSkills((prev) => [...prev, trimmed]);
    setNewSkillInput("");
    setMessage({ type: "", text: "" });
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleSkillKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddSkill();
    }
  };

  /* ─── Profile Photo Upload ─── */
  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage({ type: "error", text: "Please select a valid image file." });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: "error", text: "Photo size exceeds 5MB limit." });
      return;
    }

    const fd = new FormData();
    fd.append("photo", file);

    try {
      setPhotoUploading(true);
      setMessage({ type: "", text: "" });
      const res = await api.post("/users/me/photo", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const updatedUser = { ...user, profilePhoto: res.data.photo };
      setUser(updatedUser);
      setMessage({
        type: "success",
        text: "Profile photo updated successfully",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to upload photo",
      });
    } finally {
      setPhotoUploading(false);
    }
  };

  /* ─── Cancel Edit Mode ─── */
  const handleCancel = () => {
    if (user) {
      syncUserData(user);
    }
    setIsEditing(false);
    setMessage({ type: "", text: "" });
  };

  /* ─── Save Changes ─── */
  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setMessage({ type: "", text: "" });

    try {
      const payload = {
        name: formData.name,
        phone: formData.phone,
        department: formData.department,
        registrationNumber: formData.registrationNumber,
      };

      if (isStudent) {
        payload.semester = Number(formData.semester);
        payload.skills = skills;
      }

      const res = await api.put("/users/profile", payload);
      const updatedUser = res.data.user;

      setUser(updatedUser);
      syncUserData(updatedUser);
      setIsEditing(false);

      setMessage({
        type: "success",
        text: "Profile updated successfully",
        subText:
          isStudent && res.data.portfolioSynchronized
            ? "Portfolio skills & ATS readiness synchronized automatically"
            : "",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to update profile",
      });
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <Loader
        type="regular"
        message="Loading your verified institutional records..."
        fullPage
      />
    );
  }

  return (
    <div className="acadx-profile-page">
      {/* Top Breadcrumb / Back Bar */}
      <div className="profile-top-bar">
        <button
          type="button"
          className="profile-back-btn"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={16} /> Back
        </button>
        <span className="profile-breadcrumb">
          Institutional Account / <strong>My Profile</strong>
        </span>
      </div>

      {/* Notification Banner */}
      {message.text && (
        <div
          className={`profile-alert ${
            message.type === "error" ? "alert-error" : "alert-success"
          } fade-in`}
        >
          <div className="alert-content">
            {message.type === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <div>
              <strong>{message.text}</strong>
              {message.subText && <p className="alert-subtext">{message.subText}</p>}
            </div>
          </div>
          <button
            type="button"
            className="alert-close"
            onClick={() => setMessage({ type: "", text: "" })}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ── HERO BANNER & HEADER ── */}
      <div className="profile-hero-card">
        <div className="hero-mesh-overlay"></div>
        <div className="profile-hero-inner">
          <div className="profile-avatar-wrapper">
            <div className="profile-avatar-ring">
              {user?.profilePhoto ? (
                <img
                  src={fileUrl(user.profilePhoto)}
                  alt={user?.name || "Profile"}
                  className="profile-avatar-image"
                />
              ) : (
                <div className={`profile-avatar-fallback ${user?.role?.toLowerCase()}`}>
                  <UserIcon size={44} />
                </div>
              )}
            </div>

            {/* Photo Upload Trigger */}
            <label
              className={`profile-avatar-upload-btn ${photoUploading ? "uploading" : ""}`}
              title="Upload new profile photo"
            >
              <Camera size={16} />
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={handlePhotoUpload}
                disabled={photoUploading}
              />
            </label>
          </div>

          <div className="profile-hero-info">
            <div className="hero-badge-row">
              <span className={`hero-role-pill ${user?.role?.toLowerCase()}`}>
                <ShieldCheck size={14} /> {user?.role?.toUpperCase()}
              </span>
              <span className="hero-security-pill">
                <Lock size={12} /> Managed by AcadX
              </span>
            </div>

            <h1 className="profile-user-name">{user?.name || "Anonymous User"}</h1>

            <div className="profile-hero-sub">
              {user?.department && (
                <span className="hero-sub-item">
                  <Building2 size={15} /> {user.department}
                </span>
              )}
              {isStudent && user?.semester && (
                <span className="hero-sub-item">
                  <GraduationCap size={15} /> Semester {user.semester}
                </span>
              )}
              {user?.registrationNumber && (
                <span className="hero-sub-item">
                  <Hash size={15} /> {isStudent ? "Reg No:" : "Faculty ID:"} {user.registrationNumber}
                </span>
              )}
            </div>
          </div>

          <div className="profile-hero-action">
            {!isEditing ? (
              <button
                type="button"
                className="profile-btn-primary"
                onClick={() => {
                  setIsEditing(true);
                  setMessage({ type: "", text: "" });
                }}
              >
                <Edit3 size={16} /> Edit Profile
              </button>
            ) : (
              <div className="profile-action-group">
                <button
                  type="button"
                  className="profile-btn-secondary"
                  onClick={handleCancel}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="profile-btn-primary"
                  onClick={handleSave}
                  disabled={loading}
                >
                  <Save size={16} /> {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── MAIN CONTENT GRID ── */}
      <form onSubmit={handleSave} className="profile-content-grid">
        {/* CARD 1: PERSONAL INFORMATION */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="card-header-icon indigo">
              <UserIcon size={18} />
            </div>
            <div>
              <h2 className="profile-card-title">Personal Information</h2>
              <p className="profile-card-desc">
                Primary contact and identity details registered with AcadX
              </p>
            </div>
          </div>

          <div className="profile-fields-grid">
            {/* Full Name */}
            <div className="profile-field-group">
              <label className="profile-label">
                Full Legal Name {isEditing && <span className="req-star">*</span>}
              </label>
              {isEditing ? (
                <div className="profile-input-wrapper">
                  <UserIcon size={16} className="field-icon" />
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="profile-input"
                    placeholder="e.g. John Doe"
                    required
                  />
                </div>
              ) : (
                <div className="profile-readonly-value">
                  <UserIcon size={15} className="readonly-icon" />
                  <span>{user?.name || "Not provided"}</span>
                </div>
              )}
            </div>

            {/* Email Address */}
            <div className="profile-field-group">
              <label className="profile-label">
                Institutional Email <span className="locked-tag"><Lock size={11} /> Immutable</span>
              </label>
              <div className="profile-readonly-value locked">
                <Mail size={15} className="readonly-icon" />
                <span>{user?.email || "Not provided"}</span>
              </div>
              <span className="field-hint">Used for official communication and account recovery</span>
            </div>

            {/* Phone Number */}
            <div className="profile-field-group">
              <label className="profile-label">Phone Number</label>
              {isEditing ? (
                <div className="profile-input-wrapper">
                  <Phone size={16} className="field-icon" />
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="profile-input"
                    placeholder="e.g. +1 555-0199 or 9876543210"
                  />
                </div>
              ) : (
                <div className="profile-readonly-value">
                  <Phone size={15} className="readonly-icon" />
                  <span>{user?.phone || "No phone number added"}</span>
                </div>
              )}
            </div>

            {/* Registration Number / Faculty ID */}
            <div className="profile-field-group">
              <label className="profile-label">
                {isStudent ? "Registration Number" : "Faculty / Employee ID"}
              </label>
              {isEditing ? (
                <div className="profile-input-wrapper">
                  <Hash size={16} className="field-icon" />
                  <input
                    type="text"
                    name="registrationNumber"
                    value={formData.registrationNumber}
                    onChange={handleInputChange}
                    className="profile-input"
                    placeholder={isStudent ? "e.g. 21BCE1024" : "e.g. FAC-CSE-042"}
                  />
                </div>
              ) : (
                <div className="profile-readonly-value">
                  <Hash size={15} className="readonly-icon" />
                  <span>{user?.registrationNumber || "Not specified"}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CARD 2: ACADEMIC / INSTITUTIONAL INFORMATION */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="card-header-icon purple">
              <GraduationCap size={18} />
            </div>
            <div>
              <h2 className="profile-card-title">
                {isStudent ? "Academic Information" : "Department & Role Oversight"}
              </h2>
              <p className="profile-card-desc">
                {isStudent
                  ? "Department enrollment, semester progress, and verified status"
                  : "Institutional designation, department assignment, and system status"}
              </p>
            </div>
          </div>

          <div className="profile-fields-grid">
            {/* Department */}
            <div className="profile-field-group">
              <label className="profile-label">Department / Faculty</label>
              {isEditing ? (
                <div className="profile-input-wrapper">
                  <Building2 size={16} className="field-icon" />
                  <input
                    type="text"
                    name="department"
                    value={formData.department}
                    onChange={handleInputChange}
                    className="profile-input"
                    placeholder="e.g. Computer Science & Engineering"
                  />
                </div>
              ) : (
                <div className="profile-readonly-value">
                  <Building2 size={15} className="readonly-icon" />
                  <span>{user?.department || "Unassigned"}</span>
                </div>
              )}
            </div>

            {/* Semester (Students Only) */}
            {isStudent && (
              <div className="profile-field-group">
                <label className="profile-label">
                  Current Semester {isEditing && <span className="req-star">*</span>}
                </label>
                {isEditing ? (
                  <div className="profile-input-wrapper">
                    <GraduationCap size={16} className="field-icon" />
                    <select
                      name="semester"
                      value={formData.semester}
                      onChange={handleInputChange}
                      className="profile-select"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={sem}>
                          Semester {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="profile-readonly-value">
                    <GraduationCap size={15} className="readonly-icon" />
                    <span>Semester {user?.semester || 1}</span>
                  </div>
                )}
              </div>
            )}

            {/* Faculty Mentoring Load (Faculty Only) */}
            {isFaculty && (
              <div className="profile-field-group">
                <label className="profile-label">Mentoring Load</label>
                <div className="profile-readonly-value">
                  <Briefcase size={15} className="readonly-icon" />
                  <span>
                    {user?.currentLoad !== undefined
                      ? `${user.currentLoad} Active Projects Mentored`
                      : "Standard Mentoring Capacity"}
                  </span>
                </div>
              </div>
            )}

            {/* Account Role (CRITICAL: NEVER EDITABLE FOR ANYONE) */}
            <div className="profile-field-group full-width">
              <label className="profile-label">
                Institutional Role <span className="locked-tag"><Lock size={11} /> Protected</span>
              </label>
              <div className="profile-role-locked-banner">
                <div className="role-locked-left">
                  <span className={`role-badge-large ${user?.role?.toLowerCase()}`}>
                    {user?.role?.toUpperCase()}
                  </span>
                  <div className="role-locked-text">
                    <strong>Institutional Access Managed by AcadX</strong>
                    <p>
                      Your account permissions and system access level cannot be modified directly.
                      Contact your institutional administrator for role adjustments.
                    </p>
                  </div>
                </div>
                <div className="role-lock-badge">
                  <Lock size={16} /> Locked
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 3: TECHNICAL SKILLS (STUDENTS ONLY) */}
        {isStudent && (
          <div className="profile-card full-span">
            <div className="profile-card-header">
              <div className="card-header-icon pink">
                <Sparkles size={18} />
              </div>
              <div>
                <h2 className="profile-card-title">Technical Skills & Competencies</h2>
                <p className="profile-card-desc">
                  Directly synchronized across your Career Portfolio, Resume Vault, and ATS
                  Readiness analysis.
                </p>
              </div>
            </div>

            <div className="skills-section-body">
              {/* Informative Synchronized Banner */}
              <div className="skills-sync-notice">
                <Sparkles size={16} className="notice-icon" />
                <span>
                  <strong>Unified Skill Graph:</strong> Any modifications made here instantly update
                  your Portfolio Core Competencies and power real-time ATS keyword matching.
                </span>
              </div>

              {/* Skills Tags Container */}
              <div className="skills-chips-wrapper">
                {skills.length > 0 ? (
                  skills.map((skill) => (
                    <div key={skill} className="skill-chip">
                      <span className="skill-dot"></span>
                      <span className="skill-text">{skill}</span>
                      {isEditing && (
                        <button
                          type="button"
                          className="skill-remove-btn"
                          onClick={() => handleRemoveSkill(skill)}
                          title={`Remove ${skill}`}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="skills-empty-state">
                    <Layers size={32} className="empty-icon" />
                    <p>No technical skills indexed yet.</p>
                    <span className="empty-sub">
                      {isEditing
                        ? "Use the input below to add your primary frameworks, languages, and tools."
                        : "Click 'Edit Profile' above to index your skills."}
                    </span>
                  </div>
                )}
              </div>

              {/* Add Skill Field (Available during Edit mode) */}
              {isEditing && (
                <div className="add-skill-control-row">
                  <div className="add-skill-input-wrapper">
                    <Plus size={16} className="add-skill-icon" />
                    <input
                      type="text"
                      value={newSkillInput}
                      onChange={(e) => setNewSkillInput(e.target.value)}
                      onKeyDown={handleSkillKeyDown}
                      placeholder="Add a skill (e.g. React, Node.js, Python, MongoDB)..."
                      className="add-skill-input"
                      maxLength={40}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSkill}
                    className="add-skill-btn"
                    disabled={!newSkillInput.trim()}
                  >
                    + Add Skill
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* BOTTOM ACTION BAR IN EDIT MODE */}
        {isEditing && (
          <div className="profile-bottom-bar full-span fade-in">
            <div className="bottom-bar-note">
              <span>You have unsaved changes in your institutional profile.</span>
            </div>
            <div className="bottom-bar-actions">
              <button
                type="button"
                className="profile-btn-secondary"
                onClick={handleCancel}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="profile-btn-primary"
                disabled={loading}
              >
                <Save size={16} /> {loading ? "Saving Records..." : "Save Changes"}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

export default ProfilePage;
