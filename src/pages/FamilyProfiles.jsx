import { useEffect, useState } from 'react';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import EquipmentManager, { SHARED_ESSENTIALS, BUILT_IN_CATS } from '../components/EquipmentManager';

// ── Other family card (read-only) ─────────────────────────────────────────────
function OtherFamilyCard({ family }) {
  const [open, setOpen] = useState(false);
  const equipment = family.equipment || [];
  const sharedItems = equipment.filter((i) => i.category === SHARED_ESSENTIALS);
  const otherItems = equipment.filter((i) => i.category !== SHARED_ESSENTIALS);

  // Group non-shared items by category
  const otherByCategory = {};
  for (const item of otherItems) {
    if (!otherByCategory[item.category]) otherByCategory[item.category] = [];
    otherByCategory[item.category].push(item);
  }

  return (
    <div className="card">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-forest-700 flex items-center justify-center
                          text-cream-100 font-bold text-lg flex-shrink-0">
            {family.name[0].toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-forest-800">{family.name}</p>
            <p className="text-xs text-forest-500">
              {equipment.length} item{equipment.length !== 1 ? 's' : ''}
              {sharedItems.length > 0 && (
                <span className="ml-1.5 text-amber-600">· ⭐ {sharedItems.length} shared</span>
              )}
            </p>
          </div>
        </div>
        <span className="text-forest-400 text-sm flex-shrink-0">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="mt-4 pt-4 border-t border-cream-300 space-y-3">
          {equipment.length === 0 ? (
            <p className="text-sm text-forest-400 italic">No equipment listed.</p>
          ) : (
            <>
              {/* Shared Essentials */}
              {sharedItems.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-1.5">
                    ⭐ Shared Essentials (campout visible)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {sharedItems.map((item) => (
                      <span key={item.id} className="badge bg-amber-100 text-amber-800 border border-amber-200">
                        {item.name}
                        {item.size ? ` (${item.size})` : ''}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Other categories */}
              {Object.entries(otherByCategory).map(([cat, items]) => (
                <div key={cat}>
                  <p className="text-xs font-semibold text-forest-500 uppercase tracking-wide mb-1">
                    {cat}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((item) => (
                      <span key={item.id} className="badge badge-forest">
                        {item.name}
                        {item.size ? ` (${item.size})` : ''}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function FamilyProfiles() {
  const { currentUser, familyData, setFamilyData } = useAuth();
  const [allFamilies, setAllFamilies] = useState([]);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'families'), (snap) => {
      setAllFamilies(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  const myFamily = allFamilies.find((f) => f.id === currentUser.uid) || familyData;
  const otherFamilies = allFamilies.filter((f) => f.id !== currentUser.uid);

  async function handleSave({ equipment, customCategories }) {
    await updateDoc(doc(db, 'families', currentUser.uid), {
      equipment,
      customCategories: customCategories || [],
    });
    setFamilyData((prev) => ({ ...prev, equipment, customCategories }));
    setSavedMsg('Saved!');
    setTimeout(() => setSavedMsg(''), 1800);
  }

  const sharedCount = (myFamily?.equipment || []).filter(
    (i) => i.category === SHARED_ESSENTIALS
  ).length;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-10">
      {/* Page header */}
      <div>
        <h2 className="text-3xl font-display font-bold text-forest-800">Family Profiles</h2>
        <p className="text-forest-600 mt-1">
          Manage your gear. Items in{' '}
          <span className="text-amber-700 font-semibold">⭐ Shared Essentials</span>{' '}
          appear in the Campout Planner for your group.
        </p>
      </div>

      {/* My family */}
      <section>
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <div className="w-12 h-12 rounded-full bg-ember-500 flex items-center justify-center
                          text-white font-bold text-xl shadow-md flex-shrink-0">
            {myFamily?.name?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="flex-1">
            <h3 className="text-2xl font-display font-bold text-forest-800">{myFamily?.name}</h3>
            <p className="text-xs text-forest-500">
              {myFamily?.email} · Your family ·{' '}
              <span className="text-amber-600">{sharedCount} item{sharedCount !== 1 ? 's' : ''} shared with campouts</span>
            </p>
          </div>
          {savedMsg && (
            <span className="text-forest-600 text-sm font-medium">✓ {savedMsg}</span>
          )}
        </div>

        <div className="card">
          {myFamily ? (
            <EquipmentManager
              equipment={myFamily.equipment || []}
              customCategories={myFamily.customCategories || []}
              onSave={handleSave}
            />
          ) : (
            <p className="text-forest-400 text-sm">Loading your profile…</p>
          )}
        </div>
      </section>

      {/* Other families */}
      {otherFamilies.length > 0 && (
        <section>
          <h3 className="section-title mb-4">
            👨‍👩‍👧‍👦 Other Families
            <span className="text-sm font-sans font-normal text-forest-500">
              ({otherFamilies.length})
            </span>
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {otherFamilies.map((f) => (
              <OtherFamilyCard key={f.id} family={f} />
            ))}
          </div>
        </section>
      )}

      {otherFamilies.length === 0 && allFamilies.length > 0 && (
        <section>
          <div className="card text-center py-8 text-forest-400">
            <p className="text-2xl mb-2">🌲</p>
            <p className="text-sm">You're the only family so far. Invite others to join Camp Crew!</p>
          </div>
        </section>
      )}
    </div>
  );
}
