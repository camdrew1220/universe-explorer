/** A smooth curve through [time, value] points that never overshoots them. */
export function createCurve(points) {
  const n = points.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  const tangent = points.map((_, i) => {
    if (i === 0 || i === n - 1 || slope[i - 1] * slope[i] <= 0) return 0;
    const before = points[i][0] - points[i - 1][0];
    const after = points[i + 1][0] - points[i][0];
    const [a, b] = [2 * after + before, after + 2 * before];
    return (a + b) / (a / slope[i - 1] + b / slope[i]);
  });
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0];
    const t = (x - points[i][0]) / h;
    return points[i][1] * (1 + 2 * t) * (1 - t) ** 2 + points[i + 1][1] * t * t * (3 - 2 * t)
      + h * (tangent[i] * t * (1 - t) ** 2 - tangent[i + 1] * t * t * (1 - t));
  };
}
