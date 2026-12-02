// The circuit as data: a closed Catmull-Rom spline through TRACK_POINTS, resampled into evenly
// spaced samples so every query (nearest point, heading, curvature) is a cheap array lookup.
import { SAMPLE_STEP, TRACK_POINTS } from './config.js';
import { wrapAngle } from './mathx.js';

// Spline steps between two control points before resampling to even spacing.
const SPLINE_DETAIL = 40;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

/** Dense closed polyline straight off the spline, before resampling. */
function denseLoop(points) {
  const n = points.length;
  const dense = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < SPLINE_DETAIL; j += 1) dense.push(catmull(p0, p1, p2, p3, j / SPLINE_DETAIL));
  }
  return dense;
}

/** Walk the dense loop and drop a sample every `step` units of arc length. */
function resample(dense, step) {
  const m = dense.length;
  const cum = [0];
  for (let i = 1; i <= m; i += 1) {
    const a = dense[i - 1];
    const b = dense[i % m];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[m];
  const count = Math.round(total / step);
  const spacing = total / count;
  const out = [];
  let seg = 0;
  for (let k = 0; k < count; k += 1) {
    const target = k * spacing;
    while (cum[seg + 1] < target) seg += 1;
    const a = dense[seg];
    const b = dense[(seg + 1) % m];
    const u = (target - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return { samples: out, spacing };
}

export function buildTrack() {
  const { samples, spacing } = resample(denseLoop(TRACK_POINTS), SAMPLE_STEP);
  const n = samples.length;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const ang = new Float32Array(n);
  const nx = new Float32Array(n);
  const ny = new Float32Array(n);
  const kappa = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    x[i] = samples[i][0];
    y[i] = samples[i][1];
  }
  for (let i = 0; i < n; i += 1) {
    const a = (i + 1) % n;
    const b = (i - 1 + n) % n;
    ang[i] = Math.atan2(y[a] - y[b], x[a] - x[b]);
    nx[i] = -Math.sin(ang[i]);
    ny[i] = Math.cos(ang[i]);
  }
  // Signed curvature (positive = turning right on screen), smoothed over a few samples.
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    raw[i] = wrapAngle(ang[(i + 4) % n] - ang[(i - 4 + n) % n]) / (8 * spacing);
  }
  for (let i = 0; i < n; i += 1) {
    let sum = 0;
    for (let d = -3; d <= 3; d += 1) sum += raw[(i + d + n) % n];
    kappa[i] = sum / 7;
  }

  const track = {
    n,
    step: spacing,
    length: n * spacing,
    x, y, ang, nx, ny, kappa,
    /** Sample index for an arc-length position, wrapped around the loop. */
    indexAt(s) {
      return ((Math.round(s / spacing) % n) + n) % n;
    },
    /**
     * Closest centreline point to (px, py). With a `hint` index only a window around it is
     * searched (cars never jump), without one the whole loop is scanned.
     * Returns the sample index, signed lateral offset (positive = left of travel) and the
     * fine arc-length position along the loop.
     */
    nearest(px, py, hint = -1, window = 45) {
      let best = -1;
      let bestD = Infinity;
      const scan = (i) => {
        const dx = px - x[i];
        const dy = py - y[i];
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      };
      if (hint < 0) for (let i = 0; i < n; i += 1) scan(i);
      else for (let o = -window; o <= window; o += 1) scan((hint + o + n) % n);
      const dx = px - x[best];
      const dy = py - y[best];
      const along = dx * Math.cos(ang[best]) + dy * Math.sin(ang[best]);
      return {
        i: best,
        off: dx * nx[best] + dy * ny[best],
        s: best * spacing + along,
      };
    },
  };
  return track;
}
