// Draws one car from vector shapes. Each body style (wedge, needle, wide, hatch) has its own
// silhouette, so rivals can be told apart by outline alone even when the screenshot is small.

const SHAPES = {
  wedge: {
    body: [[28, 0], [18, -9], [-6, -14], [-24, -13], [-28, -8], [-28, 8], [-24, 13], [-6, 14], [18, 9]],
    cabin: [[8, -7], [-6, -9], [-14, -8], [-14, 8], [-6, 9], [8, 7]],
    wheels: [[17, -14, 12, 7], [17, 14, 12, 7], [-17, -15, 14, 8], [-17, 15, 14, 8]],
    wings: [[-30, -13, 5, 26]],
  },
  needle: {
    body: [[34, 0], [20, -5], [-2, -8], [-22, -8], [-30, -5], [-30, 5], [-22, 8], [-2, 8], [20, 5]],
    cabin: [[6, -4], [-8, -5], [-14, -4], [-14, 4], [-8, 5], [6, 4]],
    wheels: [[20, -13, 12, 7], [20, 13, 12, 7], [-20, -14, 14, 8], [-20, 14, 14, 8]],
    wings: [[28, -15, 6, 30], [-33, -14, 5, 28]],
  },
  wide: {
    body: [[24, -7], [27, -13], [23, -17], [-23, -17], [-27, -13], [-27, 13], [-23, 17], [23, 17], [27, 13], [24, 7]],
    cabin: [[12, -10], [-10, -11], [-16, -9], [-16, 9], [-10, 11], [12, 10]],
    wheels: [[16, -17, 13, 7], [16, 17, 13, 7], [-16, -17, 13, 7], [-16, 17, 13, 7]],
    wings: [],
  },
  hatch: {
    body: [[25, -8], [20, -13], [-15, -14], [-25, -11], [-25, 11], [-15, 14], [20, 13], [25, 8]],
    cabin: [[10, -9], [-12, -10], [-12, 10], [10, 9]],
    wheels: [[15, -14, 11, 7], [15, 14, 11, 7], [-16, -14, 11, 7], [-16, 14, 11, 7]],
    wings: [],
  },
};

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** Draw a car with its centre at (x, y), nose pointing along angle `a`. `scale` grows it for menus. */
export function drawCar(ctx, car, x, y, a, scale = 1, options = {}) {
  const shape = SHAPES[car.model.shape];
  const { color, accent } = car.model;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(scale, scale);

  if (!options.noShadow) {
    ctx.save();
    ctx.translate(5, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    poly(ctx, shape.body);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#15151d';
  for (const [wx, wy, w, h] of shape.wheels) ctx.fillRect(wx - w / 2, wy - h / 2, w, h);
  for (const [wx, wy, w, h] of shape.wings) {
    ctx.fillStyle = accent;
    ctx.fillRect(wx, wy, w, h);
  }

  poly(ctx, shape.body);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(10,10,20,0.85)';
  ctx.stroke();

  // Racing stripe down the middle in the accent colour.
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(-26, -2.2, 52, 4.4);
  ctx.globalAlpha = 1;

  poly(ctx, shape.cabin);
  ctx.fillStyle = '#10141f';
  ctx.fill();
  ctx.fillStyle = 'rgba(160,210,255,0.35)';
  ctx.fillRect(shape.cabin[0][0] - 6, -4, 4, 3);

  // Warm headlamps at the nose.
  ctx.fillStyle = '#fff4c2';
  const nose = shape.body[0][0];
  ctx.fillRect(nose - 7, -9, 3, 4);
  ctx.fillRect(nose - 7, 5, 3, 4);

  if (options.braking) {
    ctx.fillStyle = '#ff2a2a';
    ctx.shadowColor = '#ff2a2a';
    ctx.shadowBlur = 14;
    ctx.fillRect(-30, -11, 3.5, 6);
    ctx.fillRect(-30, 5, 3.5, 6);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}
