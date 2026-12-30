/* 1,000-Concurrent-Player (500-Room) Real Load Benchmark for mangda-pk-server
   Usage: node bench-1000.mjs [ws://127.0.0.1:19876/ws] [rooms=500] [msgsPerPlayer=4] */

const WS_URL = process.argv[2] || 'ws://127.0.0.1:19876/ws';
const ROOM_COUNT = Number(process.argv[3] || 500);
const MSGS_PER_PLAYER = Number(process.argv[4] || 4);
const TOTAL_PLAYERS = ROOM_COUNT * 2;

const rtts = [];
let connected = 0;
let connectErrors = 0;
let received = 0;

function connectPlayer(roomIdx, side) {
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    const room = 'b' + roomIdx;
    const pid = side + '_' + roomIdx;
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) { settled = true; connectErrors++; try { ws.close(); } catch {} resolve(null); }
    }, 10000);

    ws.addEventListener('open', () => {
      clearTimeout(timer);
      connected++;
      ws.send(JSON.stringify({ op: 'join', room }));
      if (!settled) { settled = true; resolve({ ws, room, pid }); }
    });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.op === 'msg' && msg.data && msg.data.t0) {
          received++;
          rtts.push(performance.now() - msg.data.t0);
        }
      } catch {}
    });

    ws.addEventListener('error', () => {
      clearTimeout(timer);
      if (!settled) { settled = true; connectErrors++; resolve(null); }
    });
  });
}

async function run() {
  const tStart = performance.now();
  console.log(`Starting ${TOTAL_PLAYERS} concurrent PK players (${ROOM_COUNT} rooms) -> ${WS_URL}`);

  /* Connect in smooth batches of 100 sockets to simulate realistic concurrent surge */
  const players = [];
  for (let start = 0; start < ROOM_COUNT; start += 50) {
    const batch = [];
    const end = Math.min(ROOM_COUNT, start + 50);
    for (let r = start; r < end; r++) {
      batch.push(connectPlayer(r, 'A'));
      batch.push(connectPlayer(r, 'B'));
    }
    const res = await Promise.all(batch);
    for (const p of res) if (p) players.push(p);
  }
  const tConn = performance.now() - tStart;
  console.log(`Connected: ${connected}/${TOTAL_PLAYERS} (errors=${connectErrors}) in ${tConn.toFixed(0)}ms`);

  /* Give joins 200ms to settle */
  await new Promise((r) => setTimeout(r, 200));

  /* All 1,000 players actively exchange live PK progress packets simultaneously! */
  const tSendStart = performance.now();
  const expected = players.length * MSGS_PER_PLAYER;
  for (let round = 0; round < MSGS_PER_PLAYER; round++) {
    for (const pl of players) {
      if (pl.ws.readyState === 1) {
        pl.ws.send(JSON.stringify({
          op: 'pub',
          room: pl.room,
          data: {
            type: 'progress',
            from: pl.pid,
            round,
            t0: performance.now(),
            stats: { wordsDone: round + 1, accuracy: 96, kps: 4.8, pkScore: 13200 }
          }
        }));
      }
    }
    await new Promise((r) => setTimeout(r, 120));
  }

  /* Wait up to 3s for all messages to be delivered */
  const deadline = performance.now() + 3000;
  while (received < expected && performance.now() < deadline) {
    await new Promise((r) => setTimeout(r, 50));
  }
  const tFlow = performance.now() - tSendStart;

  /* Query server /health before closing so we capture live peak RSS & connections */
  let health = null;
  try {
    const healthUrl = WS_URL.replace(/^ws/, 'http').replace(/\/ws$/, '/health');
    const r = await fetch(healthUrl);
    health = await r.json();
  } catch {}

  for (const pl of players) {
    try { pl.ws.close(); } catch {}
  }

  rtts.sort((a, b) => a - b);
  const p50 = rtts.length ? rtts[Math.floor(rtts.length * 0.50)] : -1;
  const p95 = rtts.length ? rtts[Math.floor(rtts.length * 0.95)] : -1;
  const p99 = rtts.length ? rtts[Math.floor(rtts.length * 0.99)] : -1;
  const qps = tFlow > 0 ? Math.round((received / tFlow) * 1000) : 0;

  console.log(JSON.stringify({
    playersConnected: connected,
    rooms: ROOM_COUNT,
    messagesExpected: expected,
    messagesDelivered: received,
    deliveryRatePct: Number(((received / Math.max(1, expected)) * 100).toFixed(2)),
    throughputMsgPerSec: qps,
    latencyMs: {
      p50: Number(p50.toFixed(2)),
      p95: Number(p95.toFixed(2)),
      p99: Number(p99.toFixed(2)),
      max: Number((rtts[rtts.length - 1] || -1).toFixed(2))
    },
    serverHealth: health
  }, null, 2));
}

run();
