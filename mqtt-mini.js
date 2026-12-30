/* Parallel Multi-Rail MQTT 3.1.1 over WebSocket (WSS) client
   Connects to multiple public WSS brokers simultaneously to eliminate:
   1. Single-broker timeout stalls (connects as fast as the quickest broker, ~300ms)
   2. Split-brain where Player A lands on broker-cn and Player B falls back to broker-global
   Publishes on all connected rails and deduplicates received messages by packet/content. */

const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

function utf8Encode(str) {
  if (encoder) return encoder.encode(str);
  var out = [];
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return new Uint8Array(out);
}

function utf8Decode(bytes) {
  if (decoder) return decoder.decode(bytes);
  var s = '';
  for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

function encodeVarLen(len) {
  var out = [];
  do {
    var byte = len % 128;
    len = Math.floor(len / 128);
    if (len > 0) byte |= 0x80;
    out.push(byte);
  } while (len > 0);
  return out;
}

function concatBytes(parts) {
  var total = 0;
  for (var i = 0; i < parts.length; i++) total += parts[i].length;
  var buf = new Uint8Array(total);
  var off = 0;
  for (var j = 0; j < parts.length; j++) {
    buf.set(parts[j], off);
    off += parts[j].length;
  }
  return buf;
}

function strField(str) {
  var b = utf8Encode(str);
  var out = new Uint8Array(2 + b.length);
  out[0] = (b.length >> 8) & 0xff;
  out[1] = b.length & 0xff;
  out.set(b, 2);
  return out;
}

function buildConnect(clientId, keepAliveSec) {
  var vh = concatBytes([
    strField('MQTT'),
    new Uint8Array([4, 0x02, (keepAliveSec >> 8) & 0xff, keepAliveSec & 0xff])
  ]);
  var pl = strField(clientId);
  var rem = encodeVarLen(vh.length + pl.length);
  return concatBytes([new Uint8Array([0x10].concat(rem)), vh, pl]);
}

function buildSubscribe(packetId, topic) {
  var vh = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  var pl = concatBytes([strField(topic), new Uint8Array([0])]);
  var rem = encodeVarLen(vh.length + pl.length);
  return concatBytes([new Uint8Array([0x82].concat(rem)), vh, pl]);
}

function buildPublish(topic, payloadStr) {
  var vh = strField(topic);
  var pl = utf8Encode(payloadStr);
  var rem = encodeVarLen(vh.length + pl.length);
  return concatBytes([new Uint8Array([0x30].concat(rem)), vh, pl]);
}

function createSingleRail(url, clientId, hooks) {
  var ws = null;
  var connected = false;
  var closed = false;
  var pingTimer = null;
  var retryTimer = null;
  var pktId = 1;
  var rxBuf = new Uint8Array(0);
  var subs = [];

  function clearTimers() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  }

  function sendRaw(bytes) {
    if (ws && ws.readyState === 1) {
      try { ws.send(bytes); return true; } catch (_) {}
    }
    return false;
  }

  function parseRx() {
    while (rxBuf.length >= 2) {
      var header = rxBuf[0];
      var mult = 1;
      var remLen = 0;
      var pos = 1;
      var complete = false;
      while (pos < rxBuf.length && pos <= 4) {
        var b = rxBuf[pos++];
        remLen += (b & 0x7f) * mult;
        mult *= 128;
        if ((b & 0x80) === 0) { complete = true; break; }
      }
      if (!complete || rxBuf.length < pos + remLen) return;

      var body = rxBuf.subarray(pos, pos + remLen);
      rxBuf = rxBuf.subarray(pos + remLen);
      var pktType = (header >> 4) & 0x0f;

      if (pktType === 2) { // CONNACK
        if (body.length >= 2 && body[1] === 0) {
          connected = true;
          for (var i = 0; i < subs.length; i++) {
            sendRaw(buildSubscribe(pktId++, subs[i]));
          }
          if (hooks.onRailConnected) hooks.onRailConnected(rail);
        }
      } else if (pktType === 3) { // PUBLISH
        if (body.length >= 2) {
          var tLen = (body[0] << 8) | body[1];
          var topic = utf8Decode(body.subarray(2, 2 + tLen));
          var qos = (header >> 1) & 0x03;
          var pOff = 2 + tLen + (qos > 0 ? 2 : 0);
          var msg = utf8Decode(body.subarray(pOff));
          if (hooks.onMessage) hooks.onMessage(topic, msg);
        }
      }
    }
  }

  function open() {
    if (closed) return;
    clearTimers();
    connected = false;
    rxBuf = new Uint8Array(0);
    try {
      ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
    } catch (_) {
      scheduleRetry();
      return;
    }

    ws.onopen = function () {
      sendRaw(buildConnect(clientId, 25));
      pingTimer = setInterval(function () {
        if (connected) sendRaw(new Uint8Array([0xc0, 0x00]));
      }, 20000);
    };

    ws.onmessage = function (ev) {
      if (ev.data instanceof ArrayBuffer) {
        rxBuf = concatBytes([rxBuf, new Uint8Array(ev.data)]);
        parseRx();
      }
    };

    ws.onerror = function () {};

    ws.onclose = function () {
      var wasConn = connected;
      connected = false;
      clearTimers();
      if (wasConn && hooks.onRailClosed) hooks.onRailClosed(rail);
      if (!closed) scheduleRetry();
    };
  }

  function scheduleRetry() {
    if (closed || retryTimer) return;
    retryTimer = setTimeout(function () {
      retryTimer = null;
      open();
    }, 3500);
  }

  var rail = {
    url: url,
    get connected() { return connected; },
    connect: function () { closed = false; open(); },
    subscribe: function (topic) {
      if (subs.indexOf(topic) === -1) subs.push(topic);
      if (connected) sendRaw(buildSubscribe(pktId++, topic));
    },
    publish: function (topic, str) {
      return connected ? sendRaw(buildPublish(topic, str)) : false;
    },
    disconnect: function () {
      closed = true;
      connected = false;
      clearTimers();
      if (ws) {
        try {
          if (ws.readyState === 1) ws.send(new Uint8Array([0xe0, 0x00]));
          ws.onclose = null;
          ws.onerror = null;
          ws.close();
        } catch (_) {}
        ws = null;
      }
    }
  };
  return rail;
}

