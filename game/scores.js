// MasterBeat local score persistence: per-chart leaderboards in one store
// object (the browser persists it in localStorage; this module is the pure,
// Node-tested truth for ranking, capping, and merging course results too).
export const MAX_ENTRIES_PER_CHART = 10;

export function emptyScores() { return { charts: {} }; }

export function recordScore(store, { chartTitle, ex, maxEx, grade = null, course = false, dateISO = new Date().toISOString() }) {
  if (!chartTitle || !(maxEx > 0)) return store;
  const entry = {
    ex, maxEx,
    percent: Math.round((ex / maxEx) * 1000) / 10,
    grade, course: Boolean(course), dateISO,
  };
  const list = [...(store.charts[chartTitle] || []), entry]
    .sort((a, b) => b.percent - a.percent || b.ex - a.ex)
    .slice(0, MAX_ENTRIES_PER_CHART);
  return { charts: { ...store.charts, [chartTitle]: list } };
}

export function topScores(store, chartTitle, n = 5) {
  return (store.charts[chartTitle] || []).slice(0, n);
}

export function bestScore(store, chartTitle) {
  return topScores(store, chartTitle, 1)[0] || null;
}

export function serializeScores(store) { return JSON.stringify(store); }

export function parseScores(json) {
  try {
    const raw = JSON.parse(json);
    if (!raw || typeof raw.charts !== 'object' || raw.charts === null) return emptyScores();
    const charts = {};
    for (const [k, v] of Object.entries(raw.charts)) {
      if (Array.isArray(v)) charts[k] = v.filter(e => e && typeof e.ex === 'number' && typeof e.maxEx === 'number');
    }
    return { charts };
  } catch { return emptyScores(); }
}
