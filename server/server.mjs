/* High-concurrency zero-dependency RFC6455 WebSocket PK Relay Server (Node.js 20+)
   Designed for 1,000 - 10,000+ concurrent blind-typing PK players in < 50 MB RAM.
   Listens on 127.0.0.1:19876 by default (proxied via Nginx WSS). */

import http from 'node:http';
import crypto from 'node:crypto';

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 19876);
const MAX_FRAME_BYTES = 8192;
const MAX_CONNECTIONS = Number(process.env.MAX_CONNECTIONS || 8000);
const MAX_PEERS_PER_ROOM = 8;
const MAX_SOCKET_QUEUE_BYTES = 65536;
const PING_INTERVAL_MS = 25000;
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const startedAt = Date.now();
const rooms = new Map();       // roomCode -> Set<Client>
const allClients = new Set();  // Set<Client>
let nextClientUid = 1;
let peakConnections = 0;
let messagesRelayed = 0;

function encodeFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

function sendText(client, str) {
  if (client.closed || client.socket.destroyed || client.socket.writableLength > MAX_SOCKET_QUEUE_BYTES) return false;
  try {
    const buf = Buffer.from(str, 'utf8');
    client.socket.write(encodeFrame(0x1, buf));
    return true;
  } catch {
    return false;
  }
}

function sendFrameRaw(client, frameBuf) {
  if (client.closed || client.socket.destroyed || client.socket.writableLength > MAX_SOCKET_QUEUE_BYTES) return false;
  try {
    client.socket.write(frameBuf);
    return true;
  } catch {
    return false;
  }
}

function leaveRoom(client) {
  if (!client.room) return;
  const set = rooms.get(client.room);
  if (set) {
    set.delete(client);
    if (set.size === 0) {
      rooms.delete(client.room);
    }
  }
  client.room = null;
}

function joinRoom(client, roomCode) {
  const clean = String(roomCode || '').trim().slice(0, 24);
  if (!clean || !/^[a-zA-Z0-9_-]+$/.test(clean)) return;
  if (client.room === clean) return;
  leaveRoom(client);
  let set = rooms.get(clean);
  if (!set) {
    set = new Set();
    rooms.set(clean, set);
  }
  if (set.size >= MAX_PEERS_PER_ROOM) {
    sendText(client, JSON.stringify({ op: 'error', code: 'room_full', room: clean }));
    return;
  }
  set.add(client);
  client.room = clean;
  sendText(client, JSON.stringify({ op: 'joined', room: clean, peers: set.size - 1 }));
}

function broadcastRoom(sender, rawJsonStr) {
  if (!sender.room) return;
  const set = rooms.get(sender.room);
  if (!set || set.size <= 1) return;
  /* Pre-encode WebSocket frame ONCE and write to all peers in room */
  const frame = encodeFrame(0x1, Buffer.from(rawJsonStr, 'utf8'));
  for (const peer of set) {
    if (peer !== sender) {
      if (sendFrameRaw(peer, frame)) {
        messagesRelayed += 1;
      }
    }
  }
}

function cleanupClient(client) {
  if (client.closed) return;
  client.closed = true;
  leaveRoom(client);
  allClients.delete(client);
  try { client.socket.destroy(); } catch {}
}

function handleTextMessage(client, text) {
  let msg;
  try {
    msg = JSON.parse(text);
  } catch {
    return;
  }
  if (!msg || typeof msg !== 'object') return;

  if (msg.op === 'join') {
    joinRoom(client, msg.room);
    return;
  }
  if (msg.op === 'leave') {
    leaveRoom(client);
    return;
  }
  if (msg.op === 'ping') {
    sendText(client, '{"op":"pong"}');
    return;
  }
  if (msg.op === 'pub') {
    if (msg.room && client.room !== msg.room) {
      joinRoom(client, msg.room);
    }
    if (!msg.data || typeof msg.data !== 'object') return;
    broadcastRoom(client, JSON.stringify({ op: 'msg', room: client.room, data: msg.data }));
  }
}

