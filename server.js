// Simple Geo-Tag server
// Run: npm init -y && npm i express ws && node server.js
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');

const app = express();
app.use(express.static('./public')); // serves index.html, worker.js, etc

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

/** In-memory state */
const players = new Map(); // id -> { id, name, lat, lng, score, ts }

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const A =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(A), Math.sqrt(1 - A));
  return R * c; // meters
}

function broadcast(obj) {
  const msg = JSON.stringify(obj);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(msg);
  }
}

wss.on('connection', (ws) => {
  const id = uid();
  ws.id = id;

  // Send your id + current roster
  ws.send(JSON.stringify({ type: 'welcome', id, players: [...players.values()] }));

  ws.on('message', (raw) => {
    let data;
    try { data = JSON.parse(raw); } catch { return; }

    if (data.type === 'join') {
      const me = {
        id,
        name: String(data.name || 'Player').slice(0, 20),
        lat: 0,
        lng: 0,
        score: 0,
        ts: Date.now(),
      };
      players.set(id, me);
      broadcast({ type: 'joined', player: me });
    }

    if (data.type === 'pos' && players.has(id)) {
      const me = players.get(id);
      me.lat = Number(data.lat);
      me.lng = Number(data.lng);
      me.ts = Date.now();
      broadcast({ type: 'pos', id, lat: me.lat, lng: me.lng, ts: me.ts });
    }

    // Client requests a tag on targetId; server validates distance
    if (data.type === 'tag' && players.has(id) && players.has(data.targetId)) {
      const tagger = players.get(id);
      const target = players.get(data.targetId);
      const dist = haversine(
        { lat: tagger.lat, lng: tagger.lng },
        { lat: target.lat, lng: target.lng }
      );

      if (dist <= 20) { // within 20 meters
        tagger.score += 1;
        broadcast({ type: 'tagged', taggerId: id, targetId: target.id, score: tagger.score, dist });
      } else {
        // optional feedback (not cheating; just far)
        ws.send(JSON.stringify({ type: 'tag-failed', targetId: target.id, dist }));
      }
    }
  });

  ws.on('close', () => {
    const p = players.get(id);
    players.delete(id);
    if (p) broadcast({ type: 'left', id });
  });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  console.log(`Geo-Tag server at http://localhost:${PORT}`);
  console.log(`Open on phone via: http://<YOUR-LAN-IP>:${PORT}`);
});