import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import {
  BANDAGE_HEAL,
  BANDAGE_RESPAWN_MS,
  BANDAGES,
  BOT_TEAM_SIZE,
  CROUCH_EYE,
  CROUCH_SPEED,
  GRAVITY,
  JUMP_SPEED,
  MAP,
  MODES,
  PLAYER_EYE,
  PLAYER_RADIUS,
  RESPAWN_MS,
  SPEED,
  SPRINT_SPEED,
  STAMINA_DRAIN,
  STAMINA_REGEN,
  TDM_MS,
  TDM_SCORE_LIMIT,
  TEAM_CAP,
  WEAPONS
} from './public/data.js';

export {
  BANDAGES,
  BOT_TEAM_SIZE,
  MAP,
  MODES,
  RESPAWN_MS,
  TDM_MS,
  TDM_SCORE_LIMIT,
  TEAM_CAP,
  WEAPONS
};
export const ARENA = MAP.arena;

export function list(players) {
  return Array.isArray(players) ? players : [...players.values()];
}

export function pickTeam(players) {
  const counts = teamCounts(players);
  if (counts.red >= TEAM_CAP && counts.blue >= TEAM_CAP) return null;
  return counts.red <= counts.blue && counts.red < TEAM_CAP ? 'red' : 'blue';
}

export function teamCounts(players) {
  return list(players).reduce((acc, player) => {
    acc[player.team] += 1;
    return acc;
  }, { red: 0, blue: 0 });
}

export function spawnFor(team, n = 0) {
  const spawn = MAP.spawns[team][n % MAP.spawns[team].length];
  return { x: spawn.x, y: PLAYER_EYE, z: spawn.z };
}

export function createMatch(now = Date.now()) {
  return {
    mode: MODES.tdm.id,
    phase: 'lobby',
    phaseEnds: now,
    scores: { red: 0, blue: 0 },
    winner: null,
    bandages: BANDAGES.map((item) => ({ ...item, respawnAt: 0 }))
  };
}

export function createPlayer(id, name, players, isBot = false) {
  const team = pickTeam(players);
  if (!team) return null;
  const player = {
    id,
    name,
    team,
    isBot,
    ...spawnFor(team, list(players).filter((p) => p.team === team).length),
    yaw: team === 'red' ? -Math.PI / 2 : Math.PI / 2,
    pitch: 0,
    hp: 100,
    alive: false,
    kills: 0,
    deaths: 0,
    weapon: 'rifle',
    ammo: WEAPONS.rifle.mag,
    lastShot: -Infinity,
    reloading: 0,
    shots: 0,
    bloom: 0,
    stamina: 1,
    crouching: false,
    jumpY: 0,
    verticalVelocity: 0,
    jumpHeld: false,
    respawnAt: 0,
    input: {}
  };
  return player;
}

export function startMatch(match, players, now = Date.now()) {
  match.phase = 'live';
  match.phaseEnds = now + TDM_MS;
  match.scores = { red: 0, blue: 0 };
  match.winner = null;
  match.bandages = BANDAGES.map((item) => ({ ...item, respawnAt: 0 }));
  for (const team of ['red', 'blue']) {
    list(players).filter((p) => p.team === team).forEach((player, i) => respawn(player, i));
  }
  return { kind: 'phase', phase: 'live' };
}

export function respawn(player, n = 0) {
  Object.assign(player, spawnFor(player.team, n));
  player.y += player.jumpY;
  player.hp = 100;
  player.alive = true;
  player.ammo = WEAPONS[player.weapon].mag;
  player.reloading = 0;
  player.bloom = 0;
  player.stamina = Math.max(0.4, player.stamina || 1);
  player.crouching = false;
  player.jumpY = 0;
  player.verticalVelocity = 0;
  player.respawnAt = 0;
  player.input = {};
}

export function tickMatch(match, players, now = Date.now(), dt = 0) {
  const events = [];
  for (const player of list(players)) {
    player.bloom = Math.max(0, player.bloom - dt * 0.08);
    if (!player.alive && player.respawnAt && now >= player.respawnAt && match.phase === 'live') {
      const index = list(players).filter((p) => p.team === player.team && p.id < player.id).length;
      respawn(player, index);
      events.push({ kind: 'respawn', playerId: player.id, name: player.name });
    }
  }
  if (match.phase !== 'live') return events;
  for (const event of pickupBandages(match, players, now)) events.push(event);
  if (now >= match.phaseEnds || match.scores.red >= TDM_SCORE_LIMIT || match.scores.blue >= TDM_SCORE_LIMIT) {
    match.phase = 'ended';
    match.winner = match.scores.red === match.scores.blue ? 'draw' : (match.scores.red > match.scores.blue ? 'red' : 'blue');
    events.push({ kind: 'matchEnd', winner: match.winner, scores: match.scores });
  }
  return events;
}

