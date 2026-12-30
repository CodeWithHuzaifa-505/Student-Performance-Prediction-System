function predictGrade(m, record) {
  const x = m.numeric.map((n, i) => (record[n] - m.mean[i]) / m.scale[i]);
  m.categorical.forEach((n, i) => m.categories[i].forEach(c => x.push(record[n] === c ? 1 : 0)));
  if (m.coef) return Math.min(20, Math.max(0, x.reduce((sum, v, i) => sum + v * m.coef[i], m.base)));
  const f = x.map(Math.fround);
  let total = m.base;
  for (const [left, right, feature, threshold, value] of m.trees) {
    let node = 0;
    while (left[node] !== -1) node = f[feature[node]] <= threshold[node] ? left[node] : right[node];
    total += m.weight * value[node];
  }
  return Math.min(20, Math.max(0, total));
}
if (typeof module !== "undefined") module.exports = predictGrade;
