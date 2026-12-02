import React from "react";
import "./Loader.css";

/**
 * AcadX Premium Loading System — Final Animation Redesign
 * 
 * Distinct Loaders:
 * 1. AI LOADING ("AcadX Intelligence Core"):
 *    - Perfectly anchored central geometric core (Zero vertical shift or bouncing)
 *    - Independent inner energy ring, outer orbit, asynchronous data particles, and scanning arc
 *    - Contextual intelligence badge & status messaging
 * 
 * 2. NORMAL LOADING ("AcadX Institute Motion"):
 *    - Continuous, living architectural animation sequence
 *    - State 1: Blueprint wireframe build & column illumination (~800ms)
 *    - State 2: Soft gradient light sweep traveling Left -> Center -> Right
 *    - State 3: Masked digital transformation into research quadrangle/campanile
 *    - State 4: Seamless stabilization and infinite continuous loop (~3.2s total)
 *    - Zero static slideshow effect
 * 
 * @param {string} variant - 'regular' | 'ai' (aliases to type)
 * @param {string} type - 'regular' | 'ai'
 * @param {string} message - Contextual status message below loader
 * @param {string} size - 'sm' | 'md' | 'lg'
 * @param {boolean} fullPage - Viewport-centered layout
 * @param {boolean} overlay - Full-screen backdrop overlay for active operations
 * @param {string} className - Optional additional CSS classes
 */
