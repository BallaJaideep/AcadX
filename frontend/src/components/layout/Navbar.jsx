import { useState, useRef, useEffect } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { Menu, X, User, LogOut, ChevronDown, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { fileUrl } from "../../utils/fileUrl";
import "./Navbar.css";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileDropdownRef = useRef(null);
  const role = user?.role;

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target)) {
        setIsProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsProfileMenuOpen(false);
      }
    };

    if (isProfileMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  const handleLogout = () => {
    logout();
    setIsMenuOpen(false);
    setIsProfileMenuOpen(false);
    navigate("/");
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
    setIsProfileMenuOpen(false);
  };

  const renderLink = (to, label) => {
    const isResumeStudio = to === "/student/resume-studio";
    const isCustomActive = isResumeStudio ? location.pathname.startsWith("/student/resume-studio") : false;

    return (
      <NavLink
        to={to}
        onClick={closeMenu}
        className={({ isActive }) =>
          `acadx-nav-link ${isResumeStudio ? "resume-studio-link" : ""} ${isActive || isCustomActive ? "active" : ""}`
        }
      >
        {label}
      </NavLink>
    );
  };

  return (
    <header className={`acadx-navbar ${isMenuOpen ? "drawer-open" : ""}`}>
      <div className="nav-container">

        {/* LEFT: Branding */}
        <div className="nav-left">
          <div className="nav-branding" onClick={() => { closeMenu(); navigate("/"); }}>
            {/* Shield SVG */}
            <svg width="34" height="34" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
              <defs>
                <linearGradient id="db-bgSq" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#1e1253"/>
                  <stop offset="100%" stopColor="#3b1fa8"/>
                </linearGradient>
                <linearGradient id="db-shieldG" x1="18" y1="5" x2="18" y2="31" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="rgba(167,139,250,0.35)"/>
                  <stop offset="100%" stopColor="rgba(109,40,217,0.15)"/>
                </linearGradient>
                <linearGradient id="db-boltG" x1="18" y1="9" x2="18" y2="29" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff"/>
                  <stop offset="100%" stopColor="#c4b5fd"/>
                </linearGradient>
              </defs>
              <rect width="36" height="36" rx="10" fill="url(#db-bgSq)"/>
              <ellipse cx="18" cy="2" rx="12" ry="4" fill="rgba(139,92,246,0.25)"/>
              <path
                d="M18 6 L28 10.5 V20 C28 25.8 18 31 18 31 C18 31 8 25.8 8 20 V10.5 Z"
                fill="url(#db-shieldG)"
                stroke="rgba(167,139,250,0.5)"
                strokeWidth="1.2"
              />
              <path
                d="M21 9.5 L14.5 20 H19.5 L15.5 28.5 L24.5 17 H19.5 Z"
                fill="url(#db-boltG)"
              />
            </svg>
            <h1 className="nav-logo">AcadX</h1>
          </div>
        </div>

        {/* CENTER: Navigation Links (Desktop) */}
        <div className="nav-center desktop-only">
          {role === "student" && (
            <nav className="nav-menu">
              {renderLink("/student/dashboard", "Dashboard")}
              {renderLink("/student/create-project", "Initiate Track")}
              {renderLink("/student/requests", "Mentor Requests")}
              {renderLink("/milestones", "Milestones")}
              {renderLink("/portfolio", "Portfolio")}
              {renderLink("/student/resume-studio", "Resume Studio ✦")}
            </nav>
          )}

          {["faculty", "admin"].includes(role) && (
            <nav className="nav-menu">
              {renderLink("/faculty/dashboard", "Mentoring Dashboard")}
              {renderLink("/milestones", "Milestones")}
            </nav>
          )}

          {["hod", "admin"].includes(role) && (
            <nav className="nav-menu">
              {renderLink("/hod/dashboard", "Analytics")}
              {renderLink("/hod/faculty-directory", "Faculty Audit")}
              {renderLink("/hod/student-directory", "Student Directory")}
              {renderLink("/hod/complaints", "Complaints")}
            </nav>
          )}
        </div>

        {/* RIGHT: Profile Control + Logout (Desktop) */}
        <div className="nav-right desktop-only">
          {user?.role && (
            <div className="nav-profile-wrapper" ref={profileDropdownRef}>
              <button
                type="button"
                className={`nav-profile-trigger ${isProfileMenuOpen ? "active" : ""}`}
                onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                aria-expanded={isProfileMenuOpen}
                aria-haspopup="true"
                aria-label="User Profile Menu"
              >
                <div className={`nav-avatar-icon ${user.role.toLowerCase()}`}>
                  {user.profilePhoto ? (
                    <img
                      src={fileUrl(user.profilePhoto)}
                      alt={user.name || "Profile"}
                      className="nav-avatar-img"
                    />
                  ) : (
                    <User size={17} />
                  )}
                </div>
                <div className="user-profile-summary">
                  <span className="user-name-meta">{user.name || "User"}</span>
                  <span className={`role-badge ${user.role.toLowerCase()}`}>
                    {user.role}
                  </span>
                </div>
                <ChevronDown size={14} className={`nav-dropdown-chevron ${isProfileMenuOpen ? "rotated" : ""}`} />
              </button>

              {/* MODERN PROFILE DROPDOWN */}
              {isProfileMenuOpen && (
                <div className="acadx-profile-dropdown" role="menu">
                  <div className="dropdown-user-header">
                    <div className={`dropdown-avatar ${user.role.toLowerCase()}`}>
                      {user.profilePhoto ? (
                        <img
                          src={fileUrl(user.profilePhoto)}
                          alt={user.name}
                          className="dropdown-avatar-img"
                        />
                      ) : (
                        <User size={20} />
                      )}
                    </div>
                    <div className="dropdown-user-details">
                      <div className="dropdown-user-name">{user.name}</div>
                      <div className="dropdown-user-sub">
                        <span className={`role-badge ${user.role.toLowerCase()}`}>
                          {user.role}
                        </span>
                        {user.department && (
                          <span className="dropdown-dept-tag">{user.department}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="dropdown-divider"></div>

                  <div className="dropdown-actions">
                    <button
                      type="button"
                      className="dropdown-item"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        navigate("/profile");
                      }}
                      role="menuitem"
                    >
                      <User size={16} className="dropdown-item-icon" />
                      <span>My Profile</span>
                    </button>

                    {role === "student" && (
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          navigate("/portfolio");
                        }}
                        role="menuitem"
                      >
                        <Sparkles size={16} className="dropdown-item-icon" />
                        <span>Career Portfolio</span>
                      </button>
                    )}
                  </div>

                  <div className="dropdown-divider"></div>

                  <button
                    type="button"
                    className="dropdown-item dropdown-logout-item"
                    onClick={handleLogout}
                    role="menuitem"
                  >
                    <LogOut size={16} className="dropdown-item-icon" />
                    <span>Logout System</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="nav-divider"></div>

          <button className="nav-logout-btn" onClick={handleLogout} title="Logout System">
            <span>Logout</span>
          </button>
        </div>

        {/* MOBILE TOGGLE */}
        <button className="nav-mobile-toggle" onClick={() => setIsMenuOpen(!isMenuOpen)}>
          {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

      </div>

      {/* MOBILE DRAWER OVERLAY */}
      <div className={`nav-mobile-drawer ${isMenuOpen ? "active" : ""}`}>
        <div className="drawer-content">
          <div
            className="drawer-user-header"
            onClick={() => {
              closeMenu();
              navigate("/profile");
            }}
            style={{ cursor: "pointer" }}
            title="View Profile"
          >
            <div className={`drawer-avatar-small ${user?.role?.toLowerCase()}`}>
              {user?.profilePhoto ? (
                <img src={fileUrl(user.profilePhoto)} alt="Avatar" className="drawer-avatar-img" />
              ) : (
                <User size={18} />
              )}
            </div>
            <div className="drawer-user-info">
              <span className="drawer-name">{user?.name}</span>
              <span className="drawer-role">{user?.role}</span>
            </div>
          </div>

          <nav className="drawer-nav">
            {renderLink("/profile", "My Profile")}

            {role === "student" && (
              <>
                {renderLink("/student/dashboard", "Dashboard")}
                {renderLink("/student/create-project", "Initiate Track")}
                {renderLink("/student/requests", "Mentor Requests")}
                {renderLink("/milestones", "Milestones")}
                {renderLink("/portfolio", "Portfolio")}
                {renderLink("/student/resume-studio", "Resume Studio ✦")}
              </>
            )}

            {["faculty", "admin"].includes(role) && (
              <>
                {renderLink("/faculty/dashboard", "Mentoring Dashboard")}
                {renderLink("/milestones", "Milestones")}
              </>
            )}

            {["hod", "admin"].includes(role) && (
              <>
                {renderLink("/hod/dashboard", "Analytics")}
                {renderLink("/hod/faculty-directory", "Faculty Audit")}
                {renderLink("/hod/student-directory", "Student Directory")}
                {renderLink("/hod/complaints", "Complaints")}
              </>
            )}
            
            <div className="drawer-divider"></div>
            
            <button className="drawer-logout-btn" onClick={handleLogout}>
              Logout System
            </button>
          </nav>
        </div>
        <div className="drawer-backdrop" onClick={closeMenu}></div>
      </div>
    </header>
  );
};

export default Navbar;