// LAYOUT DATA ONLY. No Three.js here.
//
// All three flats are the same type, so each is described in the same local plan:
//   x = metres from the hall's back (west) wall towards the end of the long arm
//   n = metres from the party wall towards the lobby side
// FLATS says how each local plan is mirrored into the world.
// Directions: N = +n, S = -n, E = +x, W = -x.

const C_AXIS = 14.5; // office 2 is mirrored across the landing (GUESS)
export const FLATS = {
  A: { name: 'Office 1A', x: v => v, z: n => -n, sx: 1, sz: -1, ceiling: 2.8 },
  B: { name: 'Office 1B', x: v => v, z: n => n, sx: 1, sz: 1, ceiling: 3.0 },
  C: { name: 'Office 2', x: v => C_AXIS - v, z: n => -n, sx: -1, sz: -1, ceiling: 3.0 },
  L: { name: 'Landing', x: v => v, z: n => -n, sx: 1, sz: -1, ceiling: 3.0 },
};

const WHITE = '#eeeeec', CREAM = '#efe6c4', DADO = '#d3c6a8', GREY = '#dcdbd7';

// rect = [x1, n1, x2, n2] on wall centre lines
export const ROOMS = [
  // ---- 1A white office ----
  { flat: 'A', id: 'a-hall', name: 'Main hall', wall: WHITE, rects: [[0, 0, 4.2, 4.7], [4.2, 1.5, 7.25, 4.7]], label: [3.7, 3.0] },
  { flat: 'A', id: 'a-lobby', name: 'Lobby', wall: '#ebe9e2', rects: [[0, 4.7, 2.4, 6.6]] },
  { flat: 'A', id: 'a-corridor', name: 'Corridor', wall: '#e6e4df', rects: [[-4.7, 2.3, 0, 3.5]] },
  { flat: 'A', id: 'a-director', name: 'Director room', wall: '#ecebe4', rects: [[2.4, 4.7, 7.25, 8.8]] },
  { flat: 'A', id: 'a-staff', name: 'Employees room', wall: '#e9edf1', rects: [[-4.7, 5.15, 0, 8.8], [-1.7, 3.5, 0, 5.15]] },
  { flat: 'A', id: 'a-wc', name: 'Washroom', note: 'not filmed', wall: GREY, floor: 'greytile', rects: [[0, 6.6, 2.4, 8.8]] },
  { flat: 'A', id: 'a-wc2', name: 'Washroom', note: 'not filmed', wall: GREY, floor: 'greytile', rects: [[-4.7, 3.5, -1.7, 5.15]] },
  { flat: 'A', id: 'a-power', name: 'Inverter room', wall: '#d9d5cc', rects: [[-2.1, 0, 0, 2.3]] },
  { flat: 'A', id: 'a-kitchen', name: 'Kitchen', wall: '#efe7cf', rects: [[-4.7, 0, -2.1, 2.3]] },
  // ---- 1B cream office ----
  { flat: 'B', id: 'b-hall', name: 'Main hall', wall: CREAM, rects: [[0, 0, 4.2, 4.7], [4.2, 1.5, 7.25, 4.7]], label: [3.7, 3.0] },
  { flat: 'B', id: 'b-lobby', name: 'Lobby', wall: CREAM, dado: DADO, rects: [[0, 4.7, 2.4, 6.6]] },
  { flat: 'B', id: 'b-corridor', name: 'Corridor', wall: CREAM, dado: DADO, rects: [[-4.7, 2.3, 0, 3.5]] },
  { flat: 'B', id: 'b-meeting', name: 'Meeting room', wall: CREAM, rects: [[2.4, 4.7, 7.25, 8.8]] },
  { flat: 'B', id: 'b-banner', name: 'Banner room', wall: CREAM, dado: DADO, rects: [[-4.7, 5.15, 0, 8.8], [-1.7, 3.5, 0, 5.15]] },
  { flat: 'B', id: 'b-wc', name: 'Washroom', note: 'not filmed', wall: GREY, floor: 'greytile', rects: [[0, 6.6, 2.4, 8.8]] },
  { flat: 'B', id: 'b-wc2', name: 'Washroom', note: 'not filmed', wall: GREY, floor: 'greytile', rects: [[-4.7, 3.5, -1.7, 5.15]] },
  { flat: 'B', id: 'b-small', name: 'Small office', wall: CREAM, rects: [[-2.1, 0, 0, 2.3]] },
  { flat: 'B', id: 'b-prayer', name: 'Prayer room', wall: CREAM, floor: 'carpet', rects: [[-4.7, 0, -2.1, 2.3]] },
  // ---- 2 play / eat office ----
  { flat: 'C', id: 'c-hall', name: 'Cafe hall', wall: '#e4e2dc', rects: [[0, 0, 4.2, 4.7], [4.2, 1.5, 7.25, 4.7]], label: [3.4, 2.6] },
  { flat: 'C', id: 'c-lobby', name: 'Lobby', wall: '#dfb878', rects: [[0, 4.7, 2.4, 6.6]] },
  { flat: 'C', id: 'c-corridor', name: 'Corridor', wall: '#dfddda', rects: [[-4.7, 2.3, 0, 3.5]] },
  { flat: 'C', id: 'c-game', name: 'Game room', wall: '#e0dfda', rects: [[2.4, 4.7, 7.25, 8.8]] },
  { flat: 'C', id: 'c-lounge', name: 'Lounge / gym', wall: '#e6e5df', rects: [[-4.7, 5.15, 0, 8.8], [-1.7, 3.5, 0, 5.15]] },
  { flat: 'C', id: 'c-wc', name: 'Washroom', wall: '#dfe3e2', dado: '#c9cfc6', band: '#8a9094', floor: 'greytile', rects: [[0, 6.6, 2.4, 8.8]] },
  { flat: 'C', id: 'c-wc2', name: 'Washroom', note: 'only basin seen', wall: '#dfe3e2', dado: '#c9cfc6', floor: 'greytile', rects: [[-4.7, 3.5, -1.7, 5.15]] },
  { flat: 'C', id: 'c-spare', name: 'Spare room', wall: '#d8d4c9', rects: [[-2.1, 0, 0, 2.3]] },
  { flat: 'C', id: 'c-kitchen', name: 'Kitchen', wall: '#e8e8e2', rects: [[-4.7, 0, -2.1, 2.3]] },
  { flat: 'C', id: 'c-green', name: 'Green area', note: 'size guessed', wall: '#dfe2e2', floor: 'turf', rects: [[-8.2, 0, -4.7, 3.5]] },
  // ---- shared landing ----
  { flat: 'L', id: 'landing', name: 'Shared landing', note: 'guessed', wall: '#c9c8c3', rects: [[4.2, -1.5, 10.3, 1.5]] },
  { flat: 'L', id: 'stairs', name: 'Stairs', note: 'guessed', wall: '#bdbcb8', rects: [[7.25, -4.7, 10.3, -1.5]] },
];

