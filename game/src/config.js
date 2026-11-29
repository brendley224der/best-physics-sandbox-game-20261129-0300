// Tumbleyard — the numbers the whole game agrees on: the field, the gravity,
// the parts and what they cost the player to place. One place for tuning.
export const FIELD = {
  width: 1280,
  height: 720,
  groundY: 648,
  gapX0: 880,
  gapX1: 960,
  goal: { x: 1000, y: 548, w: 240, h: 100 },
};

export const PHYSICS = {
  gravity: 1500,
  substeps: 2,
  iterations: 14,
  airDrag: 0.999,
  groundFriction: 0.999,
  bounce: 0.32,
  maxParticles: 420,
  maxConstraints: 700,
};

// What each toolbar part is: its colour, its size and how it behaves.
export const PARTS = {
  beam:   { label: 'Beam',   key: '1', color: '#b07a3f', edge: '#7d5426', width: 14 },
  girder: { label: 'Girder', key: '2', color: '#5f7d95', edge: '#3c5568', width: 10 },
  box:    { label: 'Crate',  key: '3', color: '#c98f3d', edge: '#8a5f22', size: 44 },
  ball:   { label: 'Ball',   key: '4', color: '#e4572e', edge: '#a83216', radius: 17 },
  wheel:  { label: 'Wheel',  key: '5', color: '#3a3f4a', edge: '#20242c', radius: 24 },
  rope:   { label: 'Rope',   key: '6', color: '#d9c08a', edge: '#a68d55', width: 4 },
  balloon:{ label: 'Balloon',key: '7', color: '#e86a92', edge: '#b23a63', radius: 20 },
  bomb:   { label: 'Bomb',   key: '8', color: '#23232b', edge: '#000000', radius: 15 },
};

export const TOOLS = {
  build: { label: 'Build', key: 'B' },
  grab:  { label: 'Grab',  key: 'G' },
  erase: { label: 'Erase', key: 'E' },
};

// How long the tower must stand, and how many balls banked, before the yard cheers.
export const GOALS = { standSeconds: 10, ballsToBank: 3, towerHeight: 320 };
