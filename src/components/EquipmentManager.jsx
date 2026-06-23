import { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { EQUIPMENT_CATEGORIES, getItemMeta } from '../data/equipmentData';

// ── Constants ─────────────────────────────────────────────────────────────────
export const SHARED_ESSENTIALS = 'Shared Essentials';
export const BUILT_IN_CATS = ['Kitchen', 'Sleeping', 'Activities', 'Safety', 'Shelter', 'Tools'];
const SIZES = ['Small', 'Medium', 'Large'];

const CAT_ICONS = {
  [SHARED_ESSENTIALS]: '⭐',
  Kitchen: '🍳',
  Sleeping: '🏕️',
  Activities: '🎯',
  Safety: '🩹',
  Shelter: '⛺',
  Tools: '🪓',
};

// Handles both old { label, type } format and new { name } format
function getDisplayName(item) {
  return item.name || item.label || item.type || 'Unknown item';
}

// Maps lowercase category keys saved by the original EquipmentManager
// (e.g. 'kitchen') to the current Title Case names (e.g. 'Kitchen').
// Items added after the refactor already use Title Case and pass through unchanged.
const CAT_NORMALIZE = {
  kitchen:           'Kitchen',
  sleeping:          'Sleeping',
  activities:        'Activities',
  safety:            'Safety',
  shelter:           'Shelter',
  tools:             'Tools',
  'shared essentials': 'Shared Essentials',
};
function normalizeCategory(cat) {
  if (!cat) return BUILT_IN_CATS[0];
  return CAT_NORMALIZE[cat.toLowerCase()] ?? cat;
}

function getAllCats(customCategories) {
  return [SHARED_ESSENTIALS, ...BUILT_IN_CATS, ...(customCategories || [])];
}

// ── Inline qty editor ─────────────────────────────────────────────────────────
function EditableQty({ value, onCommit }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(value));
  useEffect(() => { if (!editing) setVal(String(value)); }, [value, editing]);

  function commit() {
    setEditing(false);
    const n = Math.max(1, parseInt(val, 10) || 1);
    if (n !== value) onCommit(n);
  }

  if (editing) {
    return (
      <input
        type="number" min="1" max="99"
        className="w-12 border border-forest-400 rounded px-1 py-0.5 text-sm bg-white
                   text-center focus:outline-none focus:ring-1 focus:ring-forest-500"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') { setVal(String(value)); setEditing(false); }
        }}
        autoFocus
      />
    );
  }
  return (
    <span
      onClick={() => setEditing(true)}
      title="Click to edit quantity"
      className="badge badge-forest cursor-text hover:bg-forest-200 transition-colors select-none"
    >
      ×{value}
    </span>
  );
}

