import { useEffect, useState } from 'react';
import { collection, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { DEFAULT_MUST_HAVES } from '../data/mustHavesData';

function formatDate(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getNights(campout) {
  if (campout.endDate && campout.startDate) {
    const s = campout.startDate.toDate ? campout.startDate.toDate() : new Date(campout.startDate);
    const e = campout.endDate.toDate ? campout.endDate.toDate() : new Date(campout.endDate);
    return Math.max(0, Math.round((e - s) / 86400000));
  }
  return campout.numberOfNights || 0;
}

// Handles both old string[] and new {familyId,...}[] formats
function normalizeFamilyIds(participatingFamilies) {
  return (participatingFamilies || []).map((e) =>
    typeof e === 'string' ? e : e.familyId
  );
}

function CampoutCard({ campout, allFamilies }) {
  const familyIds = normalizeFamilyIds(campout.participatingFamilies);
  const participatingNames = familyIds
    .map((id) => allFamilies.find((f) => f.id === id)?.name)
    .filter(Boolean);

  // Attendance totals (new format only)
  const normalized = (campout.participatingFamilies || []).filter((e) => typeof e === 'object');
  const totalPeople = normalized.reduce((s, e) => s + (e.adults || 0) + (e.children || 0), 0);

  return (
    <Link to={`/campouts/${campout.id}`} className="block">
      <div className="card hover:border-forest-400 hover:shadow-md transition-all duration-150 cursor-pointer">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h4 className="text-lg font-display font-bold text-forest-800 truncate">{campout.name}</h4>
            <p className="text-sm text-forest-600 mt-0.5">
              📅 {formatDate(campout.startDate)}
              {campout.endDate && (
                <span className="text-forest-400"> → {formatDate(campout.endDate)}</span>
              )}
            </p>
          </div>
          <span className="badge badge-forest flex-shrink-0 mt-1">
            🌙 {getNights(campout)}N
          </span>
        </div>

        {participatingNames.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 items-center">
            {participatingNames.map((name) => (
              <span key={name} className="badge badge-bark">👨‍👩‍👧 {name}</span>
            ))}
            {totalPeople > 0 && (
              <span className="badge badge-forest ml-auto">👥 {totalPeople}</span>
            )}
          </div>
        )}

        <p className="text-xs text-forest-400 mt-3">Click to view details →</p>
      </div>
    </Link>
  );
}

export default function CampoutPlanner() {
  const { currentUser } = useAuth();
  const [campouts, setCampouts] = useState([]);
  const [allFamilies, setAllFamilies] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [creating, setCreating] = useState(false);

  const calculatedNights =
    startDate && endDate
      ? Math.max(0, Math.round((new Date(endDate) - new Date(startDate)) / 86400000))
      : null;

  useEffect(() => {
    const unsub1 = onSnapshot(collection(db, 'campouts'), (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => {
        const aDate = a.startDate?.toDate?.() || new Date(0);
        const bDate = b.startDate?.toDate?.() || new Date(0);
        return bDate - aDate;
      });
      setCampouts(data);
    });
    const unsub2 = onSnapshot(collection(db, 'families'), (snap) => {
      setAllFamilies(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => { unsub1(); unsub2(); };
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim() || !startDate || !endDate) return;
    const nights = Math.max(0, Math.round((new Date(endDate) - new Date(startDate)) / 86400000));
    setCreating(true);
    await addDoc(collection(db, 'campouts'), {
      name: name.trim(),
      startDate: new Date(startDate + 'T12:00:00'),
      endDate: new Date(endDate + 'T12:00:00'),
      numberOfNights: nights, // kept for backward compat
      participatingFamilies: [{ familyId: currentUser.uid, adults: 0, children: 0 }],
      meals: [],
      checkedItems: [],
      mustHaves: DEFAULT_MUST_HAVES.map((m) => ({ ...m })), // fresh copy
      createdBy: currentUser.uid,
      createdAt: serverTimestamp(),
    });
    setName('');
    setStartDate('');
    setEndDate('');
    setShowForm(false);
    setCreating(false);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-8 flex-wrap gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-forest-800">Campout Planner</h2>
          <p className="text-forest-600 mt-1">Plan your next adventure, assign gear, and coordinate meals.</p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="btn-primary">
          {showForm ? 'Cancel' : '+ New Campout'}
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="card mb-6 border-forest-300 bg-forest-50">
          <h3 className="section-title mb-4">🏕️ Plan a New Campout</h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="label">Trip Name</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Labor Day at Big Sur"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Start Date</label>
                <input
                  type="date"
                  className="input"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    // If end date is now before start, clear it
                    if (endDate && e.target.value > endDate) setEndDate('');
                  }}
                  required
                />
              </div>
              <div>
                <label className="label">End Date</label>
                <input
                  type="date"
                  className="input"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>
            {calculatedNights !== null && (
              <p className="text-sm text-forest-700 font-medium">
                🌙 <span className="font-bold">{calculatedNights}</span> night{calculatedNights !== 1 ? 's' : ''} <span className="text-forest-400 font-normal">(auto-calculated)</span>
              </p>
            )}
            <p className="text-xs text-forest-500">
              Your family is automatically added. You can invite other families from the campout detail page.
            </p>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={creating}>
                {creating ? 'Creating…' : 'Create Campout'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Campout list */}
      {campouts.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-5xl mb-4">🌲</p>
          <h3 className="text-xl font-display font-bold text-forest-700 mb-2">No campouts yet!</h3>
          <p className="text-forest-500 text-sm mb-4">Create your first trip to get started.</p>
          <button onClick={() => setShowForm(true)} className="btn-primary">
            + Plan Your First Campout
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {campouts.map((c) => (
            <CampoutCard key={c.id} campout={c} allFamilies={allFamilies} />
          ))}
        </div>
      )}
    </div>
  );
}