export function movePlayer(player, dt) {
  if (!player.alive) return;
  const { w, a, s, d, sprint, crouch, jump } = player.input;
  let side = (d ? 1 : 0) - (a ? 1 : 0);
  let fwd = (w ? 1 : 0) - (s ? 1 : 0);
  const moving = !!(side || fwd);
  const len = Math.hypot(side, fwd) || 1;
  side /= len;
  fwd /= len;

  player.crouching = !!crouch;
  if (jump && !player.jumpHeld && player.jumpY <= 0 && !player.crouching) player.verticalVelocity = JUMP_SPEED;
  player.jumpHeld = !!jump;
  if (player.jumpY > 0 || player.verticalVelocity > 0) {
    player.verticalVelocity -= GRAVITY * dt;
    player.jumpY = Math.max(0, player.jumpY + player.verticalVelocity * dt);
    if (player.jumpY === 0) player.verticalVelocity = 0;
  }

  const canSprint = sprint && moving && !player.crouching && player.stamina > 0;
  const speed = player.crouching ? CROUCH_SPEED : (canSprint ? SPRINT_SPEED : SPEED);
  player.stamina = Math.max(0, Math.min(1, player.stamina + (canSprint ? -STAMINA_DRAIN : STAMINA_REGEN) * dt));

  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  const nx = player.x + (-sin * fwd + cos * side) * speed * dt;
  const nz = player.z + (-cos * fwd - sin * side) * speed * dt;
  if (!hitsBlock(nx, player.z)) player.x = nx;
  if (!hitsBlock(player.x, nz)) player.z = nz;
  player.y = (player.crouching ? CROUCH_EYE : PLAYER_EYE) + player.jumpY;
}

export function hitsBlock(x, z, radius = PLAYER_RADIUS) {
  if (Math.abs(x) + radius > MAP.arena || Math.abs(z) + radius > MAP.arena) return true;
  return MAP.cover.some((block) => block.solid !== false
    && Math.abs(x - block.x) < block.w / 2 + radius
    && Math.abs(z - block.z) < block.d / 2 + radius);
}

export function lineBlocked(from, to) {
  return MAP.cover.some((block) => block.h > 0.8 && segmentHitsBox(from, to, block));
}

export function findHit(players, shooter, yaw = shooter.yaw, pitch = shooter.pitch, range = WEAPONS[shooter.weapon].range) {
  const dir = {
    x: -Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch)
  };
  let best = null;
  for (const target of list(players)) {
    if (target.id === shooter.id || target.team === shooter.team || !target.alive) continue;
    for (const zone of [
      { name: 'head', y: target.y, radius: 0.34 },
      { name: 'body', y: target.y - (target.crouching ? 0.42 : 0.62), radius: 0.85 }
    ]) {
      const to = { x: target.x - shooter.x, y: zone.y - shooter.y, z: target.z - shooter.z };
      const along = to.x * dir.x + to.y * dir.y + to.z * dir.z;
      if (along < 0 || along > range) continue;
      const miss = Math.hypot(to.x - dir.x * along, to.y - dir.y * along, to.z - dir.z * along);
      if (miss < zone.radius && !lineBlocked(shooter, target) && (!best || along < best.along || zone.name === 'head')) {
        best = { target, zone: zone.name, along };
      }
    }
  }
  return best;
}

export function shoot(players, shooter, match, now = Date.now()) {
  const spec = WEAPONS[shooter.weapon];
  if (match.phase !== 'live' || !shooter.alive || now < shooter.reloading || now - shooter.lastShot < spec.fireMs) return [];
  if (shooter.ammo <= 0) return [{ kind: 'empty', shooterId: shooter.id, weapon: shooter.weapon }];
  const shotIndex = shooter.shots;
  shooter.lastShot = now;
  shooter.ammo -= 1;
  shooter.shots += 1;
  shooter.bloom = Math.min(0.09, shooter.bloom + spec.bloom);
  const events = [{ kind: 'shot', shooterId: shooter.id, weapon: shooter.weapon }];
  for (const offset of pelletOffsets(spec, shooter, shotIndex)) {
    const hit = findHit(players, shooter, shooter.yaw + offset.yaw, shooter.pitch + offset.pitch, spec.range);
    if (!hit) continue;
    const event = applyDamage(shooter, hit.target, spec, hit.zone, now);
    events.push(event);
    if (event.kind === 'kill') {
      match.scores[shooter.team] += 1;
      event.scores = { ...match.scores };
      break;
    }
  }
  return events.filter(Boolean);
}

export function applyDamage(shooter, target, spec, zone = 'body', now = Date.now()) {
  const damage = Math.round(spec.damage * (zone === 'head' ? spec.head : 1));
  target.hp = Math.max(0, target.hp - damage);
  if (target.hp > 0) return { kind: 'hit', shooterId: shooter.id, targetId: target.id, targetHp: target.hp, zone, weapon: shooter.weapon };
  target.alive = false;
  target.deaths += 1;
  target.respawnAt = now + RESPAWN_MS;
  shooter.kills += 1;
  return {
    kind: 'kill',
    shooterId: shooter.id,
    targetId: target.id,
    shooterName: shooter.name,
    targetName: target.name,
    zone,
    weapon: shooter.weapon
  };
}

