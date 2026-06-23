export const EQUIPMENT_CATEGORIES = {
  kitchen: {
    label: 'Kitchen',
    icon: '🍳',
    items: [
      { type: 'camp-stove', label: 'Camp Stove' },
      { type: 'propane-canister', label: 'Propane Canister' },
      { type: 'cooler', label: 'Cooler', hasSizes: true, sizes: ['Small', 'Medium', 'Large'] },
      { type: 'pot-pan-set', label: 'Pot & Pan Set' },
      { type: 'plates-bowls', label: 'Plates & Bowls Set' },
      { type: 'utensils-set', label: 'Utensils Set' },
      { type: 'knife-set', label: 'Knife Set' },
      { type: 'cutting-board', label: 'Cutting Board' },
      { type: 'can-opener', label: 'Can Opener' },
      { type: 'camp-coffee-maker', label: 'Camp Coffee Maker' },
      { type: 'lantern', label: 'Lantern' },
      { type: 'tablecloth', label: 'Tablecloth' },
      { type: 'water-jug', label: 'Water Jug' },
      { type: 'dish-soap', label: 'Dish Soap & Scrubber' },
      { type: 'grill-grate', label: 'Grill Grate' },
      { type: 'camp-table', label: 'Camp Table' },
      { type: 'camp-chairs', label: 'Camp Chairs' },
      { type: 'dutch-oven', label: 'Dutch Oven' },
      { type: 'camp-sink', label: 'Camp Sink / Wash Basin' },
    ],
  },
  sleeping: {
    label: 'Sleeping',
    icon: '🏕️',
    items: [
      { type: 'tent', label: 'Tent', hasSizes: true, sizes: ['2-Person', '4-Person', '6-Person+'] },
      { type: 'sleeping-bag', label: 'Sleeping Bag', hasSizes: true, sizes: ['Kids', 'Regular', 'XL'] },
      { type: 'sleeping-pad', label: 'Sleeping Pad', hasSizes: true, sizes: ['Regular', 'Long'] },
      { type: 'pillow', label: 'Pillow' },
      { type: 'hammock', label: 'Hammock' },
      { type: 'air-mattress', label: 'Air Mattress', hasSizes: true, sizes: ['Twin', 'Full', 'Queen'] },
      { type: 'blanket', label: 'Blanket' },
      { type: 'cot', label: 'Cot' },
    ],
  },
  activities: {
    label: 'Activities',
    icon: '🎯',
    items: [
      { type: 'fishing-rod', label: 'Fishing Rod' },
      { type: 'fishing-tackle', label: 'Fishing Tackle Box' },
      { type: 'frisbee', label: 'Frisbee' },
      { type: 'football', label: 'Football' },
      { type: 'soccer-ball', label: 'Soccer Ball' },
      { type: 'volleyball-net', label: 'Volleyball & Net' },
      { type: 'cornhole', label: 'Cornhole Set' },
      { type: 'card-games', label: 'Card & Board Games' },
      { type: 'bike', label: 'Bike' },
      { type: 'kayak', label: 'Kayak / Canoe' },
      { type: 'life-jacket', label: 'Life Jacket' },
      { type: 'hiking-poles', label: 'Hiking Poles' },
      { type: 'badminton', label: 'Badminton Set' },
      { type: 'bocce', label: 'Bocce Ball Set' },
      { type: 'horseshoes', label: 'Horseshoes' },
      { type: 'kite', label: 'Kite' },
    ],
  },
  safety: {
    label: 'Safety',
    icon: '🩹',
    items: [
      { type: 'first-aid-kit', label: 'First Aid Kit' },
      { type: 'flashlight', label: 'Flashlight' },
      { type: 'headlamp', label: 'Headlamp' },
      { type: 'fire-extinguisher', label: 'Fire Extinguisher' },
      { type: 'whistle', label: 'Whistle' },
      { type: 'bear-spray', label: 'Bear Spray' },
      { type: 'emergency-blanket', label: 'Emergency Blanket' },
      { type: 'rope', label: 'Rope' },
      { type: 'bug-spray', label: 'Bug Spray' },
      { type: 'sunscreen', label: 'Sunscreen' },
      { type: 'water-filter', label: 'Water Filter' },
    ],
  },
  shelter: {
    label: 'Shelter',
    icon: '⛺',
    items: [
      { type: 'tarp', label: 'Tarp', hasSizes: true, sizes: ['Small', 'Medium', 'Large'] },
      { type: 'canopy-tent', label: 'Canopy Tent', hasSizes: true, sizes: ['10×10', '12×12', '10×20'] },
      { type: 'stakes-guylines', label: 'Stakes & Guylines' },
      { type: 'camp-rug', label: 'Camp Rug' },
      { type: 'privacy-screen', label: 'Privacy Screen' },
      { type: 'screen-house', label: 'Screen House' },
    ],
  },
  tools: {
    label: 'Tools',
    icon: '🪓',
    items: [
      { type: 'axe', label: 'Axe / Hatchet' },
      { type: 'hand-saw', label: 'Hand Saw' },
      { type: 'multi-tool', label: 'Multi-Tool' },
      { type: 'shovel', label: 'Shovel' },
      { type: 'hammer-mallet', label: 'Hammer / Mallet' },
      { type: 'duct-tape', label: 'Duct Tape' },
      { type: 'zip-ties', label: 'Zip Ties' },
      { type: 'paracord', label: 'Paracord' },
      { type: 'lighter-matches', label: 'Lighter & Matches' },
      { type: 'fire-starter', label: 'Fire Starter' },
      { type: 'camp-saw', label: 'Folding Camp Saw' },
    ],
  },
};

export function getItemMeta(category, type) {
  const cat = EQUIPMENT_CATEGORIES[category];
  if (!cat) return null;
  return cat.items.find((i) => i.type === type) || null;
}

export function getItemLabel(category, type) {
  const meta = getItemMeta(category, type);
  return meta ? meta.label : type;
}
