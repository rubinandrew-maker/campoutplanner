import { useState, useEffect } from 'react';

const MEAL_ICONS = { breakfast: '🌅', lunch: '☀️', dinner: '🌙' };

// ── Date helpers ──────────────────────────────────────────────────────────────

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

function formatShortDate(d) {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
}

// ── Responsible families helpers ──────────────────────────────────────────────

/**
 * Normalizes responsibleFamilies from old string[] to new {familyId, contribution}[].
 * Old format: ["uid1", "uid2"]
 * New format: [{ familyId: "uid1", contribution: "..." }, ...]
 */
function normalizeRF(arr) {
  return (arr || []).map((e) =>
    typeof e === 'string' ? { familyId: e, contribution: '' } : e
  );
}

// ── Build the schedule ────────────────────────────────────────────────────────

function buildSchedule(startDate, endDate) {
  const s = toDateObj(startDate);
  const e = toDateObj(endDate);
  if (!s || !e) return [];

  const startMid = toMidnight(s);
  const endMid   = toMidnight(e);
  if (endMid < startMid) return [];

  const days = [];
  const cur = new Date(startMid);
  while (cur <= endMid) {
    const isFirst = cur.getTime() === startMid.getTime();
    const isLast  = cur.getTime() === endMid.getTime();

    let meals;
    if (isFirst && isLast) meals = ['dinner'];
    else if (isFirst)      meals = ['dinner'];
    else if (isLast)       meals = ['breakfast'];
    else                   meals = ['breakfast', 'lunch', 'dinner'];

    days.push({ date: new Date(cur), dateStr: toDateStr(cur), meals });
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

function mealKey(dateStr, mealType) {
  return `${dateStr}__${mealType}`;
}

function contribKey(mk, familyId) {
  return `${mk}__${familyId}`;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function MealPlanGrid({
  startDate,
  endDate,
  meals,
  participatingFamilies,
  allFamilies,
  currentUserId,
  onUpdate,
}) {
  const [mealMap, setMealMap] = useState({});
  // Unsaved textarea edits: { [contribKey]: string }
  const [drafts, setDrafts] = useState({});
  // Brief "Saved ✓" feedback per box: { [contribKey]: bool }
  const [savedFeedback, setSavedFeedback] = useState({});

  // Rebuild mealMap whenever Firestore pushes new data.
  // Normalize responsibleFamilies to object format on the way in.
  useEffect(() => {
    const map = {};
    (meals || []).forEach((m) => {
      if (!m.date) return; // skip legacy day-indexed entries
      const dateStr = typeof m.date === 'string' ? m.date : toDateStr(toDateObj(m.date));
      if (dateStr) {
        map[mealKey(dateStr, m.mealType)] = {
          ...m,
          responsibleFamilies: normalizeRF(m.responsibleFamilies),
        };
      }
    });
    setMealMap(map);
  }, [meals]);

  const schedule = buildSchedule(startDate, endDate);

  const participatingFamilyObjects = (participatingFamilies || [])
    .map((id) => allFamilies.find((f) => f.id === id))
    .filter(Boolean);

  // ── Core commit helper ──
  function commit(updatedMap) {
    setMealMap(updatedMap);
    onUpdate(Object.values(updatedMap).filter((m) => m.mealName || m.responsibleFamilies?.length));
  }

  // ── Meal name change ──
  function handleMealChange(dateStr, mealType, field, value) {
    const key = mealKey(dateStr, mealType);
    const updated = {
      ...mealMap,
      [key]: {
        ...(mealMap[key] || { date: dateStr, mealType, mealName: '', responsibleFamilies: [] }),
        [field]: value,
      },
    };
    commit(updated);
  }

  // ── Family toggle ──
  function toggleFamily(dateStr, mealType, familyId) {
    const key  = mealKey(dateStr, mealType);
    const meal = mealMap[key] || { date: dateStr, mealType, mealName: '', responsibleFamilies: [] };
    const current = normalizeRF(meal.responsibleFamilies);
    const isIn    = current.some((e) => e.familyId === familyId);
    const next    = isIn
      ? current.filter((e) => e.familyId !== familyId)
      : [...current, { familyId, contribution: '' }];
    handleMealChange(dateStr, mealType, 'responsibleFamilies', next);
  }

  // ── Contribution draft (local only, no Firestore until Save) ──
  function getDraft(mk, familyId) {
    const ck = contribKey(mk, familyId);
    if (ck in drafts) return drafts[ck];
    return mealMap[mk]?.responsibleFamilies?.find((e) => e.familyId === familyId)?.contribution ?? '';
  }

  function setDraft(mk, familyId, value) {
    setDrafts((prev) => ({ ...prev, [contribKey(mk, familyId)]: value }));
  }

  // ── Save contribution → Firestore ──
  function saveContribution(dateStr, mealType, familyId) {
    const mk   = mealKey(dateStr, mealType);
    const ck   = contribKey(mk, familyId);
    const text = getDraft(mk, familyId);

    const meal    = mealMap[mk] || { date: dateStr, mealType, mealName: '', responsibleFamilies: [] };
    const updated = {
      ...mealMap,
      [mk]: {
        ...meal,
        responsibleFamilies: normalizeRF(meal.responsibleFamilies).map((e) =>
          e.familyId === familyId ? { ...e, contribution: text } : e
        ),
      },
    };
    commit(updated);

    // Clear draft + flash "Saved" for 2 s
    setDrafts((prev) => { const n = { ...prev }; delete n[ck]; return n; });
    setSavedFeedback((prev) => ({ ...prev, [ck]: true }));
    setTimeout(() => setSavedFeedback((prev) => ({ ...prev, [ck]: false })), 2000);
  }

  // ── Clear contribution → Firestore ──
  function clearContribution(dateStr, mealType, familyId) {
    const mk = mealKey(dateStr, mealType);
    const ck = contribKey(mk, familyId);

    const meal    = mealMap[mk] || { date: dateStr, mealType, mealName: '', responsibleFamilies: [] };
    const updated = {
      ...mealMap,
      [mk]: {
        ...meal,
        responsibleFamilies: normalizeRF(meal.responsibleFamilies).map((e) =>
          e.familyId === familyId ? { ...e, contribution: '' } : e
        ),
      },
    };
    commit(updated);
    setDrafts((prev) => { const n = { ...prev }; delete n[ck]; return n; });
  }

  // ── Empty state ──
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
        if (total === 1)      dayLabel = `${formatShortDate(date)} — Arrival & Departure`;
        else if (isFirst)     dayLabel = `${formatShortDate(date)} — Night 1 (Arrival)`;
        else if (isLast)      dayLabel = `${formatShortDate(date)} — Departure Day`;
        else                  dayLabel = `${formatShortDate(date)} — Night ${nightNum}`;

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
                const mk   = mealKey(dateStr, mealType);
                const meal = mealMap[mk] || {
                  date: dateStr, mealType, mealName: '', responsibleFamilies: [],
                };
                const normalizedRF = normalizeRF(meal.responsibleFamilies);

                // Build rich objects for families assigned to this meal
                const assignedFamilies = normalizedRF
                  .map((rf) => ({ ...rf, family: allFamilies.find((f) => f.id === rf.familyId) }))
                  .filter((rf) => rf.family);

                return (
                  <div key={mealType} className="px-4 py-3">

                    {/* ── Top row: icon | meal input | family toggles ── */}
                    <div className="sm:flex sm:items-start sm:gap-4">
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
                          onChange={(e) => handleMealChange(dateStr, mealType, 'mealName', e.target.value)}
                        />
                      </div>

                      {/* Family cook toggles */}
                      {participatingFamilyObjects.length > 0 && (
                        <div className="mt-2 sm:mt-0 sm:w-56 flex-shrink-0">
                          <div className="flex flex-wrap gap-1.5">
                            {participatingFamilyObjects.map((family) => {
                              const selected = normalizedRF.some((e) => e.familyId === family.id);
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

                    {/* ── What They're Bringing ── */}
                    {assignedFamilies.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-cream-200">
                        <p className="text-xs font-bold text-forest-500 uppercase tracking-wider mb-2.5">
                          What they're bringing
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {assignedFamilies.map(({ familyId, contribution, family }) => {
                            const isOwn      = familyId === currentUserId;
                            const ck         = contribKey(mk, familyId);
                            const draftValue = getDraft(mk, familyId);
                            const isSaved    = savedFeedback[ck];

                            return (
                              <div
                                key={familyId}
                                className={`rounded-xl border p-3 flex flex-col gap-2 ${
                                  isOwn
                                    ? 'border-forest-300 bg-forest-50'
                                    : 'border-cream-300 bg-cream-100'
                                }`}
                              >
                                {/* Family name header */}
                                <div className="flex items-center gap-1.5">
                                  <div className={`w-5 h-5 rounded-full flex items-center justify-center
                                                   text-xs font-bold flex-shrink-0 ${
                                    isOwn ? 'bg-forest-600 text-white' : 'bg-bark-500 text-white'
                                  }`}>
                                    {family.name[0].toUpperCase()}
                                  </div>
                                  <span className="text-xs font-semibold text-forest-700">
                                    {family.name}
                                    {isOwn && (
                                      <span className="font-normal text-forest-400 ml-1">(you)</span>
                                    )}
                                  </span>
                                </div>

                                {isOwn ? (
                                  /* ── Editable: own family ── */
                                  <>
                                    <textarea
                                      rows={4}
                                      className="w-full text-sm border border-forest-200 rounded-lg px-2.5 py-2
                                                 bg-white focus:border-forest-500 focus:ring-1 focus:ring-forest-500
                                                 focus:outline-none resize-none text-forest-900
                                                 placeholder:text-forest-300"
                                      placeholder="List what you're bringing for this meal..."
                                      value={draftValue}
                                      onChange={(e) => setDraft(mk, familyId, e.target.value)}
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        onClick={() => saveContribution(dateStr, mealType, familyId)}
                                        className={`flex-1 text-xs font-semibold px-3 py-1.5 rounded-lg
                                                    transition-colors ${
                                          isSaved
                                            ? 'bg-forest-500 text-white cursor-default'
                                            : 'bg-forest-600 text-white hover:bg-forest-700'
                                        }`}
                                      >
                                        {isSaved ? '✓ Saved' : 'Save'}
                                      </button>
                                      {draftValue && (
                                        <button
                                          onClick={() => clearContribution(dateStr, mealType, familyId)}
                                          className="text-xs px-3 py-1.5 rounded-lg border border-red-200
                                                     text-red-400 hover:text-red-600 hover:bg-red-50
                                                     transition-colors"
                                        >
                                          Clear
                                        </button>
                                      )}
                                    </div>
                                  </>
                                ) : (
                                  /* ── Read-only: other families ── */
                                  contribution ? (
                                    <p className="text-sm text-forest-800 whitespace-pre-wrap leading-relaxed">
                                      {contribution}
                                    </p>
                                  ) : (
                                    <p className="text-xs text-forest-300 italic">Nothing listed yet</p>
                                  )
                                )}
                              </div>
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
