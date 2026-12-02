import { useState } from "react";
import api from "../../api/client";
import { 
  X, Save, Plus, Trash2, Calendar, Clock, Layers, 
  Sparkles, CheckCircle, AlertTriangle 
} from "lucide-react";
import "./FacultyMilestoneEditorModal.css";

const FacultyMilestoneEditorModal = ({ milestone, projectId, onClose, onSaved }) => {
  const [title, setTitle] = useState(milestone.title || "");
  const [description, setDescription] = useState(milestone.description || "");
  const [weekNumber, setWeekNumber] = useState(milestone.weekNumber || 1);
  const [dueDate, setDueDate] = useState(
    milestone.dueDate ? new Date(milestone.dueDate).toISOString().split("T")[0] : ""
  );
  
  // Deliverables
  const [deliverables, setDeliverables] = useState(
    Array.isArray(milestone.deliverables) && milestone.deliverables.length > 0
      ? milestone.deliverables
      : []
  );
  const [newDeliverable, setNewDeliverable] = useState("");

  // Tasks
  const [tasks, setTasks] = useState(Array.isArray(milestone.tasks) ? milestone.tasks : []);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskHours, setNewTaskHours] = useState(4);
  const [newTaskComplexity, setNewTaskComplexity] = useState("MEDIUM");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleAddDeliverable = () => {
    if (!newDeliverable.trim()) return;
    setDeliverables([...deliverables, newDeliverable.trim()]);
    setNewDeliverable("");
  };

  const handleRemoveDeliverable = (idx) => {
    setDeliverables(deliverables.filter((_, i) => i !== idx));
  };

  const handleAddTask = async () => {
    if (!newTaskTitle.trim()) return;
    try {
      const res = await api.post("/tasks", {
        projectId,
        milestoneId: milestone._id,
        title: newTaskTitle.trim(),
        estimatedHours: Number(newTaskHours) || 4,
        complexity: newTaskComplexity,
      });
      if (res.data?.task) {
        setTasks([...tasks, res.data.task]);
        setNewTaskTitle("");
        setNewTaskHours(4);
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to add task");
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks(tasks.filter((t) => t._id !== taskId));
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to delete task");
    }
  };

  const handleSaveMilestone = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Milestone title is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await api.put(`/milestones/${milestone._id}`, {
        title,
        description,
        weekNumber: Number(weekNumber),
        phase: `Week ${weekNumber}`,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        deliverables,
      });

      onSaved();
      onClose();
    } catch (err) {
      console.error("Save milestone error:", err);
      setError(err?.response?.data?.message || "Failed to save milestone changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMilestone = async () => {
    if (!window.confirm(`Are you sure you want to delete "${milestone.title}" and all its tasks?`)) {
      return;
    }

    try {
      setSaving(true);
      await api.delete(`/milestones/${milestone._id}`);
      onSaved();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to delete milestone.");
      setSaving(false);
    }
  };

  return (
    <div className="fme-modal-backdrop" onClick={onClose}>
      <div className="fme-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="fme-modal-header">
          <div className="fme-modal-title-box">
            <div className="fme-badge-ai">
              {milestone.isAiGenerated ? <Sparkles size={13} /> : <Layers size={13} />}
              {milestone.isAiGenerated ? "AI Recommended Phase" : "Custom Phase"}
            </div>
            <h2>Edit Milestone & Tasks</h2>
          </div>
          <button className="fme-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="fme-alert-error">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Content Body */}
        <form onSubmit={handleSaveMilestone} className="fme-modal-form">
          <div className="fme-grid-2col">
            <div className="fme-form-group">
              <label>Milestone Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Phase 1: Architecture & Data Modeling"
                required
              />
            </div>
            <div className="fme-form-group">
              <label>Week / Phase Number</label>
              <input
                type="number"
                min="1"
                max="52"
                value={weekNumber}
                onChange={(e) => setWeekNumber(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="fme-form-group">
            <label>Description & Scope</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the technical objectives and focus of this academic phase..."
            />
          </div>

          <div className="fme-form-group">
            <label><Calendar size={14} /> Target Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          {/* Deliverables Section */}
          <div className="fme-section-block">
            <label className="fme-section-title">
              <CheckCircle size={15} /> Deliverables & Expected Outcomes
            </label>
            <div className="fme-tags-row">
              {deliverables.map((item, idx) => (
                <span key={idx} className="fme-deliverable-chip">
                  {item}
                  <button type="button" onClick={() => handleRemoveDeliverable(idx)}>
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            <div className="fme-inline-add">
              <input
                type="text"
                value={newDeliverable}
                onChange={(e) => setNewDeliverable(e.target.value)}
                placeholder="Add deliverable (e.g., Schema migration script, Auth API)..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddDeliverable();
                  }
                }}
              />
              <button type="button" className="fme-btn-secondary" onClick={handleAddDeliverable}>
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          {/* Tasks Section */}
          <div className="fme-section-block">
            <label className="fme-section-title">
              <Clock size={15} /> Associated Technical Tasks ({tasks.length})
            </label>
            <div className="fme-tasks-table">
              {tasks.length === 0 ? (
                <div className="fme-empty-tasks">No tasks added for this phase yet.</div>
              ) : (
                tasks.map((task) => (
                  <div key={task._id} className="fme-task-row">
                    <div className="fme-task-info">
                      <span className="fme-task-name">{task.title}</span>
                      <div className="fme-task-meta">
                        <span className={`fme-complexity-tag ${task.complexity?.toLowerCase() || 'medium'}`}>
                          {task.complexity || 'MEDIUM'}
                        </span>
                        <span>{task.estimatedHours || 4} hrs</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="fme-task-delete-btn"
                      onClick={() => handleDeleteTask(task._id)}
                      title="Delete Task"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Add New Task Form */}
            <div className="fme-add-task-grid">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="New task title..."
              />
              <input
                type="number"
                min="1"
                max="80"
                value={newTaskHours}
                onChange={(e) => setNewTaskHours(e.target.value)}
                placeholder="Hours"
                style={{ width: "80px" }}
              />
              <select
                value={newTaskComplexity}
                onChange={(e) => setNewTaskComplexity(e.target.value)}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
              <button type="button" className="fme-btn-secondary" onClick={handleAddTask}>
                <Plus size={14} /> Add Task
              </button>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="fme-modal-footer">
            <button
              type="button"
              className="fme-btn-danger"
              onClick={handleDeleteMilestone}
              disabled={saving}
            >
              <Trash2 size={15} /> Delete Phase
            </button>

            <div className="fme-footer-right">
              <button type="button" className="fme-btn-ghost" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="fme-btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? "Saving..." : "Save Milestone"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FacultyMilestoneEditorModal;
