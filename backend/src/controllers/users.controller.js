import User from "../models/user.model.js";
import Portfolio from "../models/Portfolio.model.js";
import path from "path";
import fs from "fs";

/* ======================================================
   GET FACULTY LIST
   GET /api/users/faculty
====================================================== */
export const getFacultyList = async (req, res) => {
  try {
    const faculty = await User.find({
      role: { $in: ["faculty", "hod"] },
      isActive: true,
    }).select("_id name email department currentLoad skills");

    return res.json({ users: faculty });
  } catch (error) {
    console.error("❌ getFacultyList error:", error.message);
    return res.status(500).json({
      message: "Failed to fetch faculty list",
    });
  }
};

/* ======================================================
   UPLOAD RESUME (STUDENT ONLY)
   POST /api/users/me/resume
====================================================== */
export const uploadResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Resume file is required",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // ✅ Persist resume path
    user.resumePath = `/uploads/resumes/${req.file.filename}`;
    await user.save();

    return res.json({
      message: "Resume uploaded successfully",
      resumePath: user.resumePath,
    });
  } catch (error) {
    console.error("❌ uploadResume error:", error.message);
    return res.status(500).json({
      message: "Resume upload failed",
    });
  }
};

/* ======================================================
   GET MY RESUME PATH
   GET /api/users/me/resume
====================================================== */
export const getMyResume = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ resumePath: user.resumePath });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch resume" });
  }
};

export const getStudentResume = async (req, res) => {
  try {
    const { studentId } = req.params;
    
    // Authorization check
    if (req.user.role !== "hod" && req.user.role !== "admin" && req.user._id.toString() !== studentId) {
        return res.status(403).json({ message: "Access denied" });
    }

    const user = await User.findById(studentId);
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({ resumePath: user.resumePath });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch student resume" });
  }
};

/* ======================================================
   DOWNLOAD RESUME
   GET /api/users/resume/download/:filename
====================================================== */
export const downloadResume = async (req, res) => {
  try {
    const { filename } = req.params;

    if (!filename) {
      return res.status(400).json({
        message: "Filename is required",
      });
    }

    const filePath = path.join(
      process.cwd(),
      "uploads",
      "resumes",
      filename
    );

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Resume not found",
      });
    }

    return res.download(filePath);
  } catch (error) {
    console.error("❌ downloadResume error:", error.message);
    return res.status(500).json({
      message: "Resume download failed",
    });
  }
};

/* ======================================================
   UPLOAD PROFILE PHOTO
   POST /api/users/me/photo
====================================================== */
export const uploadProfilePhotoController = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "Photo required" });
  }

  req.user.profilePhoto = `/uploads/profile-photos/${req.file.filename}`;
  await req.user.save();

  res.json({ photo: req.user.profilePhoto });
};

/* ======================================================
   GET USER PROFILE
   GET /api/users/profile
====================================================== */
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.json({ user });
  } catch (error) {
    console.error("❌ getProfile error:", error.message);
    return res.status(500).json({ message: "Failed to fetch profile" });
  }
};

/* ======================================================
   UPDATE USER PROFILE
   PUT /api/users/profile
====================================================== */
export const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // 🔒 1. STRICT ROLE IMMUTABILITY CHECK
    if (req.body.role && req.body.role.toLowerCase() !== user.role.toLowerCase()) {
      return res.status(400).json({
        message: "Role is strictly managed by AcadX and cannot be altered.",
      });
    }

    const { name, department, semester, registrationNumber, phone, skills } = req.body;

    // 2. Validate & update Name
    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (!trimmedName || trimmedName.length < 2) {
        return res.status(400).json({ message: "Legal name must be at least 2 characters" });
      }
      user.name = trimmedName;
    }

    // 3. Update Department
    if (department !== undefined) {
      user.department = department ? String(department).trim() : null;
    }

    // 4. Update Registration / Faculty ID
    if (registrationNumber !== undefined) {
      user.registrationNumber = String(registrationNumber).trim();
    }

    // 5. Update Phone
    if (phone !== undefined) {
      user.phone = String(phone).trim();
    }

    // 6. Handle Semester (Students only: 1-8)
    if (user.role === "student") {
      if (semester !== undefined) {
        const semNum = Number(semester);
        if (isNaN(semNum) || semNum < 1 || semNum > 8) {
          return res.status(400).json({ message: "Semester must be a valid number between 1 and 8" });
        }
        user.semester = semNum;
      }
    } else {
      // Faculty / HOD / Admin do not have semester
      user.semester = null;
    }

    // 7. Handle Skills (STUDENTS ONLY)
    let synchronizedSkills = false;
    if (user.role === "student") {
      if (skills !== undefined) {
        if (!Array.isArray(skills)) {
          return res.status(400).json({ message: "Skills must be provided as a list" });
        }

        // Case-insensitive normalization & deduplication
        const normalized = [];
        const seen = new Set();
        for (const raw of skills) {
          if (typeof raw === "string") {
            const trimmed = raw.trim();
            const lower = trimmed.toLowerCase();
            if (trimmed && !seen.has(lower) && trimmed.length <= 40) {
              seen.add(lower);
              normalized.push(trimmed);
            }
          }
        }

        user.skills = normalized;
        synchronizedSkills = true;

        // 🔥 CRITICAL: Direct synchronization with Portfolio model
        await Portfolio.findOneAndUpdate(
          { studentId: user._id },
          { $set: { skills: normalized } }
        );
      }
    } else {
      // Faculty must NOT have skills
      if (skills !== undefined && Array.isArray(skills) && skills.length > 0) {
        return res.status(400).json({ message: "Faculty accounts cannot have technical skills." });
      }
    }

    await user.save();

    const sanitizedUser = await User.findById(user._id).select("-password");

    return res.json({
      message: "Profile updated successfully",
      user: sanitizedUser,
      portfolioSynchronized: synchronizedSkills,
    });
  } catch (error) {
    console.error("❌ updateProfile error:", error.message);
    return res.status(500).json({ message: "Failed to update profile", error: error.message });
  }
};

