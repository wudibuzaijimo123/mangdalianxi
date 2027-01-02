/* Dedicated High-Concurrency WebSocket PK Relay Client
   Primary: Hong Kong Aliyun ECS (low latency).
   Permanent Free Backup: Cloudflare Workers + Durable Objects (pk-cf.yhj123.dpdns.org),
   automatically engaged when primary is unreachable or expired. */

export const DEFAULT_PK_WS_URL = 'wss://api.game.yhj123.dpdns.org/mangda-pk-ws';
export const BACKUP_PK_WS_URL = 'wss://pk-cf.yhj123.dpdns.org/mangda-pk-ws';

/* Sticky failover window: once primary fails over to Cloudflare, subsequent rooms
   skip primary for 5 minutes so reconnecting feels instant after ECS expires. */
var PRIMARY_COOLDOWN_MS = 5 * 60 * 1000;
var primaryDownUntil = 0;

function isForceCloudflare() {
  try {
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      var sp = new URLSearchParams(window.location.search);
      var r = (sp.get('relay') || '').toLowerCase();
      if (r === 'cf' || r === 'cloudflare' || r === 'backup') return true;
    }
  } catch (_) {}
  return false;
}

export function createWsRelay(opts) {
  var urls = (opts && Array.isArray(opts.urls) && opts.urls.length)
    ? opts.urls.slice()
    : [
        (opts && opts.url) || DEFAULT_PK_WS_URL,
        (opts && opts.backupUrl) || BACKUP_PK_WS_URL
      ];
  var ws = null;
  var closedByUser = false;
  var isConnected = false;
  var activeRoom = '';
  var pingTimer = null;
  var reconnectTimer = null;
  var retryCount = 0;
  var endpointIdx = 0;
  var consecutiveFails = 0;

  function routeKind() {
    return endpointIdx === 0 ? 'primary' : 'backup';
  }

  function currentUrl() {
    var base = urls[endpointIdx] || urls[0];
    if (endpointIdx > 0 && activeRoom) {
      return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'room=' + encodeURIComponent(activeRoom);
    }
    return base;
  }

  function emitStatus(st) {
    if (opts && typeof opts.onStatus === 'function') opts.onStatus(st, routeKind());
  }

  function clearTimers() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  }

  function rawSend(obj) {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch (_) {
      return false;
    }
  }

  function scheduleReconnect(wasEverOpened) {
    if (closedByUser || reconnectTimer) return;
    retryCount += 1;
    var delay = Math.min(3000, 400 + retryCount * 350);

    if (!wasEverOpened && urls.length > 1) {
      consecutiveFails += 1;
      if (endpointIdx === 0 && consecutiveFails >= 1) {
        /* Switch promptly to permanent Cloudflare backup and remember for 5 min */
        endpointIdx = 1;
        primaryDownUntil = Date.now() + PRIMARY_COOLDOWN_MS;
        consecutiveFails = 0;
        delay = 120;
      } else if (endpointIdx === 1 && consecutiveFails >= 3) {
        endpointIdx = 0;
        consecutiveFails = 0;
        delay = 450;
      }
    } else if (wasEverOpened) {
      consecutiveFails = 0;
    }

    emitStatus('reconnecting');
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      if (!closedByUser) openSocket();
    }, delay);
  }

  function openSocket() {
    clearTimers();
    if (ws) {
      try { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; ws.close(); } catch (_) {}
      ws = null;
    }
    var openedThisAttempt = false;
    emitStatus(retryCount > 0 ? 'reconnecting' : 'connecting');

    try {
      ws = new WebSocket(currentUrl());
    } catch (_) {
      scheduleReconnect(false);
      return;
    }

    var timeoutMs = endpointIdx === 0 ? 2600 : 6000;
    var connectTimeout = setTimeout(function () {
      if (ws && ws.readyState !== 1) {
        try { ws.close(); } catch (_) {}
      }
    }, timeoutMs);

    ws.onopen = function () {
      clearTimeout(connectTimeout);
      openedThisAttempt = true;
      isConnected = true;
      retryCount = 0;
      consecutiveFails = 0;
      if (endpointIdx === 0) primaryDownUntil = 0;
      if (activeRoom) {
        rawSend({ op: 'join', room: activeRoom });
      }
      emitStatus('connected');
      if (opts && typeof opts.onConnect === 'function') opts.onConnect();

      pingTimer = setInterval(function () {
        rawSend({ op: 'ping' });
      }, 20000);
    };

    ws.onmessage = function (ev) {
      var msg = null;
      try { msg = JSON.parse(String(ev.data)); } catch (_) { return; }
      if (!msg || typeof msg !== 'object') return;
      if (msg.op === 'msg' && msg.data && opts && typeof opts.onMessage === 'function') {
        opts.onMessage(msg.room || activeRoom, msg.data);
      }
    };

    ws.onerror = function () {
      /* onclose follows and triggers reconnect */
    };

    ws.onclose = function () {
      clearTimeout(connectTimeout);
      isConnected = false;
      clearTimers();
      if (!closedByUser) {
        scheduleReconnect(openedThisAttempt);
      }
    };
  }

  function connect(room) {
    if (room) activeRoom = String(room).trim();
    closedByUser = false;
    retryCount = 0;
    consecutiveFails = 0;
    if (urls.length > 1 && (isForceCloudflare() || Date.now() < primaryDownUntil)) {
      endpointIdx = 1;
    } else {
      endpointIdx = 0;
    }
    openSocket();
  }

  function join(room) {
    activeRoom = String(room || '').trim();
    if (activeRoom && isConnected) {
      rawSend({ op: 'join', room: activeRoom });
    }
  }

  function publish(room, data) {
    var target = room || activeRoom;
    if (!target || !isConnected) return false;
    return rawSend({ op: 'pub', room: target, data: data });
  }

  function leave() {
    if (isConnected) rawSend({ op: 'leave' });
    activeRoom = '';
  }

  function disconnect() {
    closedByUser = true;
    isConnected = false;
    activeRoom = '';
    clearTimers();
    if (ws) {
      try { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; ws.close(); } catch (_) {}
      ws = null;
    }
  }

  return {
    connect: connect,
    join: join,
    publish: publish,
    leave: leave,
    disconnect: disconnect,
    get connected() { return isConnected; },
    get route() { return routeKind(); }
  };
}
