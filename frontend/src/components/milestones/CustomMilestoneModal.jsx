import { useState } from "react";
import api from "../../api/client";
import { X, Plus, Layers, AlertTriangle } from "lucide-react";
import "./FacultyMilestoneEditorModal.css";

const CustomMilestoneModal = ({ projectId, nextWeekNumber, onClose, onCreated }) => {
  const [title, setTitle] = useState(`Phase ${nextWeekNumber}: `);
  const [description, setDescription] = useState("");
  const [weekNumber, setWeekNumber] = useState(nextWeekNumber);
  const [dueDate, setDueDate] = useState("");
  const [deliverables, setDeliverables] = useState([]);
  const [newDeliverable, setNewDeliverable] = useState("");
  const [tasks, setTasks] = useState([]);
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

  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return;
    setTasks([
      ...tasks,
      {
        title: newTaskTitle.trim(),
        estimatedHours: Number(newTaskHours) || 4,
        complexity: newTaskComplexity,
      },
    ]);
    setNewTaskTitle("");
    setNewTaskHours(4);
  };

  const handleRemoveTask = (idx) => {
    setTasks(tasks.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Milestone title is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await api.post(`/milestones/project/${projectId}/custom`, {
        title,
        description,
        weekNumber: Number(weekNumber),
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        deliverables,
        tasks,
      });

      onCreated();
      onClose();
    } catch (err) {
      console.error("Custom milestone creation error:", err);
      setError(err?.response?.data?.message || "Failed to create milestone.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fme-modal-backdrop" onClick={onClose}>
      <div className="fme-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="fme-modal-header">
          <div className="fme-modal-title-box">
            <div className="fme-badge-ai">
              <Layers size={13} /> Custom Academic Phase
            </div>
            <h2>Add Custom Milestone</h2>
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

        <form onSubmit={handleSubmit} className="fme-modal-form">
          <div className="fme-grid-2col">
            <div className="fme-form-group">
              <label>Milestone Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Phase 3: Middleware & Security Audit"
                required
              />
            </div>
            <div className="fme-form-group">
              <label>Week Number</label>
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
              placeholder="Describe the technical requirements of this phase..."
            />
          </div>

          <div className="fme-form-group">
            <label>Target Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          {/* Deliverables */}
          <div className="fme-section-block">
            <label className="fme-section-title">Deliverables</label>
            <div className="fme-tags-row">
              {deliverables.map((d, i) => (
                <span key={i} className="fme-deliverable-chip">
                  {d}
                  <button type="button" onClick={() => handleRemoveDeliverable(i)}>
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
                placeholder="Add deliverable..."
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

          {/* Initial Tasks */}
          <div className="fme-section-block">
            <label className="fme-section-title">Initial Tasks ({tasks.length})</label>
            <div className="fme-tasks-table">
              {tasks.map((t, idx) => (
                <div key={idx} className="fme-task-row">
                  <div className="fme-task-info">
                    <span className="fme-task-name">{t.title}</span>
                    <div className="fme-task-meta">
                      <span className={`fme-complexity-tag ${t.complexity.toLowerCase()}`}>
                        {t.complexity}
                      </span>
                      <span>{t.estimatedHours} hrs</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="fme-task-delete-btn"
                    onClick={() => handleRemoveTask(idx)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="fme-add-task-grid">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Task title..."
              />
              <input
                type="number"
                min="1"
                max="80"
                value={newTaskHours}
                onChange={(e) => setNewTaskHours(e.target.value)}
                placeholder="Hrs"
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

          <div className="fme-modal-footer">
            <div />
            <div className="fme-footer-right">
              <button type="button" className="fme-btn-ghost" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="fme-btn-primary" disabled={saving}>
                <Plus size={15} /> {saving ? "Creating..." : "Create Milestone"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomMilestoneModal;