// Painted wall areas: rect must contain the wall face, dir = side of the room the wall is on
export const PAINT = [
  { flat: 'B', dir: 'E', rect: [7.0, 1.5, 7.5, 4.7], color: '#12936c' },
  { flat: 'B', dir: 'W', rect: [-0.2, 3.5, 0.2, 4.7], color: CREAM, dado: DADO },
  { flat: 'B', dir: 'N', rect: [2.4, 4.5, 7.25, 4.9], color: '#e6dfcc' },
  { flat: 'B', dir: 'S', rect: [2.4, 4.5, 7.25, 4.9], color: CREAM, dado: DADO },
  { flat: 'B', dir: 'N', rect: [2.4, 8.6, 7.25, 9.0], color: '#dcc999' },
  { flat: 'C', dir: 'W', rect: [-0.2, 3.5, 0.2, 4.7], color: '#f0c81e' },
  { flat: 'C', dir: 'W', rect: [-0.2, 4.7, 0.2, 5.3], color: '#f0c81e' },
  { flat: 'C', dir: 'W', rect: [-0.2, 0, 0.2, 2.3], color: '#ddd8c6' },
  { flat: 'C', dir: 'S', rect: [-4.7, 5.0, -1.7, 5.3], color: '#c2c4c2' },
];

// ---- Walls. Openings: { at: centre along the wall, w, h, sill?, kind } ----
// kinds: gap | wood | glass | white | alu | slide | window.  hinge: which end ('-' or '+'), swing: side the leaf opens to
const V = (x, a, b, open = [], o = {}) => ({ axis: 'n', at: x, a, b, open, ...o });
const H = (n, a, b, open = [], o = {}) => ({ axis: 'x', at: n, a, b, open, ...o });
const win = (at, w, sill, top, o = {}) => ({ at, w, sill, h: top, kind: 'window', ...o });

