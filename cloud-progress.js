const LEADERBOARD_KEY = 'blind_keyboard_leaderboard_v1';
const MAX_RECORDS = 30;

function formatTime(ts) {
  var d = new Date(ts || Date.now());
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  var hh = String(d.getHours()).padStart(2, '0');
  var mm = String(d.getMinutes()).padStart(2, '0');
  return m + '/' + day + ' ' + hh + ':' + mm;
}

function sortRecords(list, sortBy) {
  return list.slice().sort(function (a, b) {
    if (sortBy === 'time') {
      var ta = typeof a.durationSec === 'number' && a.durationSec > 0 ? a.durationSec : 9999;
      var tb = typeof b.durationSec === 'number' && b.durationSec > 0 ? b.durationSec : 9999;
      if (ta !== tb) return ta - tb;
      return (b.accuracy || 0) - (a.accuracy || 0);
    }
    /* Default: highest accuracy first, then fastest time! */
    if ((b.accuracy || 0) !== (a.accuracy || 0)) return (b.accuracy || 0) - (a.accuracy || 0);
    var da = typeof a.durationSec === 'number' && a.durationSec > 0 ? a.durationSec : 9999;
    var db = typeof b.durationSec === 'number' && b.durationSec > 0 ? b.durationSec : 9999;
    if (da !== db) return da - db;
    return (b.score || 0) - (a.score || 0);
  });
}

function loadLocalRecords() {
  try {
    var raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? sortRecords(parsed).slice(0, MAX_RECORDS) : [];
  } catch (_) {
    return [];
  }
}

function saveLocalRecords(list) {
  try {
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(list.slice(0, MAX_RECORDS)));
  } catch (_) {}
}

export function createCloudProgress() {
  var state = {
    bestScore26: 0,
    bestScore9: 0,
    bestAcc: 0,
    bestKps: 0,
    roundsCleared: 0,
    records: loadLocalRecords(),
    lastRecordId: null,
    loaded: false,
    saving: false
  };

  /* Hydrate top metrics from existing local leaderboard immediately */
  (function syncStatsFromLocal() {
    for (var i = 0; i < state.records.length; i++) {
      var r = state.records[i];
      if (r.mode === '9' && r.score > state.bestScore9) state.bestScore9 = r.score;
      if (r.mode !== '9' && r.score > state.bestScore26) state.bestScore26 = r.score;
      if ((r.accuracy || 0) > state.bestAcc) state.bestAcc = r.accuracy;
      if ((r.kps || 0) > state.bestKps) state.bestKps = r.kps;
    }
    if (state.records.length > state.roundsCleared) {
      state.roundsCleared = state.records.length;
    }
  })();

  function mergeData(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.bestScore26 === 'number' && data.bestScore26 > state.bestScore26) state.bestScore26 = data.bestScore26;
    if (typeof data.bestScore9 === 'number' && data.bestScore9 > state.bestScore9) state.bestScore9 = data.bestScore9;
    if (typeof data.bestAcc === 'number' && data.bestAcc > state.bestAcc) state.bestAcc = data.bestAcc;
    if (typeof data.bestKps === 'number' && data.bestKps > state.bestKps) state.bestKps = data.bestKps;
    if (typeof data.roundsCleared === 'number' && data.roundsCleared > state.roundsCleared) state.roundsCleared = data.roundsCleared;
    if (Array.isArray(data.records) && data.records.length) {
      var byId = {};
      var merged = [];
      state.records.concat(data.records).forEach(function (rec) {
        if (!rec || typeof rec.score !== 'number') return;
        var key = rec.id || (String(rec.ts) + '_' + rec.score + '_' + rec.mode);
        if (!byId[key]) {
          byId[key] = true;
          merged.push(rec);
        }
      });
      state.records = sortRecords(merged).slice(0, MAX_RECORDS);
      saveLocalRecords(state.records);
    }
  }

  function start(onChange) {
    if (typeof dy === 'undefined' || typeof dy.loadArchive !== 'function') {
      state.loaded = true;
      return;
    }
    dy.loadArchive().then(function (data) {
      state.loaded = true;
      mergeData(data);
      if (typeof onChange === 'function') onChange(state);
    }).catch(function () {
      state.loaded = true;
    });
  }

  function save() {
    saveLocalRecords(state.records);
    if (!state.loaded || state.saving) return;
    if (typeof dy === 'undefined' || typeof dy.saveArchive !== 'function') return;
    state.saving = true;
    dy.saveArchive({
      bestScore26: state.bestScore26,
      bestScore9: state.bestScore9,
      bestAcc: state.bestAcc,
      bestKps: state.bestKps,
      roundsCleared: state.roundsCleared,
      records: state.records.slice(0, MAX_RECORDS)
    }).catch(function () {}).finally(function () {
      state.saving = false;
    });
  }

  function recordRound(entry) {
    var mode = entry.mode === '9' ? '9' : '26';
    var score = entry.score || 0;
    var acc = entry.accuracy || 0;
    var kps = Number(entry.kps || 0);
    var isNew = false;

    if (mode === '9') {
      if (score > state.bestScore9) { state.bestScore9 = score; isNew = true; }
    } else {
      if (score > state.bestScore26) { state.bestScore26 = score; isNew = true; }
    }
    if (acc > state.bestAcc) state.bestAcc = acc;
    if (kps > state.bestKps) state.bestKps = kps;
    state.roundsCleared += 1;

    var ts = Date.now();
    var rec = {
      id: 'r_' + ts + '_' + Math.floor(Math.random() * 10000),
      score: score,
      mode: mode,
      accuracy: acc,
      avgDist: entry.avgDist || '0.0',
      maxCombo: entry.maxCombo || 0,
      kps: kps,
      durationSec: entry.durationSec || 0,
      grade: entry.grade || 'B',
      packLabel: entry.packLabel || '随机混抽',
      ts: ts,
      dateText: formatTime(ts)
    };
    state.lastRecordId = rec.id;
    state.records = sortRecords(state.records.concat([rec])).slice(0, MAX_RECORDS);
    save();

    var rankAll = -1;
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === rec.id) { rankAll = i + 1; break; }
    }
    return { isNew: isNew, rank: rankAll, record: rec };
  }

  function getRecords(filterMode, sortBy) {
    var list = (!filterMode || filterMode === 'all')
      ? state.records
      : state.records.filter(function (r) { return r.mode === filterMode; });
    return sortRecords(list, sortBy || 'acc');
  }

  function clearRecords() {
    state.records = [];
    state.bestScore26 = 0;
    state.bestScore9 = 0;
    state.bestAcc = 0;
    state.bestKps = 0;
    state.roundsCleared = 0;
    state.lastRecordId = null;
    save();
  }

  return {
    get bestScore26() { return state.bestScore26; },
    get bestScore9() { return state.bestScore9; },
    get bestAcc() { return state.bestAcc; },
    get bestKps() { return state.bestKps; },
    get roundsCleared() { return state.roundsCleared; },
    get records() { return state.records; },
    get lastRecordId() { return state.lastRecordId; },
    start: start,
    recordRound: recordRound,
    getRecords: getRecords,
    clearRecords: clearRecords
  };
}
