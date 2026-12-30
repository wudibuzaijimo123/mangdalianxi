/* Minimal self-contained MQTT 3.1.1 over WebSocket (WSS) client — zero external CDN dependencies */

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

export function createMqttClient(opts) {
  var urls = (opts && opts.urls) || [
    'wss://broker-cn.emqx.io:8084/mqtt',
    'wss://broker.emqx.io:8084/mqtt'
  ];
  var clientId = (opts && opts.clientId) || ('mdpk_' + Math.random().toString(36).slice(2, 10));
  var onConnect = opts && opts.onConnect;
  var onMessage = opts && opts.onMessage;
  var onStatus = opts && opts.onStatus;

  var ws = null;
  var urlIdx = 0;
  var connected = false;
  var closedByUser = false;
  var pingTimer = null;
  var connectTimer = null;
  var pktId = 1;
  var rxBuf = new Uint8Array(0);
  var pendingSubs = [];

  function setStatus(s) {
    if (typeof onStatus === 'function') onStatus(s);
  }

  function clearTimers() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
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
      if (!complete) return;
      if (rxBuf.length < pos + remLen) return;

      var body = rxBuf.subarray(pos, pos + remLen);
      rxBuf = rxBuf.subarray(pos + remLen);

      var pktType = (header >> 4) & 0x0f;
      if (pktType === 2) { // CONNACK
        if (body.length >= 2 && body[1] === 0) {
          connected = true;
          if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
          setStatus('connected');
          for (var i = 0; i < pendingSubs.length; i++) {
            sendRaw(buildSubscribe(pktId++, pendingSubs[i]));
          }
          if (typeof onConnect === 'function') onConnect();
        }
      } else if (pktType === 3) { // PUBLISH
        if (body.length >= 2) {
          var tLen = (body[0] << 8) | body[1];
          var topic = utf8Decode(body.subarray(2, 2 + tLen));
          var qos = (header >> 1) & 0x03;
          var pOff = 2 + tLen + (qos > 0 ? 2 : 0);
          var msg = utf8Decode(body.subarray(pOff));
          if (typeof onMessage === 'function') onMessage(topic, msg);
        }
      }
    }
  }

  function tryNextUrl() {
    if (closedByUser) return;
    clearTimers();
    if (ws) {
      try { ws.onclose = null; ws.onerror = null; ws.close(); } catch (_) {}
      ws = null;
    }
    var url = urls[urlIdx % urls.length];
    urlIdx++;
    connected = false;
    rxBuf = new Uint8Array(0);
    setStatus('connecting');

    try {
      ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
    } catch (_) {
      setStatus('error');
      return;
    }

    connectTimer = setTimeout(function () {
      if (!connected && !closedByUser) {
        if (urlIdx < urls.length * 2) {
          tryNextUrl();
        } else {
          setStatus('error');
        }
      }
    }, 4500);

    ws.onopen = function () {
      sendRaw(buildConnect(clientId, 25));
      pingTimer = setInterval(function () {
        if (connected) sendRaw(new Uint8Array([0xc0, 0x00]));
      }, 20000);
    };

    ws.onmessage = function (ev) {
      if (ev.data instanceof ArrayBuffer) {
        var chunk = new Uint8Array(ev.data);
        rxBuf = concatBytes([rxBuf, chunk]);
        parseRx();
      }
    };

    ws.onerror = function () {
      if (!connected && !closedByUser && urlIdx < urls.length * 2) {
        tryNextUrl();
      }
    };

    ws.onclose = function () {
      connected = false;
      clearTimers();
      if (!closedByUser) {
        setStatus('reconnecting');
        setTimeout(function () {
          if (!closedByUser) tryNextUrl();
        }, 1800);
      }
    };
  }

  function connect() {
    closedByUser = false;
    urlIdx = 0;
    tryNextUrl();
  }

  function subscribe(topic) {
    if (pendingSubs.indexOf(topic) === -1) pendingSubs.push(topic);
    if (connected) sendRaw(buildSubscribe(pktId++, topic));
  }

  function publish(topic, obj) {
    if (!connected) return false;
    var str = typeof obj === 'string' ? obj : JSON.stringify(obj);
    return sendRaw(buildPublish(topic, str));
  }

  function disconnect() {
    closedByUser = true;
    connected = false;
    clearTimers();
    if (ws) {
      try {
        if (ws.readyState === 1) ws.send(new Uint8Array([0xe0, 0x00]));
        ws.onclose = null;
        ws.close();
      } catch (_) {}
      ws = null;
    }
    setStatus('idle');
  }

  return {
    get connected() { return connected; },
    connect: connect,
    subscribe: subscribe,
    publish: publish,
    disconnect: disconnect
  };
}