function flatWalls(f) {
  const A = f === 'A', B = f === 'B', C = f === 'C';
  const w = [
    V(4.2, 0, 1.5, [{ at: 0.82, w: 1.0, h: 2.1, kind: 'wood', plank: true, hinge: '-', swing: 'W', angle: B ? 0 : A ? 78 : 72, id: 'entry', grille: C }]),
    H(1.5, 4.2, 7.25),
    H(4.7, 2.4, 7.25),
    V(2.4, 4.7, 8.8, [
      { at: 5.72, w: 0.95, h: 2.1, kind: A ? 'glass' : 'wood', hinge: '-', swing: 'E', angle: 85, id: 'east-room' },
      ...(A ? [] : [{ at: 7.05, w: 0.75, h: 2.1, kind: 'wood', hinge: '-', swing: 'W', angle: 0, id: 'wc-side' }]),
    ]),
    H(6.6, 0, 2.4, [{ at: 0.62, w: 0.8, h: 2.1, kind: 'wood', hinge: '+', swing: 'N', angle: C ? 70 : 0, id: 'wc' }].map(d => C ? { ...d, hinge: '-' } : d)),
    H(8.8, -4.7, 7.25, [
      win(-2.5, 1.9, 0.95, 1.95, { blind: A ? 'full' : 'part' }),
      win(C ? 1.05 : 1.5, 0.6, 1.55, 2.05),
      win(B ? 4.9 : A ? 4.35 : 4.9, A ? 2.1 : 1.7, 0.95, 1.95, { blind: A ? 'full' : B ? 'part' : 'top' }),
    ]),
    V(-4.7, 0, 8.8, [
      win(1.25, 0.9, 1.1, 1.95),
      C ? { at: 2.9, w: 0.95, h: 2.75, kind: 'alu', hinge: '-', swing: 'W', angle: 0, id: 'end' }
        : { at: 2.9, w: 0.95, h: 2.05, kind: 'white', hinge: '-', swing: 'W', angle: 0, id: 'end', locked: true, dart: A },
    ]),
    V(0, 0, 2.3),
    V(0, 3.5, 8.8, [{ at: 5.85, w: 0.95, h: 2.1, kind: A ? 'glass' : 'wood', hinge: '-', swing: 'W', angle: 85, id: 'west-room' }]),
    H(2.3, -4.7, 0, [
      { at: -0.85, w: 0.85, h: 2.1, kind: A ? 'glass' : C ? 'slide' : 'wood', hinge: '+', swing: 'S', angle: 80, id: 'small' },
      { at: -2.85, w: 0.85, h: 2.1, kind: 'wood', hinge: '+', swing: 'S', angle: 85, id: 'back' },
    ]),
    H(3.5, -4.7, 0, C ? [win(-3.0, 0.4, 1.5, 2.0), win(-3.6, 0.35, 2.2, 2.6)] : []),
    V(-2.1, 0, 2.3),
    H(5.15, -4.7, -1.7),
    V(-1.7, 3.5, 5.15, [{ at: 4.45, w: 0.75, h: 2.1, kind: 'wood', hinge: '+', swing: 'W', angle: C ? 80 : 0, id: 'wc-attached' }]),
  ];
  if (A) w.push(H(0, -4.7, 4.2, [{ at: 3.42, w: 0.95, h: 2.1, kind: 'gap' }], { t: 0.3 })); // joins 1A and 1B
  if (C) w.push(H(0, -8.2, 4.2, [], { t: 0.3 }), H(3.5, -8.2, -4.7), V(-8.2, 0, 3.5));
  if (!C) w.push(V(7.25, 1.5, 8.8)); // shared by 1A and office 2
  return w.map(x => ({ flat: f, ...x }));
}
export const WALLS = [
  ...['A', 'B', 'C'].flatMap(flatWalls),
  { flat: 'L', ...V(10.3, -4.7, 0) },
  { flat: 'L', ...H(-4.7, 7.25, 10.3) },
];

// ---- Furniture: [type, x, n, dir, options]. dir = way the item faces (where the user stands or sits) ----
const deskRow = (list, n, dir, w = 1.15, o = {}) => list.map((x, i) => ['workstation', x, n, dir, { w, seed: i, ...o }]);
const deskCol = (x, list, dir, w = 1.0, o = {}) => list.map((n, i) => ['workstation', x, n, dir, { w, seed: i + 3, ...o }]);
const cafe = (x, n, ...cols) => [['cafeTable', x, n, 'S'], ...cols.map((c, i) => {
  const a = (i / cols.length) * Math.PI * 2 + 0.6; return ['cafeChair', x + Math.cos(a) * 0.62, n + Math.sin(a) * 0.62, 'S', { color: c, toward: [x, n] }];
})];
const RED = '#d2262e', YEL = '#f2c200', WHT = '#f1f0ec', NAV = '#3c4654';

