// Runs the exported scikit-learn random forests in plain Node (no Python needed at run time).
const fs = require('fs'), path = require('path');
const load = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
// sklearn casts inputs to float32 and compares  x <= threshold  (threshold is float64); Math.fround reproduces that.
function proba(model, x) {                                   // x = array in model.features order
  const k = model.classes.length, acc = new Array(k).fill(0), xs = x.map(Math.fround);
  for (const t of model.trees) {
    let n = 0;
    while (t.f[n] >= 0) n = xs[t.f[n]] <= t.t[n] ? t.l[n] : t.r[n];
    const v = t.v[n]; for (let i = 0; i < k; i++) acc[i] += v[i];
  }
  return acc.map(a => a / model.trees.length);
}
function predict(model, obj) {
  const x = model.features.map(f => Number(obj[f])); if (x.some(v => !Number.isFinite(v))) return null;
  const p = proba(model, x); let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i;   // argmax, first wins (as sklearn)
  return { cls: model.classes[b], p, classes: model.classes };
}
module.exports = { robust: load('pdm_robust.json'), rf: load('spindle_rf.json'), proba, predict };
