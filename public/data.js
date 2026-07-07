export const MODES = { tdm: { id: 'tdm', name: 'Team Deathmatch' } };
export const TDM_MS = 8 * 60_000;
export const TDM_SCORE_LIMIT = 50;
export const RESPAWN_MS = 1_000;
export const BANDAGE_HEAL = 35;
export const BANDAGE_RESPAWN_MS = 20_000;
export const TEAM_CAP = 10;
export const BOT_TEAM_SIZE = 5;
export const PLAYER_RADIUS = 0.45;
export const PLAYER_EYE = 1.6;
export const CROUCH_EYE = 1.05;
export const SPEED = 6.6;
export const SPRINT_SPEED = 9.4;
export const CROUCH_SPEED = 3.6;
export const STAMINA_DRAIN = 0.42;
export const STAMINA_REGEN = 0.25;
export const JUMP_SPEED = 7.2;
export const GRAVITY = 18;

export const WEAPONS = {
  rifle: {
    name: 'Market Rifle',
    damage: 31,
    head: 3.1,
    range: 58,
    fireMs: 145,
    mag: 25,
    reloadMs: 1300,
    pellets: 1,
    spread: 0.012,
    bloom: 0.022,
    color: 0xfacc15
  }
};

export const BANDAGES = [
  { id: 'red-risk-1', x: 25, z: -13, radius: 1.8 },
  { id: 'red-risk-2', x: 25, z: 13, radius: 1.8 },
  { id: 'blue-risk-1', x: -25, z: -13, radius: 1.8 },
  { id: 'blue-risk-2', x: -25, z: 13, radius: 1.8 }
];