export const ITEMS = {
  A: [
    ...deskRow([3.12, 4.27, 5.42, 6.57], 4.32, 'S'), ['helmet', 2.85, 4.25, 'S'],
    ['workstation', 4.95, 1.88, 'N', { w: 1.15, seed: 0, mine: true }], ['workstation', 6.1, 1.88, 'N', { w: 1.15, seed: 1 }],
    ...deskCol(0.38, [0.68, 1.7], 'E'),
    ['highTable', 0.42, 4.3, 'E'], ['barStool', 0.42, 3.72, 'E', { color: RED, shell: true }], ['barStool', 0.42, 4.92, 'E', { color: RED, shell: true }],
    ['wallShelf', 0.075, 1.75, 'E', { y: 1.62, w: 0.8, plants: 3 }],
    ['plant', 1.95, 6.25, 'S', { h: 0.75 }],
    ['faceScanner', 4.125, 1.42, 'W'],
    ['extinguisher', -0.45, 3.425, 'S'],
    ...[-0.9, -1.25, -1.6, -1.95, -2.3].map(x => ['bottle', x, 3.25, 'S']),
    ['ac', 0.075, 4.0, 'E', { y: 2.4 }],
    ['fan', 1.9, 3.5, 'S'], ['fan', 5.9, 3.1, 'S'],
    ['panelLight', 3.6, 3.2, 'S'], ['downlight', 1.2, 1.2, 'S'], ['downlight', 1.2, 3.2, 'S'], ['downlight', 4.9, 2.6, 'S'], ['downlight', 4.9, 3.7, 'S'], ['downlight', 1.2, 5.7, 'S'], ['downlight', -2.4, 2.9, 'S'],
    // director room
    ['execDesk', 6.1, 7.75, 'E', { w: 1.35, chair: 'office', cab: -1 }], ['execDesk', 5.55, 5.65, 'E', { w: 1.55, chair: 'none', big: true, cab: 1 }],
    ['redChair', 4.72, 5.12, 'N'], ['redChair', 4.05, 5.12, 'N'], ['barStool', 6.6, 6.7, 'S', { color: '#1c1c1e' }], ['officeChair', 6.6, 5.6, 'W'],
    ['sofa', 4.45, 8.3, 'S', { color: '#77787a', w: 1.55 }], ['foldTable', 4.4, 7.55, 'S'], ['lowCabinet', 2.72, 6.36, 'E'], ['barStool', 3.15, 8.35, 'S', { color: '#1c1c1e' }],
    ['wardrobe', 2.72, 8.22, 'E', { w: 0.95 }], ['awardShelf', 2.62, 6.95, 'E'], ['planterShelf', 5.75, 4.775, 'N'],
    ['ac', 5.75, 8.725, 'S', { y: 2.2 }], ['fan', 4.5, 6.8, 'S'], ['panelLight', 5.7, 7.6, 'S'], ['panelLight', 5.7, 5.9, 'S'],
    // employees room
    ...deskRow([-3.95, -2.75, -1.55], 8.42, 'S'), ...deskCol(-0.38, [7.35], 'W'), ...deskRow([-3.95, -2.8], 5.53, 'N'),
    ['wardrobe', -0.38, 4.4, 'W', { w: 1.55 }], ['ac', -0.75, 8.725, 'S', { y: 2.4 }], ['clock', -4.625, 7.3, 'E', { y: 1.95, color: '#17181a' }],
    ['fan', -2.3, 7.0, 'S'], ['downlight', -1.2, 6.2, 'S'], ['downlight', -3.6, 6.2, 'S'], ['downlight', -1.2, 7.8, 'S'], ['tubeLight', -3.3, 7.6, 'S'], ['downlight', -0.8, 4.4, 'S'],
    // small rooms
    ['inverter', -1.98, 1.15, 'E'], ['officeChair', -0.6, 0.7, 'N'], ['downlight', -1, 1.2, 'S'],
    ['kitchen', -3.4, 0, 'N', { x1: -4.625, x2: -2.175, depth: 2.15, style: 'A' }], ['dispenser', -4.35, 2.0, 'S'], ['downlight', -3.4, 1.2, 'S'],
    ['wcSet', 1.6, 8.3, 'S'], ['wcSet', -4.0, 4.3, 'E'],
    // small things seen in the photos: cameras, switches, sockets, bags, bins (exact spots are approximate)
    ['cctv', 7.175, 4.5, 'W', { y: 2.5 }], ['cctv', 4.125, 1.2, 'W', { y: 2.5 }], ['cctv', 7.175, 5.0, 'W', { y: 2.45 }], ['switches', 4.45, 1.575, 'N'], ['switches', 2.25, 0.15, 'N', { w: 0.22 }], ['switches', 0.2, 4.775, 'N'], ['switches', 2.475, 4.95, 'E'], ['switches', -0.075, 5.2, 'W'],
    ['socket', 7.175, 2.3, 'W'], ['socket', 0.075, 3.0, 'E'], ['socket', 7.175, 6.6, 'W'], ['bin', 4.45, 1.95, 'N'], ['bin', -0.3, 8.5, 'W'], ['backpack', -2.2, 8.2, 'S', { seed: 1 }],
    ['downlight', 1.6, 7.7, 'S'], ['downlight', -3.5, 4.3, 'S'],
  ],
  B: [
    ...deskRow([2.98, 3.9, 4.82, 5.74, 6.66], 4.32, 'S', 0.92), ...deskRow([4.95, 6.1], 1.88, 'N'),
    ['workstation', 0.4, 1.72, 'E', { w: 1.0, seed: 1, pink: true }], ['zDesk', 1.5, 0.62, 'W', { w: 1.2 }],
    ['sofa', 0.48, 4.35, 'E', { color: '#1f6b57', w: 1.4 }], ['foldTable', 0.35, 3.68, 'E', { color: '#e8dfca', small: true }],
    ['wallShelf', 6.5, 1.575, 'N', { y: 1.75, w: 0.35, plants: 1 }], ['wallShelf', 6.5, 1.575, 'N', { y: 2.05, w: 0.35, plants: 1 }],
    ['ac', 0.075, 1.3, 'E', { y: 2.55 }], ['clock', 0.075, 1.15, 'E', { y: 2.0, color: '#d9ead8' }],
    ['cageLamp', 4.0, 3.1, 'E'], ['fan', 2.9, 2.7, 'S'], ['fan', 5.9, 3.1, 'S'], ['wallLamp', 4.4, 4.625, 'S'], ['wallLamp', 7.175, 3.1, 'W'],
    ['ladder', -3.7, 2.55, 'N'], ['extinguisher', -4.2, 2.375, 'N', { y: 0.3 }],
    // meeting room
    ['meetingTable', 5.35, 7.2, 'S'],
    ['officeChair', 6.75, 7.15, 'W'], ['officeChair', 4.75, 6.4, 'N', { chrome: true }], ['officeChair', 5.7, 6.4, 'N', { wrap: true }], ['officeChair', 4.0, 7.0, 'E', { wrap: true }], ['officeChair', 5.0, 8.05, 'S'], ['officeChair', 6.0, 8.05, 'S'],
    ['tv', 7.175, 7.35, 'W', { y: 1.65, w: 0.95 }], ['sideTable', 6.9, 6.3, 'W'], ['heater', 6.85, 5.8, 'W'], ['fan', 4.8, 6.8, 'S'], ['wallLamp', 4.9, 8.725, 'S', { y: 2.35 }], ['wallLamp', 4.2, 4.775, 'N'], ['wardrobe', 2.66, 8.3, 'E', { w: 0.8 }],
    // banner room
    ...deskRow([-4.05, -2.95, -1.85], 8.42, 'S', 1.1), ...deskRow([-3.95, -2.85], 5.53, 'N', 1.1), ['workstation', -0.38, 7.0, 'W', { w: 1.1, seed: 2 }], ['officeChair', -3.9, 6.9, 'E', { wrap: true }],
    ['ac', -3.2, 8.725, 'S', { y: 2.45 }], ['fan', -2.3, 7.0, 'S'], ['tubeLight', -3.4, 7.0, 'S'],
    // small rooms
    ['plainDesk', -1.62, 0.75, 'E', { w: 1.1 }], ['officeChair', -0.85, 0.65, 'W'], ['barStool', -1.7, 1.75, 'E', { color: '#1c1c1e' }], ['downlight', -1, 1.2, 'S'],
    ['curtain', -3.4, 0.35, 'N', { w: 2.4 }], ['prayerMat', -3.2, 1.3, 'N'], ['cushion', -4.35, 0.8, 'N'], ['downlight', -3.4, 1.4, 'S'],
    ['wcSet', 1.6, 8.3, 'S'], ['wcSet', -4.0, 4.3, 'E'],
    ['cctv', 7.175, 1.75, 'W', { y: 2.7 }], ['cctv', 7.175, 4.95, 'W', { y: 2.6 }], ['switches', 4.45, 1.575, 'N'], ['switches', 2.475, 4.95, 'E'], ['switches', -0.075, 5.2, 'W'], ['socket', 7.175, 3.1, 'W'], ['socket', 7.175, 5.6, 'W'], ['socket', 7.175, 6.6, 'W'], ['bin', -1.9, 5.4, 'N'], ['bin', 1.0, 0.35, 'N'],
    ['downlight', 1.2, 5.7, 'S'], ['downlight', -2.4, 2.9, 'S'], ['downlight', 1.6, 7.7, 'S'], ['downlight', -3.5, 4.3, 'S'], ['downlight', -0.8, 4.4, 'S'],
  ],
  C: [
    ...cafe(1.15, 0.95, WHT, RED, YEL), ...cafe(3.45, 3.85, RED, YEL, WHT, RED), ...cafe(4.85, 2.4, RED, NAV, YEL, YEL),
    ...cafe(5.05, 3.85, WHT, NAV, YEL, WHT), ...cafe(6.4, 2.35, NAV, WHT, RED, WHT), ...cafe(6.45, 3.7, WHT, NAV, WHT, NAV),
    ['plantColumn', 0.12, 2.08, 'E'], ['slats', 0.09, 0.3, 'E'], ['plant', 0.35, 0.42, 'E', { h: 0.75, stand: true }],
    ['foldTable', 0.35, 4.3, 'E', { color: '#e8dfca' }], ['basket', 0.35, 3.75, 'E'],
    ['extinguisher', -0.75, 3.425, 'S'], ...[-3.55, -3.85, -4.15].map(x => ['leafDot', x, 2.9, 'S']),
    ['fan', 2.6, 3.0, 'S'], ['fan', 5.9, 3.1, 'S'], ['roundLight', 4.3, 3.1, 'S'], ['pendant', 1.1, 5.4, 'S'], ['spotRail', 2.2, 0.9, 'S'],
    ['wallLamp', 7.175, 3.1, 'W'], ['wallLamp', 4.3, 4.625, 'S', { y: 2.3 }], ['downlight', -1.3, 2.9, 'S'], ['downlight', -3.6, 2.9, 'S'],
    // game room
    ['pingpong', 5.2, 7.65, 'S'], ['foosball', 4.55, 5.55, 'W'], ['wardrobe', 2.72, 8.2, 'E', { w: 1.0 }], ['fan', 4.8, 6.9, 'S'], ['spotRail', 5.6, 6.4, 'S'], ['wallLamp', 4.9, 8.725, 'S', { y: 2.35 }], ['wallLamp', 4.0, 4.775, 'N'],
    // lounge
    ['sofa', -2.4, 8.25, 'S', { color: '#1b2c5e', w: 2.1 }], ['marbleTable', -2.35, 7.35, 'S'], ['officeChair', -4.1, 8.1, 'E'], ['treadmill', -3.95, 6.6, 'E'],
    ['tvStand', -2.9, 5.6, 'N'], ['tripod', -1.75, 5.55, 'N'], ['ringLight', -1.25, 4.75, 'N'], ['whiteboard', -0.95, 3.95, 'N'], ['wardrobe', -0.36, 4.35, 'W', { w: 1.5 }],
    ['cafeChair', -0.6, 7.7, 'W', { color: '#5e6f86' }], ['fan', -2.3, 7.1, 'S'], ['wallLamp', -2.9, 5.225, 'N'], ['downlight', -0.9, 4.4, 'S'], ['downlight', -0.9, 6.3, 'S'],
    // washroom, small rooms, green area
    ['squatWc', 1.15, 8.22, 'S'], ['basin', 0.35, 7.7, 'E'], ['basin', -2.6, 3.9, 'N'], ['wcSet', -4.1, 4.3, 'E'],
    ['cafeChair', -1.2, 1.1, 'N', { color: YEL }], ['cafeChair', -0.5, 0.7, 'W', { color: RED }], ['wallFan', -1.95, 1.0, 'E'],
    ['kitchen', -3.4, 0, 'N', { x1: -4.625, x2: -2.175, depth: 2.15, style: 'C' }], ['bucket', -2.45, 1.4, 'W', { color: '#5b2a86' }], ['downlight', -3.4, 1.2, 'S'],
    ['dice', -7.2, 2.9, 'E'], ['wallShelf', -8.125, 2.4, 'E', { y: 1.0, w: 0.8, plants: 0 }], ['wallShelf', -8.125, 2.4, 'E', { y: 1.5, w: 0.8, plants: 0 }], ['cushion', -5.7, 0.7, 'N'], ['downlight', -6.4, 1.8, 'S'],
    ['cctv', 7.175, 4.5, 'W', { y: 2.7 }], ['cctv', 7.175, 8.5, 'W', { y: 2.7 }], ['switches', 5.0, 1.575, 'N', { w: 0.18 }], ['switches', 2.475, 4.95, 'E'], ['switches', -0.075, 5.2, 'W'], ['socket', 0.075, 3.0, 'E'], ['socket', -2.0, 3.425, 'S'],
    ['downlight', 1.2, 7.4, 'S'], ['downlight', -3.5, 4.3, 'S'], ['downlight', -1.0, 1.3, 'S'],
  ],
  L: [['stairs', 8.78, -3.1, 'N'], ['downlight', 5.7, 0, 'S'], ['downlight', 8.7, 0, 'S'], ['downlight', 8.8, -3.0, 'S']],
};

