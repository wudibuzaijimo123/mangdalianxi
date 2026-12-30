/* Dedicated High-Concurrency WebSocket PK Relay Client
   Connects to self-hosted Node.js RFC6455 relay behind Nginx TLS WSS. */

export const DEFAULT_PK_WS_URL = 'wss://api.game.yhj123.dpdns.org/mangda-pk-ws';

export function createWsRelay(opts) {
  var url = (opts && opts.url) || DEFAULT_PK_WS_URL;
  var ws = null;
  var closedByUser = false;
  var isConnected = false;
  var activeRoom = '';
  var pingTimer = null;
  var reconnectTimer = null;
  var retryCount = 0;

  function emitStatus(st) {
    if (opts && typeof opts.onStatus === 'function') opts.onStatus(st);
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

  function scheduleReconnect() {
    if (closedByUser || reconnectTimer) return;
    retryCount += 1;
    var delay = Math.min(3000, 500 + retryCount * 450);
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
    emitStatus(retryCount > 0 ? 'reconnecting' : 'connecting');

    try {
      ws = new WebSocket(url);
    } catch (_) {
      scheduleReconnect();
      return;
    }

    var connectTimeout = setTimeout(function () {
      if (ws && ws.readyState !== 1) {
        try { ws.close(); } catch (_) {}
      }
    }, 8000);

    ws.onopen = function () {
      clearTimeout(connectTimeout);
      isConnected = true;
      retryCount = 0;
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
        scheduleReconnect();
      }
    };
  }

  function connect() {
    closedByUser = false;
    retryCount = 0;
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
    get connected() { return isConnected; }
  };
}
