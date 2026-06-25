import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  doc, onSnapshot, updateDoc, collection, deleteDoc
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { SHARED_ESSENTIALS } from '../components/EquipmentManager';
import MealPlanGrid from '../components/MealPlanGrid';
import ActivityPlanner from '../components/ActivityPlanner';
import { DEFAULT_MUST_HAVES } from '../data/mustHavesData';

// ── Helpers ───────────────────────────────────────────────────────────────────

// Handles both old participatingFamilies: string[]
// and new participatingFamilies: {familyId, adults, children}[]
function normalizeFamilies(participatingFamilies) {
  return (participatingFamilies || []).map((entry) =>
    typeof entry === 'string'
      ? { familyId: entry, adults: 0, children: 0 }
      : entry
  );
}

function getFamilyIds(participatingFamilies) {
  return normalizeFamilies(participatingFamilies).map((e) => e.familyId);
}

function toDateObj(ts) {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === 'function') return ts.toDate();
  return new Date(ts);
}

function formatDate(ts) {
  const d = toDateObj(ts);
  if (!d) return '';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function formatDateShort(ts) {
  const d = toDateObj(ts);
  if (!d) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateInput(ts) {
  const d = toDateObj(ts);
  if (!d) return '';
  return d.toISOString().split('T')[0];
}

/** Derive endDate from old campouts that only have numberOfNights */
function getEffectiveEndDate(campout) {
  if (campout.endDate) return campout.endDate;
  if (campout.startDate && campout.numberOfNights) {
    const start = toDateObj(campout.startDate);
    const end = new Date(start);
    end.setDate(end.getDate() + campout.numberOfNights);
    return end;
  }
  return null;
}

function calcNights(startInput, endInput) {
  if (!startInput || !endInput) return 0;
  const s = new Date(startInput + 'T12:00:00');
  const e = new Date(endInput + 'T12:00:00');
  return Math.max(0, Math.round((e - s) / 86400000));
}

// Aggregate ONLY "Shared Essentials" equipment from participating families
function aggregateEquipment(families) {
  const map = {};
  for (const family of families) {
    for (const item of (family.equipment || [])) {
      // normalise: old items may have stored 'shared essentials' (lowercase)
      const itemCat = item.category
        ? (item.category.toLowerCase() === 'shared essentials'
            ? SHARED_ESSENTIALS
            : item.category)
        : '';
      if (itemCat !== SHARED_ESSENTIALS) continue;
      const displayName = item.name || item.label || item.type || 'Unknown';
      const key = `${displayName}__${item.size || 'none'}`;
      if (map[key]) {
        map[key].quantity += item.quantity;
        map[key].families.push(family.name);
      } else {
        map[key] = {
          ...item,
          name: displayName,
          quantity: item.quantity,
          families: [family.name],
          compositeKey: `${family.id}_${item.id}`,
        };
      }
    }
  }
  return Object.values(map);
}

// ── Must Haves helpers ────────────────────────────────────────────────────────

/**
 * Returns the full Must Haves list for a campout, ensuring the 5 defaults
 * are always present even for campouts created before this feature existed.
 * Checked state from Firestore is preserved; custom items are appended.
 */
function getEffectiveMustHaves(campout) {
  const saved = campout.mustHaves || [];
  // Merge saved checked state into defaults
  const defaults = DEFAULT_MUST_HAVES.map((d) => {
    const match = saved.find((s) => s.id === d.id);
    return match ? { ...d, checked: match.checked } : { ...d };
  });
  // Append any custom (non-default) items saved for this campout
  const customs = saved.filter((s) => !s.isDefault);
  return [...defaults, ...customs];
}

// ── Attendance number input ───────────────────────────────────────────────────
function AttendanceInput({ label, value, onChange, onBlur, onFocus }) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="text-xs text-forest-500 w-14">{label}</span>
      <input
        type="number"
        min="0"
        value={value}
        onChange={(e) => onChange(Math.max(0, parseInt(e.target.value) || 0))}
        onBlur={onBlur}
        onFocus={onFocus}
        className="w-14 text-center border border-bark-300 rounded-lg px-1.5 py-1 text-sm
                   bg-cream-50 focus:border-forest-500 focus:ring-1 focus:ring-forest-500
                   focus:outline-none font-semibold text-forest-900"
      />
    </label>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function CampoutDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [campout, setCampout] = useState(null);
  const [allFamilies, setAllFamilies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('gear'); // 'gear' | 'meals' | 'activities'

  // Must Haves
  const [addMustHaveOpen, setAddMustHaveOpen] = useState(false);
  const [newMustHaveText, setNewMustHaveText] = useState('');

  // Local attendance state: { [familyId]: { adults, children } }
  const [attendance, setAttendance] = useState({});
  // Track which familyId input is focused so we don't reset while typing
  const focusedFamily = useRef(null);

  // ── Firestore listeners ──
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'campouts', id), (snap) => {
      if (!snap.exists()) { navigate('/campouts'); return; }
      setCampout({ id: snap.id, ...snap.data() });
      setLoading(false);
    });
    return unsub;
  }, [id, navigate]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'families'), (snap) => {
      setAllFamilies(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  // Sync attendance from Firestore, but skip fields the user is actively editing
  useEffect(() => {
    if (!campout) return;
    const normalized = normalizeFamilies(campout.participatingFamilies);
    setAttendance((prev) => {
      const next = {};
      for (const e of normalized) {
        if (focusedFamily.current === e.familyId) {
          // Keep whatever the user is typing
          next[e.familyId] = prev[e.familyId] ?? { adults: 0, children: 0 };
        } else {
          next[e.familyId] = { adults: e.adults ?? 0, children: e.children ?? 0 };
        }
      }
      return next;
    });
  }, [campout]);

  // ── Attendance handlers ──
  function handleAttendanceChange(familyId, field, value) {
    setAttendance((prev) => ({
      ...prev,
      [familyId]: { ...(prev[familyId] || { adults: 0, children: 0 }), [field]: value },
    }));
  }

  async function saveAttendance(familyId) {
    focusedFamily.current = null;
    const normalized = normalizeFamilies(campout.participatingFamilies);
    const localEntry = attendance[familyId] || { adults: 0, children: 0 };
    const updated = normalized.map((e) =>
      e.familyId === familyId ? { ...e, ...localEntry } : e
    );
    await updateDoc(doc(db, 'campouts', id), { participatingFamilies: updated });
  }

  // ── Family toggle ──
  async function toggleFamily(familyId) {
    const normalized = normalizeFamilies(campout.participatingFamilies);
    const isIn = normalized.some((e) => e.familyId === familyId);
    const updated = isIn
      ? normalized.filter((e) => e.familyId !== familyId)
      : [...normalized, { familyId, adults: 0, children: 0 }];
    await updateDoc(doc(db, 'campouts', id), { participatingFamilies: updated });
  }

  // ── Gear checklist ──
  async function toggleCheckedItem(compositeKey) {
    const current = campout.checkedItems || [];
    const updated = current.includes(compositeKey)
      ? current.filter((k) => k !== compositeKey)
      : [...current, compositeKey];
    await updateDoc(doc(db, 'campouts', id), { checkedItems: updated });
  }

  // ── Meals ──
  const saveMeals = useCallback(async (updatedMeals) => {
    await updateDoc(doc(db, 'campouts', id), { meals: updatedMeals });
  }, [id]);

  const saveActivities = useCallback(async (updatedActivities) => {
    await updateDoc(doc(db, 'campouts', id), { activities: updatedActivities });
  }, [id]);

  // ── Must Haves ──
  async function toggleMustHave(itemId) {
    const current = getEffectiveMustHaves(campout);
    const updated = current.map((m) =>
      m.id === itemId ? { ...m, checked: !m.checked } : m
    );
    await updateDoc(doc(db, 'campouts', id), { mustHaves: updated });
  }

  async function addMustHaveItem() {
    const text = newMustHaveText.trim();
    if (!text) return;
    const current = getEffectiveMustHaves(campout);
    const newItem = {
      id: `custom-${uuidv4()}`,
      item: text,
      isDefault: false,
      checked: false,
    };
    await updateDoc(doc(db, 'campouts', id), { mustHaves: [...current, newItem] });
    setNewMustHaveText('');
    setAddMustHaveOpen(false);
  }

  async function deleteMustHaveItem(itemId) {
    const current = getEffectiveMustHaves(campout);
    const updated = current.filter((m) => m.id !== itemId);
    await updateDoc(doc(db, 'campouts', id), { mustHaves: updated });
  }

  // ── Edit campout details ──
  function openEdit() {
    setEditName(campout.name);
    setEditStartDate(formatDateInput(campout.startDate));
    setEditEndDate(formatDateInput(getEffectiveEndDate(campout)));
    setEditMode(true);
  }

  async function saveEdit(e) {
    e.preventDefault();
    setSaving(true);
    const nights = calcNights(editStartDate, editEndDate);
    await updateDoc(doc(db, 'campouts', id), {
      name: editName.trim(),
      startDate: new Date(editStartDate + 'T12:00:00'),
      endDate: new Date(editEndDate + 'T12:00:00'),
      numberOfNights: nights, // keep for backward compat with old card displays
    });
    setEditMode(false);
    setSaving(false);
  }

  // ── Delete campout ──
  async function handleDelete() {
    if (!window.confirm(`Delete "${campout.name}"? This cannot be undone.`)) return;
    await deleteDoc(doc(db, 'campouts', id));
    navigate('/campouts');
  }

  // ── Loading state ──
  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-forest-500">
        <p className="text-3xl mb-3">🌲</p>
        <p>Loading campout…</p>
      </div>
    );
  }

  // ── Derived data ──
  const participatingFamilyIds = getFamilyIds(campout.participatingFamilies);
  const participatingFamilies = allFamilies.filter((f) => participatingFamilyIds.includes(f.id));
  const nonParticipatingFamilies = allFamilies.filter((f) => !participatingFamilyIds.includes(f.id));

  const aggregated = aggregateEquipment(participatingFamilies);
  const checkedCount = (campout.checkedItems || []).length;
  const totalItems = aggregated.length;

  const effectiveMustHaves = getEffectiveMustHaves(campout);
  const mustHaveTotal = effectiveMustHaves.length;
  const mustHaveCheckedCount = effectiveMustHaves.filter((m) => m.checked).length;

  // Attendance totals from local state
  const totalAdults = Object.values(attendance).reduce((s, e) => s + (e.adults || 0), 0);
  const totalChildren = Object.values(attendance).reduce((s, e) => s + (e.children || 0), 0);
  const totalPeople = totalAdults + totalChildren;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      {/* Back link */}
      <Link to="/campouts" className="text-forest-600 hover:text-forest-800 text-sm font-medium">
        ← All Campouts
      </Link>

      {/* ── Header card ── */}
      <div className="card">
        {editMode ? (
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label className="label">Trip Name</label>
              <input
                className="input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Start Date</label>
                <input
                  type="date"
                  className="input"
                  value={editStartDate}
                  onChange={(e) => setEditStartDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">End Date</label>
                <input
                  type="date"
                  className="input"
                  value={editEndDate}
                  min={editStartDate}
                  onChange={(e) => setEditEndDate(e.target.value)}
                  required
                />
              </div>
            </div>
            {editStartDate && editEndDate && (
              <p className="text-sm text-forest-600">
                🌙 <span className="font-semibold">{calcNights(editStartDate, editEndDate)}</span> night{calcNights(editStartDate, editEndDate) !== 1 ? 's' : ''} (calculated)
              </p>
            )}
            <div className="flex gap-2">
              <button type="submit" className="btn-primary btn-sm" disabled={saving}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setEditMode(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-3xl font-display font-bold text-forest-800">{campout.name}</h2>
              {(() => {
                const effEnd = getEffectiveEndDate(campout);
                const nights = effEnd
                  ? Math.round((toDateObj(effEnd) - toDateObj(campout.startDate)) / 86400000)
                  : campout.numberOfNights || 0;
                return (
                  <p className="text-forest-600 mt-1 flex flex-wrap items-center gap-x-1">
                    📅 {formatDate(campout.startDate)}
                    {effEnd && (
                      <>
                        <span className="text-forest-400 mx-1">→</span>
                        {formatDate(effEnd)}
                      </>
                    )}
                    <span className="mx-1 text-forest-400">·</span>
                    🌙 {nights} night{nights !== 1 ? 's' : ''}
                    {totalPeople > 0 && (
                      <>
                        <span className="mx-1 text-forest-400">·</span>
                        👥 {totalPeople} attendee{totalPeople !== 1 ? 's' : ''}
                      </>
                    )}
                  </p>
                );
              })()}
            </div>
            <div className="flex gap-2">
              <button onClick={openEdit} className="btn-secondary btn-sm">✏️ Edit</button>
              {campout.createdBy === currentUser.uid && (
                <button onClick={handleDelete} className="btn-danger">🗑 Delete</button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Participating Families + Attendance Totals ── */}
      <section className="card">
        <h3 className="section-title mb-4">👨‍👩‍👧 Participating Families</h3>

        <div className="flex gap-6 flex-col lg:flex-row lg:items-start">
          {/* Left: family list */}
          <div className="flex-1 space-y-2">
            {/* Families currently IN the campout */}
            {participatingFamilies.length === 0 && nonParticipatingFamilies.length === 0 && (
              <p className="text-sm text-forest-400 italic">No families in the system yet.</p>
            )}

            {participatingFamilies.map((family) => {
              const entry = attendance[family.id] || { adults: 0, children: 0 };
              return (
                <div
                  key={family.id}
                  className="rounded-xl border border-forest-300 bg-forest-50 overflow-hidden"
                >
                  {/* Family name row */}
                  <div className="flex items-center justify-between px-3 py-2 bg-forest-600 text-white">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-forest-400 flex items-center justify-center
                                      font-bold text-sm flex-shrink-0">
                        {family.name[0].toUpperCase()}
                      </div>
                      <span className="font-semibold text-sm">{family.name}</span>
                    </div>
                    <button
                      onClick={() => toggleFamily(family.id)}
                      className="text-forest-200 hover:text-white text-xs px-2 py-0.5 rounded
                                 hover:bg-forest-500 transition-colors"
                      title="Remove from campout"
                    >
                      ✕ Remove
                    </button>
                  </div>

                  {/* Attendance inputs */}
                  <div className="flex items-center gap-4 px-4 py-2.5">
                    <AttendanceInput
                      label="👤 Adults"
                      value={entry.adults}
                      onChange={(v) => handleAttendanceChange(family.id, 'adults', v)}
                      onFocus={() => { focusedFamily.current = family.id; }}
                      onBlur={() => saveAttendance(family.id)}
                    />
                    <AttendanceInput
                      label="👶 Kids"
                      value={entry.children}
                      onChange={(v) => handleAttendanceChange(family.id, 'children', v)}
                      onFocus={() => { focusedFamily.current = family.id; }}
                      onBlur={() => saveAttendance(family.id)}
                    />
                    {(entry.adults + entry.children) > 0 && (
                      <span className="text-xs text-forest-500 ml-auto">
                        {entry.adults + entry.children} attending
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Families NOT yet in campout */}
            {nonParticipatingFamilies.length > 0 && (
              <div className="pt-1">
                <p className="text-xs text-forest-400 font-medium uppercase tracking-wide mb-2">
                  Add a family
                </p>
                <div className="flex flex-wrap gap-2">
                  {nonParticipatingFamilies.map((family) => (
                    <button
                      key={family.id}
                      onClick={() => toggleFamily(family.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed
                                 border-forest-300 text-forest-600 text-sm hover:border-forest-500
                                 hover:bg-forest-50 transition-colors"
                    >
                      + {family.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Attendance Totals box */}
          {participatingFamilies.length > 0 && (
            <div className="lg:w-44 flex-shrink-0">
              <div className="bg-forest-800 text-cream-100 rounded-xl p-4 space-y-3 lg:sticky lg:top-4">
                <h4 className="text-xs font-bold uppercase tracking-widest text-forest-300">
                  🏕️ Attendance
                </h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-forest-300">👤 Adults</span>
                    <span className="text-2xl font-bold text-cream-100 leading-none">{totalAdults}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-forest-300">👶 Children</span>
                    <span className="text-2xl font-bold text-cream-100 leading-none">{totalChildren}</span>
                  </div>
                </div>
                <div className="pt-2 border-t border-forest-600 flex items-center justify-between">
                  <span className="text-sm font-semibold text-cream-200">Total</span>
                  <span className="text-3xl font-bold text-cream-50 leading-none">{totalPeople}</span>
                </div>
                <p className="text-xs text-forest-400 text-center">
                  {participatingFamilies.length} famil{participatingFamilies.length !== 1 ? 'ies' : 'y'}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Tab switcher ── */}
      <div className="flex gap-1 bg-cream-200 p-1 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab('gear')}
          className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'gear'
              ? 'bg-cream-50 text-forest-800 shadow-sm'
              : 'text-forest-500 hover:text-forest-700'
          }`}
        >
          🎒 Gear
          {totalItems > 0 && (
            <span className="ml-2 text-xs text-forest-400">{checkedCount}/{totalItems}</span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('meals')}
          className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'meals'
              ? 'bg-cream-50 text-forest-800 shadow-sm'
              : 'text-forest-500 hover:text-forest-700'
          }`}
        >
          🍽️ Meals
        </button>
        <button
          onClick={() => setActiveTab('activities')}
          className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${
            activeTab === 'activities'
              ? 'bg-cream-50 text-forest-800 shadow-sm'
              : 'text-forest-500 hover:text-forest-700'
          }`}
        >
          🌄 Activities
          {(campout.activities || []).length > 0 && (
            <span className="ml-2 text-xs text-forest-400">
              {(campout.activities || []).length}
            </span>
          )}
        </button>
      </div>

      {/* ── Gear tab ── */}
      {activeTab === 'gear' && (
        <div className="space-y-8">

          {/* ── What's Being Brought ── */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="section-title">🎒 What's Being Brought</h3>
              {totalItems > 0 && (
                <div className="flex items-center gap-2">
                  <div className="text-sm text-forest-600">
                    <span className="font-semibold">{checkedCount}</span>/{totalItems} confirmed
                  </div>
                  <div className="w-24 h-2 bg-cream-300 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-forest-500 rounded-full transition-all"
                      style={{ width: `${totalItems ? (checkedCount / totalItems) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {participatingFamilies.length === 0 ? (
              <div className="card text-center py-10 text-forest-400">
                <p className="text-3xl mb-2">🎒</p>
                <p className="text-sm">Add families above to see their shared gear here.</p>
              </div>
            ) : aggregated.length === 0 ? (
              <div className="card text-center py-10 text-forest-400">
                <p className="text-3xl mb-2">⭐</p>
                <p className="text-sm font-medium text-forest-500 mb-1">No Shared Essentials yet</p>
                <p className="text-xs">
                  Families can move items to{' '}
                  <span className="text-amber-600 font-semibold">⭐ Shared Essentials</span>{' '}
                  in their Family Profile to make them visible here.
                </p>
              </div>
            ) : (
              <div className="card p-0 overflow-hidden">
                <div className="bg-amber-100 border-b border-amber-200 px-4 py-2.5 flex items-center gap-2">
                  <span>⭐</span>
                  <span className="font-semibold text-amber-800 text-sm uppercase tracking-wide">
                    Shared Essentials
                  </span>
                  <span className="text-amber-600 text-xs">
                    ({totalItems} item{totalItems !== 1 ? 's' : ''})
                  </span>
                </div>
                <div className="divide-y divide-cream-200">
                  {aggregated.map((item) => {
                    const checkKey = item.compositeKey;
                    const isChecked = (campout.checkedItems || []).includes(checkKey);
                    return (
                      <div
                        key={checkKey}
                        className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${
                          isChecked ? 'bg-forest-50' : 'bg-cream-50 hover:bg-cream-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCheckedItem(checkKey)}
                          className="w-4 h-4 rounded border-bark-400 text-forest-600
                                     focus:ring-forest-500 cursor-pointer flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
                          <span className={`text-sm font-medium ${
                            isChecked ? 'line-through text-forest-400' : 'text-forest-900'
                          }`}>
                            {item.name}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="badge badge-forest">×{item.quantity}</span>
                            {item.size && <span className="badge badge-bark">{item.size}</span>}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1 justify-end">
                          {item.families.map((name) => (
                            <span key={name} className="text-xs text-forest-500 bg-cream-200 rounded px-1.5 py-0.5">
                              {name}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* ── Must Haves ── */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="section-title">✅ Must Haves...</h3>
              {mustHaveTotal > 0 && mustHaveCheckedCount > 0 && (
                <div className="flex items-center gap-2">
                  <div className="text-sm text-forest-600">
                    <span className="font-semibold">{mustHaveCheckedCount}</span>/{mustHaveTotal} confirmed
                  </div>
                  <div className="w-24 h-2 bg-cream-300 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-forest-500 rounded-full transition-all"
                      style={{ width: `${(mustHaveCheckedCount / mustHaveTotal) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="card p-0 overflow-hidden">
              {/* Section header bar */}
              <div className="bg-forest-700 px-4 py-2.5 flex items-center gap-2 text-cream-100">
                <span className="text-sm">✅</span>
                <span className="font-semibold text-sm uppercase tracking-wide">Must Haves</span>
                <span className="text-forest-300 text-xs ml-1">
                  — essential items for every campout
                </span>
                <span className="ml-auto text-xs text-forest-300">
                  {mustHaveCheckedCount}/{mustHaveTotal}
                </span>
              </div>

              {/* Item rows */}
              <div className="divide-y divide-cream-200">
                {effectiveMustHaves.map((mustHave) => (
                  <div
                    key={mustHave.id}
                    className={`flex items-center gap-3 px-4 py-2.5 transition-colors group ${
                      mustHave.checked ? 'bg-forest-50' : 'bg-cream-50 hover:bg-cream-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={mustHave.checked}
                      onChange={() => toggleMustHave(mustHave.id)}
                      className="w-4 h-4 rounded border-bark-400 text-forest-600
                                 focus:ring-forest-500 cursor-pointer flex-shrink-0"
                    />
                    <span className={`flex-1 text-sm font-medium ${
                      mustHave.checked ? 'line-through text-forest-400' : 'text-forest-900'
                    }`}>
                      {mustHave.item}
                    </span>

                    {/* Default label (subtle, on hover) */}
                    {mustHave.isDefault && (
                      <span className="text-xs text-forest-300 opacity-0 group-hover:opacity-100
                                       transition-opacity flex-shrink-0 pr-1">
                        default
                      </span>
                    )}

                    {/* Delete button — custom items only */}
                    {!mustHave.isDefault && (
                      <button
                        onClick={() => deleteMustHaveItem(mustHave.id)}
                        className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600
                                   hover:bg-red-50 rounded-lg p-1.5 transition-all flex-shrink-0"
                        title="Remove item"
                      >
                        🗑
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Add item form / button */}
              <div className="px-4 py-3 bg-cream-50 border-t border-cream-200">
                {addMustHaveOpen ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      autoFocus
                      className="input flex-1 text-sm"
                      placeholder="Item name (e.g. Hand sanitizer)"
                      value={newMustHaveText}
                      onChange={(e) => setNewMustHaveText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); addMustHaveItem(); }
                        if (e.key === 'Escape') { setAddMustHaveOpen(false); setNewMustHaveText(''); }
                      }}
                    />
                    <button
                      onClick={addMustHaveItem}
                      disabled={!newMustHaveText.trim()}
                      className="btn-primary btn-sm"
                    >
                      Add
                    </button>
                    <button
                      onClick={() => { setAddMustHaveOpen(false); setNewMustHaveText(''); }}
                      className="btn-secondary btn-sm"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setAddMustHaveOpen(true)}
                    className="w-full flex items-center justify-center gap-2 text-forest-600
                               hover:text-forest-800 text-sm font-medium py-2 px-4 rounded-xl
                               border border-dashed border-forest-300 hover:border-forest-500
                               hover:bg-forest-50 transition-colors"
                  >
                    <span className="text-base">+</span> Add Items to Must Haves
                  </button>
                )}
              </div>
            </div>
          </section>

        </div>
      )}

      {/* ── Meals tab ── */}
      {activeTab === 'meals' && (
        <section>
          <h3 className="section-title mb-4">🍽️ Meal Plan</h3>
          <p className="text-sm text-forest-500 mb-4">
            Enter what's being served each meal. Click a family name to mark them as the cooks.
          </p>
          <MealPlanGrid
            startDate={campout.startDate}
            endDate={getEffectiveEndDate(campout)}
            meals={campout.meals || []}
            participatingFamilies={participatingFamilyIds}
            allFamilies={allFamilies}
            currentUserId={currentUser.uid}
            onUpdate={saveMeals}
          />
        </section>
      )}

      {/* ── Activities tab ── */}
      {activeTab === 'activities' && (
        <section>
          <div className="flex items-start justify-between mb-4 flex-wrap gap-2">
            <div>
              <h3 className="section-title">🌄 Activities</h3>
              <p className="text-sm text-forest-500 mt-1">
                Plan activities for each day of the trip. Website links are optional.
              </p>
            </div>
            {(campout.activities || []).length > 0 && (
              <span className="badge badge-bark">
                {(campout.activities || []).length} activit{(campout.activities || []).length !== 1 ? 'ies' : 'y'} planned
              </span>
            )}
          </div>
          <ActivityPlanner
            startDate={campout.startDate}
            endDate={getEffectiveEndDate(campout)}
            activities={campout.activities || []}
            onUpdate={saveActivities}
          />
        </section>
      )}
    </div>
  );
}