// ---- Wall art: [texture, x, n, dir, y centre, width, height]. x, n = point on the wall face ----
export const ART = {
  A: [
    ['logo', 7.175, 3.1, 'W', 1.75, 1.9, 0.37], ['success', 4.8, 4.625, 'S', 1.85, 4.5, 1.6],
    ['calligraphy', 0.075, 1.0, 'E', 2.0, 0.62, 0.62], ['mindset', 0.075, 4.45, 'E', 1.75, 0.5, 0.62],
    ['canvas5', 5.0, 1.575, 'N', 1.85, 1.15, 0.72], ['birthday', 1.75, 0.15, 'N', 1.55, 1.1, 1.0],
    ['walker', 1.65, 6.525, 'S', 1.5, 0.85, 0.36], ['frog', -1.75, 2.375, 'N', 1.85, 0.34, 0.42],
    ['signBlack', 3.42, 0.15, 'N', 2.25, 0.24, 0.07],
    ['logo', 7.175, 6.75, 'W', 1.75, 1.75, 0.34],
    ...[[7.75, 1.75, 0], [7.5, 1.87, 1], [7.5, 1.5, 2], [7.22, 1.7, 3], [7.0, 1.84, 4], [6.98, 1.53, 5], [6.74, 1.66, 6]].map(([n, y, i]) => ['frame' + i, -0.075, n, 'W', y, 0.2, 0.26]),
    ['cert', -1.05, 3.575, 'N', 1.65, 0.4, 0.3], ['clockA', 6.75, 1.575, 'N', 2.0, 0.32, 0.32],
  ],
  B: [
    ['idea', 7.175, 3.1, 'W', 1.6, 1.35, 0.9],
    ['mountain0', 4.0, 4.625, 'S', 1.75, 0.42, 0.6], ['mountain1', 3.5, 4.625, 'S', 1.75, 0.42, 0.6], ['mountain2', 3.0, 4.625, 'S', 1.75, 0.42, 0.6],
    ['sunset', 0.075, 4.35, 'E', 1.75, 1.0, 1.35], ['words', 1.65, 6.525, 'S', 1.6, 0.95, 0.55],
    ['popart', 2.0, 0.15, 'N', 1.4, 1.1, 1.65], ['cert', 0.075, 0.72, 'E', 2.05, 0.36, 0.27], ['cert', 0.075, 0.32, 'E', 2.05, 0.34, 0.27], ['cert', 0.075, 0.72, 'E', 1.7, 0.36, 0.27], ['cert', 0.075, 0.32, 'E', 1.7, 0.34, 0.27],
    ['cert', 0.4, 0.15, 'N', 1.95, 0.24, 0.34], ['frame0', 0.72, 0.15, 'N', 2.0, 0.24, 0.34], ['frame3', 4.6, 1.575, 'N', 1.85, 0.26, 0.4],
    ['signBlack', 3.42, -0.0, 'N', 2.25, 0.24, 0.07],
    ['banner', -4.625, 7.05, 'E', 1.6, 2.9, 2.35], ['cert', -1.75, 2.375, 'N', 1.8, 0.3, 0.4],
    ['calligraphy2', -1.05, 0.15, 'N', 1.75, 0.62, 0.62], ['frame1', -0.075, 1.0, 'W', 1.9, 0.26, 0.38], ['frame5', -0.075, 1.35, 'W', 1.6, 0.26, 0.38], ['frame6', -0.075, 0.95, 'W', 1.4, 0.26, 0.38],
  ],
  C: [
    ['mural', 7.175, 3.1, 'W', 1.5, 3.05, 2.98], ['values', 4.6, 4.625, 'S', 1.65, 2.3, 1.55],
    ['logo', 0.075, 1.15, 'E', 1.75, 1.35, 0.26], ['bulb', 0.075, 4.4, 'E', 1.55, 1.5, 2.6],
    ...[0, 1, 2, 3].map(i => ['award' + i, 0.95 + i * 0.36, 0.15, 'N', 1.9, 0.21, 0.29]),
    ...[4, 5, 6, 7, 8].map((i, k) => ['award' + i, 0.77 + [0, 0.35, 0.72, 1.09, 1.32][k], 0.15, 'N', 1.57, 0.21, 0.29]),
    ['goat', 2.45, 0.15, 'N', 1.65, 0.5, 0.72], ['signBlack', 4.3, 1.575, 'N', 2.05, 0.24, 0.1],
    ['cert', -0.35, 3.425, 'S', 1.75, 0.34, 0.45], ['gameon', 7.175, 6.45, 'W', 1.75, 1.35, 1.85], ['controller', 4.2, 4.775, 'N', 1.65, 0.7, 0.6],
  ],
};

