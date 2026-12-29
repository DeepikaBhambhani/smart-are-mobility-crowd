// Smooth line through the points that never rises above a real peak (monotone cubic).
export function smoothPath(points) {
  const n = points.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let d = `M${points[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const step = (x1 - x0) / 3;
    d += `C${x0 + step},${y0 + tangent[i] * step} ${x1 - step},${y1 - tangent[i + 1] * step} ${x1},${y1}`;
  }
  return d;
}