export function startReload(player, now = Date.now()) {
  const spec = WEAPONS[player.weapon];
  if (!player.alive || player.ammo >= spec.mag || now < player.reloading) return null;
  player.reloading = now + spec.reloadMs;
  return { kind: 'reload', playerId: player.id, name: player.name, weapon: player.weapon };
}

export function finishReload(player, now = Date.now()) {
  if (!player.reloading || now < player.reloading) return false;
  player.ammo = WEAPONS[player.weapon].mag;
  player.reloading = 0;
  return true;
}

export function timeLeft(match, now = Date.now()) {
  return Math.max(0, Math.ceil((match.phaseEnds - now) / 1000));
}

function pickupBandages(match, players, now) {
  const events = [];
  for (const bandage of match.bandages) {
    if (now < bandage.respawnAt) continue;
    const player = list(players).find((p) => p.alive && p.hp < 100 && Math.hypot(p.x - bandage.x, p.z - bandage.z) <= bandage.radius);
    if (!player) continue;
    player.hp = Math.min(100, player.hp + BANDAGE_HEAL);
    bandage.respawnAt = now + BANDAGE_RESPAWN_MS;
    events.push({ kind: 'bandage', playerId: player.id, name: player.name, hp: player.hp, bandageId: bandage.id });
  }
  return events;
}

function pelletOffsets(spec, shooter, shotIndex) {
  const spread = spec.spread + shooter.bloom + (isMoving(shooter) ? 0.018 : 0);
  if (spec.pellets === 1) return [{ yaw: shotIndex ? Math.sin(shotIndex * 1.7) * spread : 0, pitch: shotIndex ? spread * 0.45 : 0 }];
  const offsets = [{ yaw: 0, pitch: 0 }];
  for (let i = 1; i < spec.pellets; i += 1) {
    const a = (Math.PI * 2 * i) / (spec.pellets - 1);
    offsets.push({ yaw: Math.cos(a) * spread, pitch: Math.sin(a) * spread * 0.65 });
  }
  return offsets;
}

function isMoving(player) {
  return !!(player.input.w || player.input.a || player.input.s || player.input.d);
}

function segmentHitsBox(from, to, block) {
  let t0 = 0;
  let t1 = 1;
  for (const axis of ['x', 'z']) {
    const half = axis === 'x' ? block.w / 2 : block.d / 2;
    const min = block[axis] - half;
    const max = block[axis] + half;
    const delta = to[axis] - from[axis];
    if (Math.abs(delta) < 0.0001) {
      if (from[axis] < min || from[axis] > max) return false;
      continue;
    }
    const a = (min - from[axis]) / delta;
    const b = (max - from[axis]) / delta;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    if (t0 > t1) return false;
  }
  return t1 > 0 && t0 < 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const players = new Map();
  const a = createPlayer('1', 'Asha', players);
  players.set(a.id, a);
  const b = createPlayer('2', 'Dev', players);
  players.set(b.id, b);
  assert.equal(a.team, 'red');
  assert.equal(b.team, 'blue');
  for (let i = 3; i <= 21; i += 1) {
    const p = createPlayer(String(i), `P${i}`, players);
    if (p) players.set(p.id, p);
  }
  assert.deepEqual(teamCounts(players), { red: 10, blue: 10 });
  assert.equal(createPlayer('22', 'Full', players), null);

  const match = createMatch(0);
  startMatch(match, players, 0);
  assert.equal(match.phase, 'live');
  a.x = -5;
  a.z = -15;
  a.y = PLAYER_EYE;
  a.yaw = 0;
  b.x = -5;
  b.z = -21;
  b.y = PLAYER_EYE;
  b.hp = 40;
  const events = shoot(players, a, match, 1);
  assert.equal(events.some((event) => event.kind === 'kill'), true);
  assert.equal(match.scores.red, 1);
  assert.equal(b.alive, false);
  tickMatch(match, players, RESPAWN_MS + 2, 0);
  assert.equal(b.alive, true);

  a.input = { w: true, sprint: true };
  movePlayer(a, 1);
  assert.equal(a.stamina < 1, true);
  a.input = { crouch: true };
  movePlayer(a, 0.1);
  assert.equal(a.crouching, true);
  assert.equal(a.y, CROUCH_EYE);
  a.input = { jump: true };
  a.crouching = false;
  movePlayer(a, 0.1);
  assert.equal(a.jumpY > 0, true);

  const bandage = match.bandages[0];
  a.hp = 50;
  a.x = bandage.x;
  a.z = bandage.z;
  tickMatch(match, players, 2, 0);
  assert.equal(a.hp, 85);
  assert.equal(bandage.respawnAt, 2 + BANDAGE_RESPAWN_MS);
  console.log('game self-check ok');
}