// ---- Camera spots: matching photo + where the model camera stands ----

export const VIEWS = [
  { name: '1A: main hall', flat: 'A', at: [0.2, 2.72, 1.41], to: [7, 2.8, 1.38], fov: 67 },
  { name: '1A: director room', flat: 'A', at: [2.65, 5.75, 1.45], to: [7, 6.75, 1.4], fov: 67 },
  { name: '1A: employees room', flat: 'A', at: [-4.25, 7.72, 1.5], to: [0, 6.35, 1.25], fov: 67 },
  { name: '1B: main hall', flat: 'B', at: [0.2, 2.75, 1.45], to: [7, 2.85, 1.4], fov: 67 },
  { name: '1B: banner room', flat: 'B', at: [-0.45, 5.75, 1.5], to: [-4.7, 6.55, 1.35], fov: 67 },
  { name: '1B: meeting room', flat: 'B', at: [2.5, 5.7, 1.5], to: [7, 6.75, 1.35], fov: 67 },
  { name: '1B: small office', flat: 'B', at: [-0.95, 2.45, 1.45], to: [-1.3, 0, 1.0], fov: 84 },
  { name: '2: cafe hall', flat: 'C', at: [1.7, 3.15, 1.45], to: [7, 3.2, 1.3], fov: 45 },
  { name: '2: game room', flat: 'C', at: [2.45, 6.0, 1.4], to: [7, 7.0, 1.1], fov: 50 },
  { name: '2: corridor', flat: 'C', at: [1.9, 2.8, 1.45], to: [-4.7, 2.75, 1.2], fov: 66 },
  { name: '2: washroom', flat: 'C', at: [0.6, 6.4, 1.5], to: [1.0, 8.8, 1.15], fov: 74 },
  { name: '2: awards wall', flat: 'C', at: [1.6, 2.35, 1.5], to: [1.6, 0, 1.5], fov: 45 },
  { name: '2: kitchen', flat: 'C', at: [-2.75, 2.45, 1.45], to: [-3.7, 0, 1.0], fov: 78 },
  { name: '2: lounge', flat: 'C', at: [-0.1, 5.85, 1.5], to: [-4.7, 7.0, 1.2], fov: 72 },
  { name: 'Entrance doors', flat: 'L', at: [7.2, 0, 1.55], to: [4.2, 0, 1.4], fov: 67 },
];
export const START = { flat: 'L', at: [6.3, 0.8, 1.6], to: [4.2, 0.85, 1.5] };