function attachWebSocket(socket) {
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 30000);

  const client = {
    uid: nextClientUid++,
    socket,
    room: null,
    alive: true,
    closed: false,
    rxBuf: Buffer.alloc(0)
  };
  allClients.add(client);
  if (allClients.size > peakConnections) peakConnections = allClients.size;

  const pongFrame = encodeFrame(0xA, Buffer.alloc(0));

  socket.on('data', (chunk) => {
    client.alive = true;
    client.rxBuf = client.rxBuf.length ? Buffer.concat([client.rxBuf, chunk]) : chunk;

    while (client.rxBuf.length >= 2) {
      const b0 = client.rxBuf[0];
      const b1 = client.rxBuf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;

      if (len === 126) {
        if (client.rxBuf.length < 4) return;
        len = client.rxBuf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (client.rxBuf.length < 10) return;
        const big = client.rxBuf.readBigUInt64BE(2);
        if (big > BigInt(MAX_FRAME_BYTES)) { cleanupClient(client); return; }
        len = Number(big);
        offset = 10;
      }

      if (len > MAX_FRAME_BYTES) {
        cleanupClient(client);
        return;
      }

      const maskLen = masked ? 4 : 0;
      const totalLen = offset + maskLen + len;
      if (client.rxBuf.length < totalLen) return;

      let payload;
      if (masked) {
        const mask0 = client.rxBuf[offset];
        const mask1 = client.rxBuf[offset + 1];
        const mask2 = client.rxBuf[offset + 2];
        const mask3 = client.rxBuf[offset + 3];
        payload = Buffer.allocUnsafe(len);
        const start = offset + 4;
        for (let i = 0; i < len; i++) {
          const m = (i & 3) === 0 ? mask0 : (i & 3) === 1 ? mask1 : (i & 3) === 2 ? mask2 : mask3;
          payload[i] = client.rxBuf[start + i] ^ m;
        }
      } else {
        payload = client.rxBuf.subarray(offset, offset + len);
      }

      client.rxBuf = totalLen === client.rxBuf.length
        ? Buffer.alloc(0)
        : Buffer.from(client.rxBuf.subarray(totalLen));

      if (opcode === 0x8) { // Close
        cleanupClient(client);
        return;
      } else if (opcode === 0x9) { // Ping
        sendFrameRaw(client, pongFrame);
      } else if (opcode === 0xA) { // Pong
        client.alive = true;
      } else if (opcode === 0x1) { // Text
        handleTextMessage(client, payload.toString('utf8'));
      }
    }
  });

  socket.on('close', () => cleanupClient(client));
  socket.on('error', () => cleanupClient(client));
}

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/health' || url === '/mangda-pk-health') {
    const mem = process.memoryUsage();
    const body = JSON.stringify({
      ok: true,
      service: 'mangda-pk-relay',
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      connections: allClients.size,
      peakConnections,
      rooms: rooms.size,
      messagesRelayed,
      rssMB: Number((mem.rss / 1048576).toFixed(1))
    });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(body);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.on('upgrade', (req, socket) => {
  if (allClients.size >= MAX_CONNECTIONS) {
    socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
    socket.destroy();
    return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  const headers = [
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    'Sec-WebSocket-Accept: ' + accept,
    '',
    ''
  ].join('\r\n');
  socket.write(headers);
  attachWebSocket(socket);
});

/* Sweep dead sockets every 25s */
const pingFrame = encodeFrame(0x9, Buffer.alloc(0));
setInterval(() => {
  for (const client of allClients) {
    if (!client.alive) {
      cleanupClient(client);
      continue;
    }
    client.alive = false;
    sendFrameRaw(client, pingFrame);
  }
}, PING_INTERVAL_MS).unref();

server.listen(PORT, HOST, () => {
  console.log(`[mangda-pk] listening on http://${HOST}:${PORT} (ws path /ws, health /health)`);
});
