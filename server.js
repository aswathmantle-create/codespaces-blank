import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  ARENA,
  BOT_TEAM_SIZE,
  MAP,
  createMatch,
  createPlayer,
  finishReload,
  lineBlocked,
  list,
  movePlayer,
  shoot,
  startMatch,
  startReload,
  teamCounts,
  tickMatch,
  timeLeft
} from './game.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const threeDir = path.join(__dirname, 'node_modules/three/build');
const threeAddonsDir = path.join(__dirname, 'node_modules/three/examples/jsm');
const players = new Map();
let match = createMatch();
let nextId = 1;

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/favicon.ico') return res.writeHead(204).end();
  const file = vendorPath(url.pathname) || safeStaticPath(url.pathname);
  if (!file) return notFound(res);
  try {
    await stat(file);
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  } catch {
    notFound(res);
  }
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  let player = null;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.t === 'selectMode') return;

    if (msg.t === 'joinMatch' && !player) {
      player = createPlayer(String(nextId++), cleanName(msg.name), players);
      if (!player) return send(ws, { t: 'event', kind: 'full' });
      players.set(player.id, player);
      send(ws, { t: 'welcome', id: player.id });
      broadcast({ t: 'event', kind: 'join', name: player.name, team: player.team });
      maybeStartHumans();
      return;
    }
    if (!player) return;

    if (msg.t === 'startBots') {
      for (const event of addBots()) broadcast({ t: 'event', ...event });
      if (match.phase !== 'live') broadcast({ t: 'event', ...startMatch(match, players, Date.now()) });
      return;
    }

    if (msg.t === 'input') {
      player.input = {
        w: !!msg.k?.w,
        a: !!msg.k?.a,
        s: !!msg.k?.s,
        d: !!msg.k?.d,
        sprint: !!msg.k?.sprint,
        crouch: !!msg.k?.crouch,
        jump: !!msg.k?.jump
      };
      player.yaw = finite(msg.yaw, player.yaw);
      player.pitch = Math.max(-1.2, Math.min(1.2, finite(msg.pitch, player.pitch)));
      return;
    }

    if (msg.t === 'shoot') {
      player.yaw = finite(msg.yaw, player.yaw);
      player.pitch = Math.max(-1.2, Math.min(1.2, finite(msg.pitch, player.pitch)));
      for (const event of shoot(players, player, match, Date.now())) broadcast({ t: 'event', ...event });
      return;
    }

    if (msg.t === 'reload') {
      const event = startReload(player, Date.now());
      if (event) broadcast({ t: 'event', ...event });
    }
  });

  ws.on('close', () => {
    if (!player) return;
    players.delete(player.id);
    broadcast({ t: 'event', kind: 'leave', name: player.name });
    if (!list(players).some((p) => !p.isBot)) {
      players.clear();
      match = createMatch(Date.now());
    }
  });
});

let lastTick = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.05, (now - lastTick) / 1000);
  lastTick = now;
  for (const player of players.values()) {
    finishReload(player, now);
    if (player.isBot) thinkBot(player, now);
    movePlayer(player, dt);
  }
  for (const event of tickMatch(match, players, now, dt)) broadcast({ t: 'event', ...event });
  broadcast(state(now));
}, 1000 / 30);

function maybeStartHumans() {
  const humans = list(players).filter((p) => !p.isBot);
  const counts = teamCounts(humans);
  if (match.phase === 'lobby' && counts.red && counts.blue) broadcast({ t: 'event', ...startMatch(match, players, Date.now()) });
}

function addBots() {
  const events = [];
  while (Math.max(teamCounts(players).red, teamCounts(players).blue) < BOT_TEAM_SIZE) {
    const bot = createPlayer(String(nextId++), `AI ${nextId - 1}`, players, true);
    if (!bot) break;
    players.set(bot.id, bot);
    events.push({ kind: 'join', name: bot.name, team: bot.team });
  }
  while (Math.min(teamCounts(players).red, teamCounts(players).blue) < BOT_TEAM_SIZE) {
    const bot = createPlayer(String(nextId++), `AI ${nextId - 1}`, players, true);
    if (!bot) break;
    players.set(bot.id, bot);
    events.push({ kind: 'join', name: bot.name, team: bot.team });
  }
  return events;
}

function thinkBot(bot, now) {
  if (match.phase !== 'live' || !bot.alive) return;
  const enemies = list(players).filter((p) => p.team !== bot.team && p.alive);
  if (!enemies.length) return;
  const target = enemies.sort((a, b) => dist(bot, a) - dist(bot, b))[0];
  const dx = target.x - bot.x;
  const dz = target.z - bot.z;
  bot.yaw = Math.atan2(-dx, -dz);
  bot.pitch = Math.max(-0.25, Math.min(0.25, (target.y - bot.y) / Math.max(1, Math.hypot(dx, dz))));
  const blocked = lineBlocked(bot, target);
  bot.input = {
    w: blocked || dist(bot, target) > 16,
    a: Math.sin(now / 500 + Number(bot.id)) > 0.65,
    d: Math.sin(now / 500 + Number(bot.id)) < -0.65,
    sprint: dist(bot, target) > 24,
    crouch: false,
    jump: false
  };
  if (!blocked && dist(bot, target) < 46 && now - bot.lastShot > 230) {
    for (const event of shoot(players, bot, match, now)) broadcast({ t: 'event', ...event });
  }
}

function state(now) {
  return {
    t: 'state',
    mode: match.mode,
    phase: match.phase,
    winner: match.winner,
    scores: match.scores,
    time: timeLeft(match, now),
    arena: ARENA,
    map: MAP.name,
    counts: teamCounts(players),
    bandages: match.bandages.map((bandage) => ({ ...bandage, available: now >= bandage.respawnAt })),
    players: [...players.values()].map(({
      id,
      name,
      team,
      isBot,
      x,
      y,
      z,
      yaw,
      hp,
      alive,
      kills,
      deaths,
      weapon,
      ammo,
      reloading,
      stamina,
      crouching,
      jumpY,
      respawnAt
    }) => ({
      id,
      name,
      team,
      isBot,
      x,
      y,
      z,
      yaw,
      hp,
      alive,
      kills,
      deaths,
      weapon,
      ammo,
      reloading: Math.max(0, reloading - now),
      stamina,
      crouching,
      jumpY,
      respawn: Math.max(0, respawnAt - now)
    }))
  };
}

function safeStaticPath(pathname) {
  const file = path.normalize(path.join(publicDir, pathname === '/' ? 'index.html' : decodeURIComponent(pathname)));
  return file.startsWith(publicDir) ? file : null;
}

function vendorPath(pathname) {
  if (!pathname.startsWith('/vendor/')) return null;
  if (pathname.startsWith('/vendor/addons/')) return safePath(threeAddonsDir, pathname.slice('/vendor/addons/'.length));
  return safePath(threeDir, pathname.slice('/vendor/'.length));
}

function safePath(root, pathname) {
  const file = path.normalize(path.join(root, decodeURIComponent(pathname)));
  return file.startsWith(root) ? file : null;
}

function cleanName(name) {
  return String(name || 'Player').replace(/[^\w -]/g, '').trim().slice(0, 16) || 'Player';
}

function finite(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(msg) {
  for (const client of wss.clients) send(client, msg);
}

function notFound(res) {
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
}

server.listen(3000, '0.0.0.0', () => {
  console.log('Mumbai TDM running on http://localhost:3000');
});
