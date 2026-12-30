export function createCloudProgress() {
  var state = {
    bestScore26: 0,
    bestScore9: 0,
    bestAcc: 0,
    roundsCleared: 0,
    loaded: false,
    saving: false
  };

  function mergeData(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.bestScore26 === 'number' && data.bestScore26 > state.bestScore26) state.bestScore26 = data.bestScore26;
    if (typeof data.bestScore9 === 'number' && data.bestScore9 > state.bestScore9) state.bestScore9 = data.bestScore9;
    if (typeof data.bestAcc === 'number' && data.bestAcc > state.bestAcc) state.bestAcc = data.bestAcc;
    if (typeof data.roundsCleared === 'number' && data.roundsCleared > state.roundsCleared) state.roundsCleared = data.roundsCleared;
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
    if (!state.loaded || state.saving) return;
    if (typeof dy === 'undefined' || typeof dy.saveArchive !== 'function') return;
    state.saving = true;
    dy.saveArchive({
      bestScore26: state.bestScore26,
      bestScore9: state.bestScore9,
      bestAcc: state.bestAcc,
      roundsCleared: state.roundsCleared
    }).catch(function () {}).finally(function () {
      state.saving = false;
    });
  }

  function recordRound(mode, score, acc) {
    var isNew = false;
    if (mode === '9') {
      if (score > state.bestScore9) { state.bestScore9 = score; isNew = true; }
    } else {
      if (score > state.bestScore26) { state.bestScore26 = score; isNew = true; }
    }
    if (acc > state.bestAcc) state.bestAcc = acc;
    state.roundsCleared += 1;
    save();
    return isNew;
  }

  return {
    get bestScore26() { return state.bestScore26; },
    get bestScore9() { return state.bestScore9; },
    get bestAcc() { return state.bestAcc; },
    get roundsCleared() { return state.roundsCleared; },
    start: start,
    recordRound: recordRound
  };
}
