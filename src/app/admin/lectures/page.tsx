"use client";

import { useState, useEffect } from "react";
import styles from "./Lectures.module.css";
import ThumbnailField from "@/components/admin/ThumbnailField";
import { resolveLectureThumbnail, validateThumbnailInput } from "@/lib/thumbnail";

interface Batch {
  id: string;
  name: string;
  thumbnailUrl?: string | null;
}

interface Lecture {
  id: string;
  title: string;
  subject: string;
  faculty: string;
  date: string;
  duration: number | null;
  meetLink: string | null;
  driveVideoId: string | null;
  thumbnailUrl?: string | null;
  status: string;
  batchId: string;
  batch: Batch;
}

export default function LecturesPage() {
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLecture, setEditingLecture] = useState<Lecture | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkThumbnailUrl, setBulkThumbnailUrl] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  
  const [formData, setFormData] = useState({ 
    title: "", 
    subject: "", 
    faculty: "", 
    date: "", 
    duration: "", 
    status: "Scheduled", 
    driveVideoId: "", 
    meetLink: "", 
    thumbnailUrl: "",
    batchId: "" 
  });

  const fetchData = async () => {
    try {
      const [lecturesRes, batchesRes] = await Promise.all([
        fetch("/api/admin/lectures"),
        fetch("/api/admin/batches")
      ]);
      
      if (lecturesRes.ok && batchesRes.ok) {
        setLectures(await lecturesRes.json());
        setBatches(await batchesRes.json());
      }
    } catch {
      console.error("Failed to fetch data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/admin/lectures"), fetch("/api/admin/batches")])
      .then(async ([lecturesRes, batchesRes]) => {
        if (active && lecturesRes.ok && batchesRes.ok) {
          const [lecturesData, batchesData] = await Promise.all([
            lecturesRes.json(),
            batchesRes.json(),
          ]);
          if (active) {
            setLectures(lecturesData);
            setBatches(batchesData);
          }
        }
      })
      .catch(() => {
        console.error("Failed to fetch data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openModal = (lecture?: Lecture) => {
    if (lecture) {
      setEditingLecture(lecture);
      setFormData({
        title: lecture.title,
        subject: lecture.subject,
        faculty: lecture.faculty,
        date: new Date(lecture.date).toISOString().split('T')[0],
        duration: lecture.duration ? lecture.duration.toString() : "",
        status: lecture.status,
        driveVideoId: lecture.driveVideoId || "",
        meetLink: lecture.meetLink || "",
        thumbnailUrl: lecture.thumbnailUrl || "",
        batchId: lecture.batchId,
      });
    } else {
      setEditingLecture(null);
      setFormData({ 
        title: "", subject: "", faculty: "", date: "", duration: "", 
        status: "Scheduled", driveVideoId: "", meetLink: "", thumbnailUrl: "", batchId: batches.length > 0 ? batches[0].id : "" 
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const thumbCheck = validateThumbnailInput(formData.thumbnailUrl);
    if (!thumbCheck.valid) {
      alert(thumbCheck.error);
      return;
    }

    const url = editingLecture ? `/api/admin/lectures/${editingLecture.id}` : "/api/admin/lectures";
    const method = editingLecture ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          thumbnailUrl: thumbCheck.normalized || "",
        }),
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchData();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save lecture");
      }
    } catch {
      alert("Network error while saving lecture");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this lecture?")) return;
    
    try {
      const res = await fetch(`/api/admin/lectures/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSelectedIds((prev) => prev.filter((item) => item !== id));
        fetchData();
      } else {
        const data = await res.json().catch(() => null);
        alert(data?.error || "Failed to delete lecture");
      }
    } catch {
      alert("Network error while deleting lecture");
    }
  };

  const getStatusClass = (status: string) => {
    if (status === "Scheduled") return styles.scheduled;
    if (status === "Recording Available") return styles.available;
    return styles.review;
  };

  const filteredLectures = lectures.filter((lecture) => {
    const matchesBatch = batchFilter === "ALL" || lecture.batchId === batchFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      lecture.title.toLowerCase().includes(q) ||
      lecture.subject.toLowerCase().includes(q) ||
      lecture.faculty.toLowerCase().includes(q);
    return matchesBatch && matchesSearch;
  });

  const filteredIds = filteredLectures.map((l) => l.id);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkThumbnailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const thumbCheck = validateThumbnailInput(bulkThumbnailUrl);
    if (!thumbCheck.valid) {
      alert(thumbCheck.error);
      return;
    }

    setBulkSaving(true);
    try {
      const res = await fetch("/api/admin/lectures/bulk-thumbnail", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lectureIds: selectedIds,
          thumbnailUrl: thumbCheck.normalized || "",
        }),
      });

      if (res.ok) {
        setIsBulkModalOpen(false);
        setSelectedIds([]);
        setBulkThumbnailUrl("");
        fetchData();
      } else {
        const data = await res.json().catch(() => null);
        alert(data?.error || "Failed to update lecture thumbnails");
      }
    } catch {
      alert("Network error while updating thumbnails");
    } finally {
      setBulkSaving(false);
    }
  };

  if (loading) return <div style={{ padding: "2rem" }}>Loading lectures...</div>;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.title}>
          <h1>Lectures</h1>
          <p>Manage lecture details, schedules, and bootcamp thumbnails</p>
        </div>
        <button className={`primary-button ${styles.addBtn}`} onClick={() => openModal()}>
          ➕ New Lecture
        </button>
      </div>

      <div className={styles.toolbar}>
        <input
          type="text"
          className={`form-input ${styles.searchInput}`}
          placeholder="Search lectures by title, bootcamp/subject, or faculty..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <select
          className={`form-input ${styles.filterSelect}`}
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
        >
          <option value="ALL">All Batches</option>
          {batches.map((batch) => (
            <option key={batch.id} value={batch.id}>
              {batch.name}
            </option>
          ))}
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div className={styles.bulkBar}>
          <span className={styles.bulkCount}>
            {selectedIds.length} lecture{selectedIds.length === 1 ? "" : "s"} selected
          </span>
          <div className={styles.bulkActions}>
            <button
              type="button"
              className="primary-button"
              style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}
              onClick={() => {
                setBulkThumbnailUrl("");
                setIsBulkModalOpen(true);
              }}
            >
              🖼️ Set Thumbnail ({selectedIds.length})
            </button>
            <button
              type="button"
              className={styles.cancelBtn}
              style={{ padding: "0.5rem 0.9rem", fontSize: "0.85rem" }}
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className={styles.card}>
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: "44px" }}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all filtered lectures"
                  />
                </th>
                <th>Title & Subject</th>
                <th>Batch</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLectures.map(lecture => (
                <tr key={lecture.id}>
                  <td>
                    <input
                      type="checkbox"
                      className={styles.checkbox}
                      checked={selectedIds.includes(lecture.id)}
                      onChange={() => toggleSelectOne(lecture.id)}
                      aria-label={`Select ${lecture.title}`}
                    />
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                      <div
                        style={{
                          width: "56px",
                          height: "32px",
                          borderRadius: "4px",
                          backgroundImage: `url("${resolveLectureThumbnail(lecture.thumbnailUrl, lecture.batch?.thumbnailUrl)}")`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                          border: "1px solid var(--color-border)",
                          flexShrink: 0,
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{lecture.title}</div>
                        <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>{lecture.subject} • {lecture.faculty}</div>
                      </div>
                    </div>
                  </td>
                  <td>{lecture.batch?.name}</td>
                  <td>
                    <div style={{ whiteSpace: "nowrap" }}>{new Date(lecture.date).toLocaleDateString()}</div>
                    {lecture.duration && <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>{lecture.duration} mins</div>}
                  </td>
                  <td>
                    <span className={`${styles.statusBadge} ${getStatusClass(lecture.status)}`}>
                      {lecture.status}
                    </span>
                  </td>
                  <td>
                    <div className={styles.actions}>
                      <button className={styles.actionBtn} onClick={() => openModal(lecture)} title="Edit">✏️</button>
                      <button className={styles.actionBtn} onClick={() => handleDelete(lecture.id)} title="Delete">🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredLectures.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "2rem" }}>No lectures found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>{editingLecture ? "Edit Lecture" : "Add New Lecture"}</h2>
              <button className={styles.closeBtn} onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className={styles.formGrid}>
                <div className={`form-group ${styles.fullWidth}`}>
                  <label className="form-label">Lecture Title</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required 
                    value={formData.title}
                    onChange={e => setFormData({...formData, title: e.target.value})}
                    placeholder="e.g. Intro to Java"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Subject</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required
                    value={formData.subject}
                    onChange={e => setFormData({...formData, subject: e.target.value})}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Faculty</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required
                    value={formData.faculty}
                    onChange={e => setFormData({...formData, faculty: e.target.value})}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Date</label>
                  <input 
                    type="date" 
                    className="form-input" 
                    required
                    value={formData.date}
                    onChange={e => setFormData({...formData, date: e.target.value})}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Duration (mins)</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    value={formData.duration}
                    onChange={e => setFormData({...formData, duration: e.target.value})}
                    placeholder="e.g. 90"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Assign to Batch</label>
                  <select 
                    className="form-input" 
                    required
                    value={formData.batchId}
                    onChange={e => setFormData({...formData, batchId: e.target.value})}
                  >
                    <option value="" disabled>Select Batch</option>
                    {batches.map(batch => (
                      <option key={batch.id} value={batch.id}>{batch.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select 
                    className="form-input" 
                    required
                    value={formData.status}
                    onChange={e => setFormData({...formData, status: e.target.value})}
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Recording Available">Recording Available</option>
                    <option value="Needs Review">Needs Review</option>
                  </select>
                </div>

                <div className={`form-group ${styles.fullWidth}`}>
                  <label className="form-label">Google Drive Video ID (Optional)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={formData.driveVideoId}
                    onChange={e => setFormData({...formData, driveVideoId: e.target.value})}
                    placeholder="e.g. 1A2b3C..."
                  />
                  <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                    Providing this will enable the embedded video player for students.
                  </p>
                </div>
                
                <div className={`form-group ${styles.fullWidth}`}>
                  <label className="form-label">Live Meet Link (Optional)</label>
                  <input 
                    type="url" 
                    className="form-input" 
                    value={formData.meetLink}
                    onChange={e => setFormData({...formData, meetLink: e.target.value})}
                    placeholder="e.g. https://meet.google.com/..."
                  />
                </div>

                <div className={styles.fullWidth}>
                  <ThumbnailField
                    label="Lecture Thumbnail Override (Optional)"
                    value={formData.thumbnailUrl}
                    onChange={thumbnailUrl => setFormData({ ...formData, thumbnailUrl })}
                    inheritedUrl={batches.find(b => b.id === formData.batchId)?.thumbnailUrl}
                    inheritedLabel="Inherit from Batch"
                    helperText="Leave on Inherit from Batch to use the batch thumbnail automatically, or customize for this lecture."
                  />
                </div>
              </div>

              <div className={styles.modalActions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button">{editingLecture ? "Save Changes" : "Create Lecture"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isBulkModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>Set Thumbnail for {selectedIds.length} Lecture{selectedIds.length === 1 ? "" : "s"}</h2>
              <button className={styles.closeBtn} onClick={() => setIsBulkModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleBulkThumbnailSubmit}>
              <ThumbnailField
                label="Bootcamp / Group Thumbnail"
                value={bulkThumbnailUrl}
                onChange={setBulkThumbnailUrl}
                inheritedLabel="Inherit from Batch"
                helperText="Applies this thumbnail to all selected lectures at once (great for separate bootcamps within the same batch). Choose 'Inherit from Batch' to clear overrides."
              />

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setIsBulkModalOpen(false)}
                  disabled={bulkSaving}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={bulkSaving}>
                  {bulkSaving ? "Applying..." : `Apply to ${selectedIds.length} Lecture${selectedIds.length === 1 ? "" : "s"}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
