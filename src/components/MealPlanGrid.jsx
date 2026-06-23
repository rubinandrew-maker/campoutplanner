import { useState, useEffect } from 'react';

const MEAL_ICONS = { breakfast: '🌅', lunch: '☀️', dinner: '🌙' };

// ── Date helpers ──────────────────────────────────────────────────────────────

function toDateObj(ts) {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === 'function') return ts.toDate(); // Firestore Timestamp
  return new Date(ts);
}

/** Returns "YYYY-MM-DD" for a Date */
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

/** "July 7", "August 15", etc. */
function formatShortDate(d) {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

// ── Build the schedule ────────────────────────────────────────────────────────

/**
 * Returns an array of day objects:
 *   { date: Date, dateStr: "YYYY-MM-DD", meals: ['dinner'] | ['breakfast','lunch','dinner'] | ['breakfast'] }
 *
 * Rules:
 *   start date  → dinner only
 *   end date    → breakfast only
 *   middle days → breakfast, lunch, dinner
 *   same day    → dinner only
 */
function buildSchedule(startDate, endDate) {
  const s = toDateObj(startDate);
  const e = toDateObj(endDate);
  if (!s || !e) return [];

  const startMid = toMidnight(s);
  const endMid = toMidnight(e);
  if (endMid < startMid) return [];

  const days = [];
  const cur = new Date(startMid);
  while (cur <= endMid) {
    const isFirst = cur.getTime() === startMid.getTime();
    const isLast  = cur.getTime() === endMid.getTime();

    let meals;
    if (isFirst && isLast) {
      meals = ['dinner'];                          // same-day trip
    } else if (isFirst) {
      meals = ['dinner'];
    } else if (isLast) {
      meals = ['breakfast'];
    } else {
      meals = ['breakfast', 'lunch', 'dinner'];
    }

    days.push({ date: new Date(cur), dateStr: toDateStr(cur), meals });
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

/** meal lookup key */
function mealKey(dateStr, mealType) {
  return `${dateStr}__${mealType}`;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function MealPlanGrid({
  startDate,
  endDate,
  meals,
  participatingFamilies,
  allFamilies,
  onUpdate,
}) {
  const [mealMap, setMealMap] = useState({});

  // Build lookup from the saved meals array.
  // Supports new format ({ date: "YYYY-MM-DD", mealType }) only;
  // old format ({ day: number }) is silently dropped (can't recover without original start date).
  useEffect(() => {
    const map = {};
    (meals || []).forEach((m) => {
      if (!m.date) return; // skip legacy day-indexed entries
      const dateStr = typeof m.date === 'string' ? m.date : toDateStr(toDateObj(m.date));
      if (dateStr) map[mealKey(dateStr, m.mealType)] = m;
    });
    setMealMap(map);
  }, [meals]);

  const schedule = buildSchedule(startDate, endDate);

  const participatingFamilyObjects = (participatingFamilies || [])
    .map((id) => allFamilies.find((f) => f.id === id))
    .filter(Boolean);

  // ── handlers ──
  function handleMealChange(dateStr, mealType, field, value) {
    const key = mealKey(dateStr, mealType);
    const updated = {
      ...mealMap,
      [key]: {
        ...(mealMap[key] || { date: dateStr, mealType, mealName: '', responsibleFamilies: [] }),
        [field]: value,
      },
    };
    setMealMap(updated);
    onUpdate(Object.values(updated).filter((m) => m.mealName || m.responsibleFamilies?.length));
  }

  function toggleFamily(dateStr, mealType, familyId) {
    const key = mealKey(dateStr, mealType);
    const current = mealMap[key]?.responsibleFamilies || [];
    const next = current.includes(familyId)
      ? current.filter((id) => id !== familyId)
      : [...current, familyId];
    handleMealChange(dateStr, mealType, 'responsibleFamilies', next);
  }

  // ── empty state ──
  if (schedule.length === 0) {
    return (
      <div className="card text-center py-8 text-forest-400">
        <p className="text-2xl mb-2">📅</p>
        <p className="text-sm">Set a start and end date to generate the meal plan.</p>
      </div>
    );
  }

  const total = schedule.length;

  return (
    <div className="space-y-4">
      {schedule.map(({ date, dateStr, meals: dayMeals }, i) => {
        const isFirst  = i === 0;
        const isLast   = i === total - 1;
        const nightNum = i + 1;

        let dayLabel;
        if (total === 1) {
          dayLabel = `${formatShortDate(date)} — Arrival & Departure`;
        } else if (isFirst) {
          dayLabel = `${formatShortDate(date)} — Night 1 (Arrival)`;
        } else if (isLast) {
          dayLabel = `${formatShortDate(date)} — Departure Day`;
        } else {
          dayLabel = `${formatShortDate(date)} — Night ${nightNum}`;
        }

        return (
          <div key={dateStr} className="card overflow-hidden p-0">
            {/* ── Date header ── */}
            <div className={`px-4 py-2.5 flex items-center gap-3 ${
              isFirst ? 'bg-forest-700' : isLast ? 'bg-bark-700' : 'bg-forest-800'
            } text-cream-100`}>
              <span className="font-display font-bold text-sm">{dayLabel}</span>
              <span className="ml-auto text-xs opacity-60">{dateStr}</span>
            </div>

            {/* ── Meal rows ── */}
            <div className="divide-y divide-cream-300">
              {dayMeals.map((mealType) => {
                const key  = mealKey(dateStr, mealType);
                const meal = mealMap[key] || {
                  date: dateStr,
                  mealType,
                  mealName: '',
                  responsibleFamilies: [],
                };

                return (
                  <div key={mealType} className="px-4 py-3 sm:flex sm:items-start sm:gap-4">
                    {/* Meal label */}
                    <div className="flex items-center gap-2 sm:w-28 flex-shrink-0 mb-2 sm:mb-0 sm:pt-1">
                      <span>{MEAL_ICONS[mealType]}</span>
                      <span className="text-sm font-semibold text-forest-700 capitalize">{mealType}</span>
                    </div>

                    {/* Meal name input */}
                    <div className="flex-1">
                      <input
                        type="text"
                        className="input"
                        placeholder={`What's for ${mealType}?`}
                        value={meal.mealName}
                        onChange={(e) =>
                          handleMealChange(dateStr, mealType, 'mealName', e.target.value)
                        }
                      />
                    </div>

                    {/* Family cook toggles */}
                    {participatingFamilyObjects.length > 0 && (
                      <div className="mt-2 sm:mt-0 sm:w-56 flex-shrink-0">
                        <div className="flex flex-wrap gap-1.5">
                          {participatingFamilyObjects.map((family) => {
                            const selected = (meal.responsibleFamilies || []).includes(family.id);
                            return (
                              <button
                                key={family.id}
                                type="button"
                                onClick={() => toggleFamily(dateStr, mealType, family.id)}
                                className={`text-xs px-2.5 py-1 rounded-full font-medium border transition-colors ${
                                  selected
                                    ? 'bg-ember-500 text-white border-ember-500'
                                    : 'bg-cream-100 text-forest-600 border-cream-300 hover:border-forest-400'
                                }`}
                              >
                                {selected ? '✓ ' : ''}{family.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