export const MAP = {
  name: 'Mumbai Market TDM',
  arena: 42,
  floor: { w: 94, d: 86, color: 0x2c3030 },
  spawns: {
    red: [
      { x: -36, z: -10 },
      { x: -36, z: 10 },
      { x: -32, z: 0 },
      { x: -34, z: -18 },
      { x: -34, z: 18 }
    ],
    blue: [
      { x: 35, z: -10 },
      { x: 35, z: 10 },
      { x: 31, z: 0 },
      { x: 33, z: -17 },
      { x: 33, z: 17 }
    ]
  },
  sites: [
    { id: 'MID', x: 0, z: 0, radius: 5.8, color: 0xfbbf24 },
    { id: 'N', x: 10, z: -22, radius: 4.6, color: 0xfb7185 },
    { id: 'S', x: 10, z: 22, radius: 4.6, color: 0x38bdf8 }
  ],
  cover: [
    { id: 'red-market-wall', kind: 'shop', x: -39, z: 0, w: 3.8, h: 6.4, d: 30, color: 0xb45309, label: 'BANDRA BAZAAR', face: 1 },
    { id: 'blue-market-wall', kind: 'shop', x: 39, z: 0, w: 3.8, h: 6.4, d: 30, color: 0x075985, label: 'COLABA STORES', face: -1 },
    { id: 'mid-chai-house', kind: 'shop', x: -8, z: -2, w: 10, h: 5.8, d: 7.5, color: 0xd97706, label: 'CHAI HOUSE', face: 1 },
    { id: 'mid-spice-shop', kind: 'shop', x: -9, z: 9, w: 9, h: 5.2, d: 5.5, color: 0xbe123c, label: 'SPICE MART', face: -1 },
    { id: 'coffee-cart', kind: 'asset', asset: 'coffeeCart', x: 8, z: 0, w: 5.8, h: 3.1, d: 3.8, rot: -0.2, color: 0x78350f },
    { id: 'north-rickshaw-cover', kind: 'rickshaw', x: 9, z: -22, w: 5.8, h: 2.4, d: 2.8, rot: 1.18, color: 0xfacc15 },
    { id: 'south-rickshaw-cover', kind: 'rickshaw', x: 9, z: 22, w: 5.8, h: 2.4, d: 2.8, rot: -1.18, color: 0x16a34a },
    { id: 'north-food-stall', kind: 'stall', x: 23, z: -29, w: 10, h: 3.4, d: 4.6, color: 0xdc2626, label: 'PAV BHAJI', face: 1 },
    { id: 'south-food-stall', kind: 'stall', x: 23, z: 29, w: 10, h: 3.4, d: 4.6, color: 0x2563eb, label: 'VADA PAV', face: -1 },
    { id: 'metro-entry', kind: 'metro', x: -24, z: -24, w: 11, h: 4, d: 5.5, color: 0x334155, label: 'METRO' },
    { id: 'temple-arch', kind: 'arch', x: -24, z: 24, w: 11, h: 5, d: 5.5, color: 0xf97316 },
    { id: 'a-crate-1', kind: 'asset', asset: 'woodenCrate', x: 24, z: -13, w: 3.1, h: 2.3, d: 3.1, rot: 0.25, color: 0x92400e },
    { id: 'a-crate-2', kind: 'asset', asset: 'plasticCrate', x: 16, z: -13, w: 3, h: 2.1, d: 3, rot: -0.4, color: 0x2563eb },
    { id: 'b-crate-1', kind: 'asset', asset: 'woodenCrate', x: 24, z: 13, w: 3.1, h: 2.3, d: 3.1, rot: -0.2, color: 0x92400e },
    { id: 'b-crate-2', kind: 'asset', asset: 'plasticCrate', x: 16, z: 13, w: 3, h: 2.1, d: 3, rot: 0.45, color: 0x16a34a },
    { id: 'north-barrier-1', kind: 'asset', asset: 'barrier', x: 2, z: -11, w: 5, h: 1.35, d: 1.2, rot: 1.57, color: 0x9ca3af },
    { id: 'north-barrier-2', kind: 'asset', asset: 'barrier', x: -18, z: -10, w: 6, h: 1.35, d: 1.2, rot: 0.08, color: 0x9ca3af },
    { id: 'south-barrier-1', kind: 'asset', asset: 'barrier', x: 2, z: 11, w: 5, h: 1.35, d: 1.2, rot: 1.57, color: 0x9ca3af },
    { id: 'south-barrier-2', kind: 'asset', asset: 'barrier', x: -18, z: 10, w: 6, h: 1.35, d: 1.2, rot: -0.08, color: 0x9ca3af },
    { id: 'blue-n-box', kind: 'asset', asset: 'cardboardBox', x: 31, z: -19, w: 4, h: 2.8, d: 6.5, rot: 0.05, color: 0xa16207 },
    { id: 'blue-s-box', kind: 'asset', asset: 'cardboardBox', x: 31, z: 19, w: 4, h: 2.8, d: 6.5, rot: -0.05, color: 0xa16207 }
  ],
  decor: [
    { kind: 'shop', x: -31, z: -34, color: 0xfda4af, label: 'IRANI CAFE', face: 1 },
    { kind: 'shop', x: -16, z: -35, color: 0xfef08a, label: 'FRUITS', face: 1 },
    { kind: 'shop', x: 2, z: -35, color: 0xfde68a, label: 'TAILOR', face: 1 },
    { kind: 'shop', x: 29, z: -35, color: 0xbae6fd, label: 'MOBILE REPAIR', face: 1 },
    { kind: 'shop', x: -31, z: 34, color: 0xc4b5fd, label: 'SAREE HOUSE', face: -1 },
    { kind: 'shop', x: -16, z: 35, color: 0xfcd34d, label: 'FLOWERS', face: -1 },
    { kind: 'shop', x: 2, z: 35, color: 0xfde68a, label: 'BOOKS', face: -1 },
    { kind: 'shop', x: 29, z: 35, color: 0x86efac, label: 'JUICE', face: -1 },
    { kind: 'stall', x: -2, z: -18, color: 0xfb923c, label: 'SNACKS', face: 1 },
    { kind: 'stall', x: -2, z: 18, color: 0x38bdf8, label: 'CHAAT', face: -1 },
    { kind: 'lamp', x: -15, z: -27 },
    { kind: 'lamp', x: 3, z: -27 },
    { kind: 'lamp', x: 24, z: -24 },
    { kind: 'lamp', x: -15, z: 27 },
    { kind: 'lamp', x: 3, z: 27 },
    { kind: 'lamp', x: 24, z: 24 },
    { kind: 'asset', asset: 'trashCan', x: -30, z: -18, w: 1.2, h: 1.5, d: 1.2 },
    { kind: 'asset', asset: 'trashCan', x: 32, z: 13, w: 1.2, h: 1.5, d: 1.2 },
    { kind: 'asset', asset: 'basket', x: -6, z: -14, w: 1.2, h: 0.8, d: 1.2 },
    { kind: 'asset', asset: 'basket', x: -5, z: 14, w: 1.2, h: 0.8, d: 1.2 },
    { kind: 'asset', asset: 'pot', x: -28, z: 19, w: 1, h: 1.1, d: 1 },
    { kind: 'asset', asset: 'diya', x: -23, z: 21, w: 1.2, h: 0.7, d: 1.2 },
    { kind: 'scooter', x: -10, z: -18, color: 0xef4444, rot: -0.5 },
    { kind: 'scooter', x: 12, z: 15, color: 0x22c55e, rot: 0.4 },
    { kind: 'rickshaw', x: -35, z: -20, color: 0xef4444, rot: 0.65 },
    { kind: 'rickshaw', x: -32, z: 21, color: 0xf59e0b, rot: -0.7 },
    { kind: 'sign', x: -14, z: 0, color: 0xf97316, label: 'MUMBAI MARKET' },
    { kind: 'sign', x: 15, z: 0, color: 0x06b6d4, label: 'LOCAL TRAINS' }
  ]
};