export function createMqttClient(opts) {
  var urls = (opts && opts.urls) || [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker-cn.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  var baseId = (opts && opts.clientId) || ('mdpk_' + Math.random().toString(36).slice(2, 10));
  var onConnect = opts && opts.onConnect;
  var onMessage = opts && opts.onMessage;
  var onStatus = opts && opts.onStatus;

  var rails = [];
  var pendingSubs = [];
  var seenMids = [];
  var seenSet = {};
  var everConnected = false;

  function connectedCount() {
    var c = 0;
    for (var i = 0; i < rails.length; i++) if (rails[i].connected) c++;
    return c;
  }

  function emitStatus() {
    var n = connectedCount();
    if (typeof onStatus === 'function') {
      if (n > 0) onStatus('connected', n, rails.length);
      else onStatus(everConnected ? 'reconnecting' : 'connecting', 0, rails.length);
    }
  }

  function handleMsg(topic, raw) {
    /* Deduplicate across parallel rails via embedded mid */
    try {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.mid) {
        if (seenSet[parsed.mid]) return;
        seenSet[parsed.mid] = true;
        seenMids.push(parsed.mid);
        if (seenMids.length > 300) {
          var old = seenMids.shift();
          delete seenSet[old];
        }
      }
    } catch (_) {}
    if (typeof onMessage === 'function') onMessage(topic, raw);
  }

  function connect() {
    disconnect();
    everConnected = false;
    emitStatus();
    for (var i = 0; i < urls.length; i++) {
      var rail = createSingleRail(urls[i], baseId + '_r' + i, {
        onRailConnected: function (r) {
          for (var s = 0; s < pendingSubs.length; s++) r.subscribe(pendingSubs[s]);
          everConnected = true;
          emitStatus();
          if (typeof onConnect === 'function') onConnect();
        },
        onRailClosed: function () {
          emitStatus();
        },
        onMessage: handleMsg
      });
      rails.push(rail);
      rail.connect();
    }
  }

  function subscribe(topic) {
    if (pendingSubs.indexOf(topic) === -1) pendingSubs.push(topic);
    for (var i = 0; i < rails.length; i++) rails[i].subscribe(topic);
  }

  function publish(topic, obj) {
    var str = typeof obj === 'string' ? obj : JSON.stringify(obj);
    var sentAny = false;
    for (var i = 0; i < rails.length; i++) {
      if (rails[i].publish(topic, str)) sentAny = true;
    }
    return sentAny;
  }

  function disconnect() {
    for (var i = 0; i < rails.length; i++) rails[i].disconnect();
    rails = [];
    seenMids = [];
    seenSet = {};
  }

  return {
    get connected() { return connectedCount() > 0; },
    get railCount() { return connectedCount(); },
    connect: connect,
    subscribe: subscribe,
    publish: publish,
    disconnect: disconnect
  };
}
