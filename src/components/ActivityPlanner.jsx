import { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';

// ── Date helpers (mirrors MealPlanGrid) ───────────────────────────────────────
function toDateObj(ts) {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === 'function') return ts.toDate();
  return new Date(ts);
}

function toDateStr(d) {
  const date = d instanceof Date ? d : toDateObj(d);
  if (!date) return '';
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function toMidnight(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Returns every day from startDate to endDate inclusive.
 * Activities use ALL days (not just overnight logic).
 */
function buildDaySchedule(startDate, endDate) {
  const s = toDateObj(startDate);
  const e = toDateObj(endDate);
  if (!s || !e) return [];

  const startMid = toMidnight(s);
  const endMid   = toMidnight(e);
  if (endMid < startMid) return [];

  const days = [];
  const cur = new Date(startMid);
  while (cur <= endMid) {
    days.push({ date: new Date(cur), dateStr: toDateStr(cur) });
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

function formatDayHeader(date, index, total) {
  const label = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const dayNum = index + 1;
  if (total === 1) return `${label} — Day 1`;
  if (index === 0) return `${label} — Day 1 (Arrival)`;
  if (index === total - 1) return `${label} — Day ${dayNum} (Departure)`;
  return `${label} — Day ${dayNum}`;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ActivityPlanner({ startDate, endDate, activities, onUpdate }) {
  // Local state mirrors Firestore. We keep a ref so blur handlers always
  // read the freshest version even if two fields blur in quick succession.
  const [local, setLocal] = useState([]);
  const localRef = useRef([]);

  useEffect(() => {
    const acts = activities || [];
    setLocal(acts);
    localRef.current = acts;
  }, [activities]);

  const days = buildDaySchedule(startDate, endDate);

  // ── Helpers ──
  function getActivitiesForDay(dateStr) {
    return localRef.current.filter((a) => a.date === dateStr);
  }

  function commit(updated) {
    setLocal(updated);
    localRef.current = updated;
    onUpdate(updated);
  }

  // ── Add ──
  function addActivity(dateStr) {
    commit([
      ...localRef.current,
      { id: uuidv4(), date: dateStr, activityName: '', website: '' },
    ]);
  }

  // ── Delete ──
  function deleteActivity(id) {
    commit(localRef.current.filter((a) => a.id !== id));
  }

  // ── Edit: update local only while typing ──
  function handleChange(id, field, value) {
    const updated = localRef.current.map((a) =>
      a.id === id ? { ...a, [field]: value } : a
    );
    setLocal(updated);
    localRef.current = updated;
  }

  // ── Save: persist on blur ──
  function handleBlur(id, field, value) {
    const updated = localRef.current.map((a) =>
      a.id === id ? { ...a, [field]: value } : a
    );
    commit(updated);
  }

  // ── Empty state ──
  if (days.length === 0) {
    return (
      <div className="card text-center py-8 text-forest-400">
        <p className="text-2xl mb-2">📅</p>
        <p className="text-sm">Set start and end dates to plan activities.</p>
      </div>
    );
  }

  const total = days.length;

  return (
    <div className="space-y-4">
      {days.map(({ date, dateStr }, i) => {
        const dayActivities = getActivitiesForDay(dateStr);
        const isFirst = i === 0;
        const isLast  = i === total - 1;

        return (
          <div key={dateStr} className="card overflow-hidden p-0">
            {/* ── Day header ── */}
            <div
              className={`px-4 py-2.5 flex items-center gap-3 text-cream-100 ${
                isFirst ? 'bg-bark-700' : isLast ? 'bg-bark-800' : 'bg-bark-600'
              }`}
            >
              <span className="text-lg">🌄</span>
              <span className="font-display font-bold text-sm">
                {formatDayHeader(date, i, total)}
              </span>
              <span className="ml-auto text-xs opacity-50">{dateStr}</span>
            </div>

            {/* ── Activities list ── */}
            <div className="p-4 space-y-3 bg-cream-50">
              {dayActivities.length === 0 && (
                <p className="text-sm text-forest-400 italic">
                  No activities planned. Click below to add one.
                </p>
              )}

              {dayActivities.map((activity, idx) => (
                <div
                  key={activity.id}
                  className="flex gap-2 items-start bg-cream-100 border border-cream-300
                             rounded-xl p-3 group"
                >
                  {/* Activity number */}
                  <span className="text-xs font-bold text-forest-400 mt-2.5 w-5 flex-shrink-0 text-right">
                    {idx + 1}.
                  </span>

                  {/* Inputs */}
                  <div className="flex-1 space-y-2 min-w-0">
                    <input
                      type="text"
                      className="input bg-cream-50"
                      placeholder="Activity name (e.g. Hike to waterfall)"
                      value={activity.activityName}
                      onChange={(e) => handleChange(activity.id, 'activityName', e.target.value)}
                      onBlur={(e) => handleBlur(activity.id, 'activityName', e.target.value)}
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-forest-400 text-sm flex-shrink-0">🔗</span>
                      <input
                        type="text"
                        className="input bg-cream-50 text-sm"
                        placeholder="Website link (optional)"
                        value={activity.website}
                        onChange={(e) => handleChange(activity.id, 'website', e.target.value)}
                        onBlur={(e) => handleBlur(activity.id, 'website', e.target.value)}
                      />
                      {activity.website && (
                        <a
                          href={
                            activity.website.startsWith('http')
                              ? activity.website
                              : `https://${activity.website}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-forest-500 hover:text-forest-700 text-xs flex-shrink-0
                                     underline whitespace-nowrap"
                          title="Open link"
                        >
                          ↗ Open
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Delete */}
                  <button
                    onClick={() => deleteActivity(activity.id)}
                    className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600
                               hover:bg-red-50 rounded-lg p-1.5 transition-all flex-shrink-0 mt-0.5"
                    title="Remove activity"
                  >
                    🗑
                  </button>
                </div>
              ))}

              {/* Add activity button */}
              <button
                onClick={() => addActivity(dateStr)}
                className="w-full flex items-center justify-center gap-2 text-forest-600
                           hover:text-forest-800 text-sm font-medium py-2 px-4 rounded-xl
                           border border-dashed border-forest-300 hover:border-forest-500
                           hover:bg-forest-50 transition-colors"
              >
                <span className="text-base">+</span> Add Activity
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