// ── Size selector popover ─────────────────────────────────────────────────────
function SizeChip({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    function h(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        title="Click to change size"
        className={`text-xs rounded-full px-2.5 py-0.5 border transition-colors ${
          value
            ? 'bg-bark-100 text-bark-700 border-bark-300 hover:bg-bark-200'
            : 'text-forest-300 border-dashed border-forest-300 hover:border-forest-400 hover:text-forest-500'
        }`}
      >
        {value || 'size?'}
      </button>
      {open && (
        <div className="absolute left-0 top-7 z-30 bg-white border border-cream-300 rounded-lg shadow-lg py-1 min-w-[100px]">
          {['', ...SIZES].map((s) => (
            <button
              key={s}
              onClick={() => { onChange(s || null); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-sm hover:bg-forest-50 transition-colors ${
                value === s ? 'text-forest-700 font-semibold' : 'text-forest-600'
              }`}
            >
              {s || 'No size'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Move-to-category menu ─────────────────────────────────────────────────────
function MoveMenu({ currentCat, allCats, onMove }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    function h(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        title="Move to another category"
        className="text-forest-300 hover:text-forest-600 px-1.5 py-0.5 rounded
                   hover:bg-forest-100 text-base leading-none transition-colors"
      >
        ⋮
      </button>
      {open && (
        <div className="absolute right-0 top-6 z-30 bg-white border border-cream-300 rounded-lg
                        shadow-lg py-1 min-w-[170px]">
          <p className="px-3 py-1 text-xs text-forest-400 font-semibold uppercase tracking-wider">
            Move to
          </p>
          {allCats.filter((c) => c !== currentCat).map((c) => (
            <button
              key={c}
              onClick={() => { onMove(c); setOpen(false); }}
              className="w-full text-left px-3 py-1.5 text-sm text-forest-700
                         hover:bg-forest-50 flex items-center gap-2 transition-colors"
            >
              <span>{CAT_ICONS[c] || '📦'}</span>
              <span>{c}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function EquipmentManager({ equipment, customCategories, onSave }) {
  // ── Library add form ──
  const [libCat, setLibCat] = useState('Kitchen');
  const [libType, setLibType] = useState('');
  const [libQty, setLibQty] = useState(1);
  const [libSize, setLibSize] = useState('');

  // ── Custom add form ──
  const [custName, setCustName] = useState('');
  const [custCat, setCustCat] = useState(SHARED_ESSENTIALS);
  const [custQty, setCustQty] = useState(1);
  const [custSize, setCustSize] = useState('');

  // ── New category ──
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // ── Drag & drop ──
  const [dragOverCat, setDragOverCat] = useState(null);

  // ── Forms open state ──
  const [showForms, setShowForms] = useState(false);

  const allCats = getAllCats(customCategories);

  // The equipment type list for the current library category
  const libCatKey = libCat.toLowerCase();
  const libItems = EQUIPMENT_CATEGORIES[libCatKey]?.items || [];
  const libMeta = libType ? getItemMeta(libCatKey, libType) : null;

  function save({ eq, cats } = {}) {
    onSave({
      equipment: eq ?? equipment,
      customCategories: cats ?? customCategories ?? [],
    });
  }

  // ── Reset library form when category changes ──
  function handleLibCatChange(cat) {
    setLibCat(cat);
    setLibType('');
    setLibSize('');
  }

  // ── Add from library ──
  function handleLibAdd(e) {
    e.preventDefault();
    if (!libType) return;
    const meta = getItemMeta(libCatKey, libType);
    save({
      eq: [
        ...equipment,
        {
          id: uuidv4(),
          name: meta?.label || libType,
          category: libCat,
          quantity: Math.max(1, Number(libQty) || 1),
          size: (meta?.hasSizes && libSize) ? libSize : null,
          // keep legacy fields for backward compat
          type: libType,
          label: meta?.label || libType,
        },
      ],
    });
    setLibType('');
    setLibQty(1);
    setLibSize('');
  }

  // ── Add custom item ──
  function handleCustAdd(e) {
    e.preventDefault();
    if (!custName.trim()) return;
    save({
      eq: [
        ...equipment,
        {
          id: uuidv4(),
          name: custName.trim(),
          category: custCat,
          quantity: Math.max(1, Number(custQty) || 1),
          size: custSize || null,
        },
      ],
    });
    setCustName('');
    setCustQty(1);
    setCustSize('');
  }

  // ── Delete ──
  function handleDelete(id) {
    save({ eq: equipment.filter((i) => i.id !== id) });
  }

  // ── Move ──
  function handleMove(id, newCat) {
    save({ eq: equipment.map((i) => (i.id === id ? { ...i, category: newCat } : i)) });
  }

  // ── Inline update ──
  function handleUpdate(id, field, value) {
    save({ eq: equipment.map((i) => (i.id === id ? { ...i, [field]: value } : i)) });
  }

  // ── Create custom category ──
  function handleCreateCat(e) {
    e.preventDefault();
    const name = newCatName.trim();
    if (!name || allCats.includes(name)) return;
    save({ cats: [...(customCategories || []), name] });
    setCustCat(name);
    setNewCatName('');
    setShowNewCat(false);
  }

  // ── Drag & drop ──
  function onDragOver(e, cat) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverCat(cat);
  }
  function onDrop(e, cat) {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    if (id) handleMove(id, cat);
    setDragOverCat(null);
  }

  // ── Group items by category for display ──
  // normalizeCategory maps old lowercase keys ('kitchen') → Title Case ('Kitchen')
  // so items stored by any previous version of this component are found correctly.
  const grouped = {};
  for (const cat of allCats) {
    grouped[cat] = equipment.filter((i) => normalizeCategory(i.category) === cat);
  }

  const sharedCount = (grouped[SHARED_ESSENTIALS] || []).length;

  return (
    <div className="space-y-5">
      {/* ══ Header ══ */}
      <div className="flex items-center justify-between">
        <h3 className="section-title text-lg">
          🎒 Equipment
          <span className="text-sm font-sans font-normal text-forest-500">
            ({equipment.length} item{equipment.length !== 1 ? 's' : ''})
          </span>
        </h3>
        <button
          onClick={() => setShowForms((v) => !v)}
          className={showForms ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
        >
          {showForms ? 'Close' : '+ Add Equipment'}
        </button>
      </div>

      {/* ══ Add forms ══ */}
      {showForms && (
        <div className="grid sm:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
          {/* ── Library form ── */}
          <form
            onSubmit={handleLibAdd}
            className="bg-forest-50 border border-forest-200 rounded-xl p-4 space-y-3"
          >
            <p className="text-sm font-semibold text-forest-700">📋 Add from Library</p>

            <div>
              <label className="label">Category</label>
              <select
                className="select"
                value={libCat}
                onChange={(e) => handleLibCatChange(e.target.value)}
              >
                {BUILT_IN_CATS.map((c) => (
                  <option key={c} value={c}>
                    {CAT_ICONS[c]} {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Equipment Type</label>
              <select
                className="select"
                value={libType}
                onChange={(e) => { setLibType(e.target.value); setLibSize(''); }}
                required
              >
                <option value="">Select item…</option>
                {libItems.map((item) => (
                  <option key={item.type} value={item.type}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Qty</label>
                <input
                  type="number" min="1" max="99"
                  className="input text-center"
                  value={libQty}
                  onChange={(e) => setLibQty(e.target.value)}
                />
              </div>
              {libMeta?.hasSizes && (
                <div>
                  <label className="label">Size</label>
                  <select className="select" value={libSize} onChange={(e) => setLibSize(e.target.value)}>
                    <option value="">—</option>
                    {libMeta.sizes.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button type="submit" className="btn-primary btn-sm w-full">
              Add Equipment
            </button>
          </form>

          {/* ── OR divider ── */}
          <div className="flex sm:flex-col items-center justify-center gap-2 py-2">
            <div className="flex-1 h-px sm:h-auto sm:w-px bg-cream-400" />
            <span className="text-xs font-semibold text-forest-400 uppercase tracking-wider px-2 py-1
                             bg-cream-200 rounded-full">or</span>
            <div className="flex-1 h-px sm:h-auto sm:w-px bg-cream-400" />
          </div>

          {/* ── Custom form ── */}
          <form
            onSubmit={handleCustAdd}
            className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3"
          >
            <p className="text-sm font-semibold text-amber-800">✏️ Add Custom Item</p>

            <div>
              <label className="label">Item Name</label>
              <input
                type="text"
                className="input"
                placeholder='e.g. "Coleman 2-Burner Stove"'
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="label">Category</label>
              <select className="select" value={custCat} onChange={(e) => setCustCat(e.target.value)}>
                {allCats.map((c) => (
                  <option key={c} value={c}>
                    {CAT_ICONS[c] || '📦'} {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Qty</label>
                <input
                  type="number" min="1" max="99"
                  className="input text-center"
                  value={custQty}
                  onChange={(e) => setCustQty(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Size</label>
                <select className="select" value={custSize} onChange={(e) => setCustSize(e.target.value)}>
                  <option value="">—</option>
                  {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <button type="submit" className="btn-primary btn-sm w-full bg-amber-600 hover:bg-amber-700">
              Add Custom Item
            </button>
          </form>
        </div>
      )}

      {/* ── New Category ── */}
      {showForms && (
        <div className="flex items-center gap-3">
          {showNewCat ? (
            <form onSubmit={handleCreateCat} className="flex items-center gap-2 flex-1">
              <input
                type="text"
                className="input flex-1"
                placeholder='New category name, e.g. "Fishing Gear"'
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                autoFocus
                required
              />
              <button type="submit" className="btn-primary btn-sm">Create</button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => { setShowNewCat(false); setNewCatName(''); }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              onClick={() => setShowNewCat(true)}
              className="text-forest-500 hover:text-forest-700 text-sm font-medium flex items-center
                         gap-1.5 hover:bg-forest-50 px-3 py-2 rounded-lg transition-colors border
                         border-dashed border-forest-300 hover:border-forest-500"
            >
              + Create New Category
            </button>
          )}
        </div>
      )}

      {/* ══ Current Inventory ══ */}
      <div>
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-cream-300">
          <span className="text-xs font-bold text-forest-500 uppercase tracking-widest">
            Current Inventory
          </span>
          {sharedCount > 0 && (
            <span className="badge bg-amber-100 text-amber-700 border border-amber-200">
              ⭐ {sharedCount} campout-visible
            </span>
          )}
        </div>

        {equipment.length === 0 ? (
          <div className="text-center py-10 text-forest-400 bg-cream-100 rounded-xl border border-cream-300">
            <p className="text-3xl mb-2">🎒</p>
            <p className="text-sm">No equipment yet.</p>
            <button
              onClick={() => setShowForms(true)}
              className="mt-3 text-forest-600 hover:underline text-sm font-medium"
            >
              + Add your first item
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {allCats.map((cat) => {
              const items = grouped[cat] || [];
              if (items.length === 0 && cat !== SHARED_ESSENTIALS) return null;

              const isShared = cat === SHARED_ESSENTIALS;
              const isTarget = dragOverCat === cat;

              return (
                <div
                  key={cat}
                  onDragOver={(e) => onDragOver(e, cat)}
                  onDrop={(e) => onDrop(e, cat)}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setDragOverCat(null);
                  }}
                  className={`rounded-xl border-2 overflow-hidden transition-all ${
                    isTarget
                      ? 'border-forest-500 shadow-md'
                      : isShared
                      ? 'border-amber-300'
                      : 'border-cream-300'
                  }`}
                >
                  {/* Category header */}
                  <div
                    className={`flex items-center gap-2 px-3 py-2 ${
                      isShared
                        ? isTarget ? 'bg-amber-200' : 'bg-amber-100'
                        : isTarget ? 'bg-forest-100' : 'bg-cream-200'
                    }`}
                  >
                    <span>{CAT_ICONS[cat] || '📦'}</span>
                    <span
                      className={`font-semibold text-sm uppercase tracking-wide ${
                        isShared ? 'text-amber-800' : 'text-forest-700'
                      }`}
                    >
                      {cat}
                    </span>
                    {isShared && (
                      <span className="ml-1 text-xs bg-amber-500 text-white px-2 py-0.5 rounded-full font-medium">
                        Campout Visible
                      </span>
                    )}
                    {isTarget ? (
                      <span className="ml-auto text-xs text-forest-600 font-medium animate-pulse">
                        Drop here →
                      </span>
                    ) : (
                      <span className="ml-auto text-xs text-forest-400">
                        {items.length} item{items.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  {/* Items */}
                  <div className={isShared ? 'bg-amber-50' : 'bg-cream-50'}>
                    {items.length === 0 ? (
                      <p className="px-4 py-2.5 text-sm text-forest-400 italic">
                        {isTarget ? 'Release to move here' : 'Empty — drag items here or add above.'}
                      </p>
                    ) : (
                      <div className="divide-y divide-cream-200">
                        {items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-2 px-3 py-2 group hover:bg-white/60"
                          >
                            {/* Drag handle */}
                            <span
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                e.dataTransfer.setData('text/plain', item.id);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              className="text-forest-300 hover:text-forest-500 cursor-grab
                                         active:cursor-grabbing select-none flex-shrink-0 text-base"
                              title="Drag to move to another category"
                            >
                              ⠿
                            </span>

                            {/* Name — read both old .label/.type and new .name formats */}
                            <span className="flex-1 min-w-0 text-sm font-medium text-forest-900 truncate">
                              {getDisplayName(item)}
                            </span>

                            {/* Quantity (click to edit) */}
                            <EditableQty
                              value={item.quantity}
                              onCommit={(v) => handleUpdate(item.id, 'quantity', v)}
                            />

                            {/* Size (click to change) */}
                            <SizeChip
                              value={item.size}
                              onChange={(v) => handleUpdate(item.id, 'size', v)}
                            />

                            {/* Move menu */}
                            <MoveMenu
                              currentCat={cat}
                              allCats={allCats}
                              onMove={(newCat) => handleMove(item.id, newCat)}
                            />

                            {/* Delete */}
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600
                                         hover:bg-red-50 rounded p-1 transition-all text-xs flex-shrink-0"
                              title="Remove item"
                            >
                              🗑
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