const Loader = ({
  variant,
  type,
  message,
  size = "md",
  fullPage = false,
  overlay = false,
  className = "",
}) => {
  const mode = variant || type || "regular";
  const isAI = mode === "ai";

  // Contextual default messages
  const defaultMessage = isAI
    ? "AI is analyzing your project..."
    : "Synchronizing verified institutional records...";

  const displayMessage = message || defaultMessage;

  return (
    <div
      className={`acadx-loader-root ${isAI ? "loader-variant-ai" : "loader-variant-regular"} size-${size} ${
        fullPage ? "loader-fullpage" : ""
      } ${overlay ? "loader-overlay" : ""} ${className}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="acadx-loader-card">
        {/* ============================================================
            AI LOADER — "ACADX INTELLIGENCE CORE"
            Architecture:
            stage (fixed coordinate bounding box)
             ├── ambient glow (pulsing in place)
             ├── scanning arc (360° pure rotation around center)
             ├── outer orbit (counter-rotating broken orbit)
             ├── inner energy ring (smooth 360° rotation)
             ├── orbiting particles (6 asynchronous circular orbits)
             └── core-position-anchor (static center 50%, 50%)
                  └── core-animation (subtle scale 1 -> 1.03, anchored)
                       └── custom geometric crystal SVG
            ============================================================ */}
        {isAI ? (
          <div className="ai-loader-stage" aria-hidden="true">
            {/* Layer 6: Ambient Radial Energy Aura */}
            <div className="ai-ambient-glow" />

            {/* Layer 5: Scanning Intelligence Arc */}
            <div className="ai-scan-layer">
              <svg className="ai-scan-svg" viewBox="0 0 160 160" fill="none">
                <defs>
                  <linearGradient id="aiScanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#DB2777" stopOpacity="0.95" />
                    <stop offset="60%" stopColor="#7C3AED" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#4338CA" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 80,10 A 70,70 0 0,1 140,45"
                  stroke="url(#aiScanGrad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Layer 3: Outer Broken Orbit Track & Counter-Rotation */}
            <div className="ai-orbit-layer">
              <svg className="ai-orbit-svg" viewBox="0 0 160 160" fill="none">
                <circle
                  cx="80"
                  cy="80"
                  r="62"
                  stroke="rgba(124, 58, 237, 0.22)"
                  strokeWidth="1.2"
                  strokeDasharray="6 8 18 10 32 12"
                />
                {/* Orbital telemetry nodes */}
                <circle cx="80" cy="18" r="2.5" fill="#DB2777" className="orbit-node-glow" />
                <circle cx="142" cy="80" r="2" fill="#7C3AED" />
                <circle cx="80" cy="142" r="2.5" fill="#4338CA" className="orbit-node-glow" />
              </svg>
            </div>

            {/* Layer 2: Inner Rotating Energy Ring */}
            <div className="ai-inner-ring-layer">
              <svg className="ai-inner-ring-svg" viewBox="0 0 120 120" fill="none">
                <defs>
                  <linearGradient id="innerRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#4338CA" />
                    <stop offset="50%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#DB2777" />
                  </linearGradient>
                </defs>
                <circle
                  cx="60"
                  cy="60"
                  r="42"
                  stroke="url(#innerRingGrad)"
                  strokeWidth="1.5"
                  strokeDasharray="18 12 28 8"
                  opacity="0.78"
                />
              </svg>
            </div>

            {/* Layer 4: Asynchronous Data Particles */}
            <div className="ai-particles-layer">
              <div className="ai-particle-orbit p-orbit-1">
                <span className="ai-particle-dot p-dot-1" />
              </div>
              <div className="ai-particle-orbit p-orbit-2">
                <span className="ai-particle-dot p-dot-2" />
              </div>
              <div className="ai-particle-orbit p-orbit-3">
                <span className="ai-particle-dot p-dot-3" />
              </div>
              <div className="ai-particle-orbit p-orbit-4">
                <span className="ai-particle-dot p-dot-4" />
              </div>
              <div className="ai-particle-orbit p-orbit-5">
                <span className="ai-particle-dot p-dot-5" />
              </div>
              <div className="ai-particle-orbit p-orbit-6">
                <span className="ai-particle-dot p-dot-6" />
              </div>
            </div>

            {/* Layer 1 & Critical Positioning Fix: Fixed Center Anchor */}
            <div className="ai-core-anchor">
              {/* Internal scale pulse only — strictly anchored at center */}
              <div className="ai-core-pulse">
                <svg
                  className="ai-core-svg"
                  viewBox="0 0 64 64"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <defs>
                    <linearGradient id="aiCrystalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#4338CA" />
                      <stop offset="50%" stopColor="#7C3AED" />
                      <stop offset="100%" stopColor="#DB2777" />
                    </linearGradient>
                    <radialGradient id="aiCoreSpark" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="40%" stopColor="#DB2777" stopOpacity="0.85" />
                      <stop offset="80%" stopColor="#7C3AED" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#4338CA" stopOpacity="0" />
                    </radialGradient>
                    <filter id="coreGlowFilter" x="-20%" y="-20%" width="140%" height="140%">
                      <feGaussianBlur stdDeviation="2.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Outer Faceted Diamond */}
                  <polygon
                    points="32,6 56,32 32,58 8,32"
                    fill="rgba(67, 56, 202, 0.16)"
                    stroke="url(#aiCrystalGrad)"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                    filter="url(#coreGlowFilter)"
                  />

                  {/* Micro Internal Rotating Hexagonal Facet */}
                  <g className="ai-core-internal-spin">
                    <polygon
                      points="32,16 45,23 45,41 32,48 19,41 19,23"
                      fill="rgba(124, 58, 237, 0.25)"
                      stroke="url(#aiCrystalGrad)"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                  </g>

                  {/* Internal Diamond Matrix */}
                  <polygon
                    points="32,20 44,32 32,44 20,32"
                    fill="url(#aiCrystalGrad)"
                    opacity="0.82"
                  />

                  {/* Radiant High-Energy Nucleus */}
                  <circle cx="32" cy="32" r="5.5" fill="url(#aiCoreSpark)" />
                  <circle cx="32" cy="32" r="2" fill="#ffffff" />
                </svg>
              </div>
            </div>
          </div>
        ) : (
          /* ============================================================
              NORMAL LOADER — "ACADX INSTITUTE MOTION"
              Architecture:
              Continuous, living architectural sequence:
              Stage Frame
               ├── Ambient illumination
               ├── Viewport
               │    ├── State A: Grand Academic Facade (Fills + Wireframe)
               │    ├── State B: Research Quadrangle & Campanile (Reveal)
               │    ├── Left-to-Right Digital Light Sweep
               │    └── Architectural Illuminating Scanner Line
               └── Institutional Activity Bar
             ============================================================ */
          <div className="institute-motion-stage" aria-hidden="true">
            <div className="institute-card-frame">
              {/* Soft Ambient Aura */}
              <div className="inst-ambient-glow" />

              {/* Viewport for Continuous Architectural Transformations */}
              <div className="inst-viewport">
                {/* ── STATE A: GRAND ACADEMIC FACADE ── */}
                <div className="inst-facade-container facade-primary">
                  <svg className="inst-svg-facade" viewBox="0 0 140 90" fill="none">
                    <defs>
                      <linearGradient id="instPillarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#4338CA" />
                        <stop offset="50%" stopColor="#6366F1" />
                        <stop offset="100%" stopColor="#4338CA" />
                      </linearGradient>
                      <linearGradient id="instRoofGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#334155" />
                        <stop offset="50%" stopColor="#4338CA" />
                        <stop offset="100%" stopColor="#6366F1" />
                      </linearGradient>
                    </defs>

                    {/* Solid Structure Elements */}
                    <g className="inst-solid-fill">
                      {/* Tympanum Fill */}
                      <polygon points="25,32 70,12 115,32" fill="rgba(99, 102, 241, 0.08)" />
                      {/* Architrave Beam */}
                      <rect x="20" y="32" width="100" height="4.5" rx="1.5" fill="#4338CA" />
                      {/* 4 Pillars */}
                      <rect x="30" y="38" width="7" height="34" rx="1.5" fill="url(#instPillarGrad)" opacity="0.88" />
                      <rect x="50" y="38" width="7" height="34" rx="1.5" fill="url(#instPillarGrad)" opacity="0.94" />
                      <rect x="83" y="38" width="7" height="34" rx="1.5" fill="url(#instPillarGrad)" opacity="0.94" />
                      <rect x="103" y="38" width="7" height="34" rx="1.5" fill="url(#instPillarGrad)" opacity="0.88" />
                      {/* Central Entrance Portal Arch */}
                      <path d="M 61 72 V 51 Q 70 44 79 51 V 72 Z" fill="rgba(67, 56, 202, 0.14)" />
                      {/* Foundation Steps */}
                      <rect x="22" y="72" width="96" height="3.5" rx="1" fill="#4338CA" />
                      <rect x="16" y="75.5" width="108" height="4.5" rx="1.5" fill="#334155" />
                    </g>

                    {/* Architectural Blueprint Line Tracing */}
                    <g className="inst-wireframe-lines">
                      {/* Roof Outline */}
                      <path d="M 23 32 L 70 11 L 117 32" stroke="url(#instRoofGrad)" strokeWidth="2" strokeLinejoin="round" />
                      {/* Pediment Insignia */}
                      <circle cx="70" cy="24" r="3.5" stroke="#6366F1" strokeWidth="1.5" fill="rgba(255,255,255,0.85)" />
                      {/* Pillar Highlights */}
                      <line x1="33.5" y1="40" x2="33.5" y2="70" stroke="rgba(255,255,255,0.7)" strokeWidth="1" />
                      <line x1="53.5" y1="40" x2="53.5" y2="70" stroke="rgba(255,255,255,0.7)" strokeWidth="1" />
                      <line x1="86.5" y1="40" x2="86.5" y2="70" stroke="rgba(255,255,255,0.7)" strokeWidth="1" />
                      <line x1="106.5" y1="40" x2="106.5" y2="70" stroke="rgba(255,255,255,0.7)" strokeWidth="1" />
                      {/* Portal Archway Trim */}
                      <path d="M 61 72 V 51 Q 70 44 79 51 V 72" stroke="#6366F1" strokeWidth="1.5" fill="none" />
                    </g>
                  </svg>
                </div>

                {/* ── STATE B: CAMPUS RESEARCH QUADRANGLE & CAMPANILE ── */}
                <div className="inst-facade-container facade-secondary">
                  <svg className="inst-svg-facade" viewBox="0 0 140 90" fill="none">
                    <defs>
                      <linearGradient id="instTowerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#4338CA" />
                        <stop offset="50%" stopColor="#6366F1" />
                        <stop offset="100%" stopColor="#334155" />
                      </linearGradient>
                    </defs>
                    <g className="inst-solid-fill">
                      {/* Campanile Spire Roof */}
                      <polygon points="70,8 80,20 60,20" fill="rgba(67, 56, 202, 0.2)" stroke="#4338CA" strokeWidth="1.5" />
                      <line x1="70" y1="2" x2="70" y2="8" stroke="#4338CA" strokeWidth="2" strokeLinecap="round" />
                      {/* Belfry Chamber */}
                      <rect x="61" y="20" width="18" height="13" fill="#ffffff" stroke="#4338CA" strokeWidth="1.5" />
                      <rect x="65" y="23" width="4" height="7" rx="2" fill="#4338CA" />
                      <rect x="71" y="23" width="4" height="7" rx="2" fill="#4338CA" />
                      {/* Clock Chamber */}
                      <rect x="59" y="33" width="22" height="17" fill="#f8fafc" stroke="#4338CA" strokeWidth="1.5" />
                      <circle cx="70" cy="41.5" r="5.5" fill="#ffffff" stroke="#6366F1" strokeWidth="1.2" />
                      <line x1="70" y1="41.5" x2="70" y2="38.5" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
                      <line x1="70" y1="41.5" x2="73" y2="41.5" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
                      {/* Tower Shaft */}
                      <rect x="60" y="50" width="20" height="25" fill="#ffffff" stroke="#4338CA" strokeWidth="1.5" />
                      {/* Flanking Research Wings */}
                      <path d="M 24 54 L 60 54 L 60 75 L 24 75 Z" fill="rgba(99, 102, 241, 0.08)" stroke="#4338CA" strokeWidth="1.4" />
                      <path d="M 80 54 L 116 54 L 116 75 L 80 75 Z" fill="rgba(99, 102, 241, 0.08)" stroke="#4338CA" strokeWidth="1.4" />
                      {/* Wing Colonnade Slits */}
                      <line x1="33" y1="59" x2="33" y2="70" stroke="#6366F1" strokeWidth="1.5" />
                      <line x1="43" y1="59" x2="43" y2="70" stroke="#6366F1" strokeWidth="1.5" />
                      <line x1="53" y1="59" x2="53" y2="70" stroke="#6366F1" strokeWidth="1.5" />
                      <line x1="87" y1="59" x2="87" y2="70" stroke="#6366F1" strokeWidth="1.5" />
                      <line x1="97" y1="59" x2="97" y2="70" stroke="#6366F1" strokeWidth="1.5" />
                      <line x1="107" y1="59" x2="107" y2="70" stroke="#6366F1" strokeWidth="1.5" />
                      {/* Foundation Pavement */}
                      <rect x="20" y="75" width="100" height="4" rx="1.5" fill="#334155" />
                    </g>
                  </svg>
                </div>

                {/* ── STATE 2 & 3: DIGITAL LIGHT SWEEP (Left -> Center -> Right) ── */}
                <div className="inst-light-sweep" />

                {/* ── ARCHITECTURAL SCANNER LINE (Soft institutional scan) ── */}
                <div className="inst-architectural-beam" />
              </div>

              {/* Dynamic Institutional Activity Indicator */}
              <div className="inst-activity-bar">
                <div className="inst-activity-indicator" />
              </div>
            </div>
          </div>
        )}

        {/* ── STABLE CONTEXTUAL MESSAGE BLOCK ── */}
        <div className="acadx-loader-meta">
          {isAI && (
            <div className="ai-intelligence-badge">
              <span className="ai-badge-pulse-dot" />
              <span className="ai-badge-label">AcadX Intelligence Core</span>
            </div>
          )}
          <p className="acadx-loader-text">{displayMessage}</p>
          {isAI && (
            <div className="ai-quantum-track">
              <div className="ai-quantum-bar" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Loader;
