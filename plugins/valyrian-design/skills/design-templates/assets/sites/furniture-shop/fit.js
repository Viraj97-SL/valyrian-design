/* Will it fit? The geometry behind the room planner. Plain JavaScript, no
   dependencies, all lengths in centimetres.

   Assumptions, stated on the page too:
   - A piece is carried straight through the doorway, one of its own axes
     pointing through, and may be turned to any angle in the plane of the
     opening. Twisting it round the frame part way through is not considered,
     so "will not go" errs on the side of caution.
   - The door has been lifted off or opened flat: only the clear opening counts.
   - A piece stands in the room on its footprint, in quarter turns. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Fit = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Sizes and outlines measured from the models the pictures are rendered from
  // (python scene.py --shot dims). front = width by height, side = depth by
  // height, top = width by depth: the three ways to point a piece at a door.
  const PIECES = {
    chair: {
      name: 'Armchair', price: 640, w: 74, d: 80, h: 86,
      front: [[2.3, 0], [71.9, .4], [74, 59.9], [71.8, 76.1], [62.9, 84.8], [51.3, 86.2], [34.4, 86.4], [10.7, 84.8], [2.1, 75.8], [0, 59.9]],
      side: [[5.1, 0], [73.2, .1], [79.6, 75.5], [73, 84.3], [67.8, 86.4], [.1, 60.5]],
      top: [[.2, 0], [74, .4], [73.8, 77.6], [70.7, 79.6], [2.8, 79.4], [0, 77.2]]
    },
    table: {
      name: 'Table', price: 890, w: 140, d: 75, h: 74,
      front: [[8.3, .3], [131.8, .8], [139.7, 74.3], [0, 74.1]],
      side: [[2.6, .2], [72.9, .8], [74.9, 74.3], [0, 74.1]],
      top: [[.1, 0], [139.8, .1], [139.7, 75], [0, 74.9]]
    },
    shelf: {
      name: 'Shelf', price: 420, w: 90, d: 34, h: 170,
      front: [[0, 13.1], [1.9, 0], [88.4, .2], [90.1, 13.1], [90.1, 166.9], [88.2, 170], [1.7, 169.8], [0, 166.9]],
      side: [[0, .4], [.4, 0], [33.6, 0], [34, .4], [33.6, 170], [0, 169.6]],
      top: [[.1, 1], [1.9, 0], [88.2, 0], [90.1, 1.1], [90, 33], [88.2, 34], [1.9, 34], [.1, 33]]
    }
  };

  const CM_PER_IN = 2.54;
  // Room for a hand and a scratch: less than this is reported as tight.
  const TIGHT = 2;
  // Outlines are rounded to a millimetre, so allow that much.
  const EPS = .2;

  /** Width and height of a polygon's bounding box after turning it by deg. */
  function extent(poly, deg) {
    const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of poly) {
      const u = x * c - y * s, v = x * s + y * c;
      if (u < x0) x0 = u; if (u > x1) x1 = u;
      if (v < y0) y0 = v; if (v > y1) y1 = v;
    }
    return { w: x1 - x0, h: y1 - y0 };
  }

  /** The angles worth trying: a fine sweep, plus each edge laid flat or upright. */
  function angles(poly) {
    const out = [];
    for (let a = 0; a < 180; a += .25) out.push(a);
    poly.forEach(([x, y], i) => {
      const [nx, ny] = poly[(i + 1) % poly.length];
      const e = -Math.atan2(ny - y, nx - x) * 180 / Math.PI;
      for (const k of [e, e + 90]) out.push(((k % 180) + 180) % 180);
    });
    return out;
  }

  /** The best angle for one outline in an opening. over <= 0 means it goes. */
  function bestAngle(poly, width, height) {
    let best = null;
    for (let deg of angles(poly)) {
      // a box turned by 180 is the same size: keep the pose that is the right way up
      deg = ((deg + 90) % 180 + 180) % 180 - 90;
      const e = extent(poly, deg);
      const overW = e.w - width, overH = e.h - height;
      const over = Math.max(overW, overH);
      // prefer the smaller shortfall, then the pose closest to upright
      const tilt = Math.abs(deg);
      if (!best || over < best.over - .05 || (over < best.over + .05 && tilt < best.tilt)) {
        best = { deg, over, overW, overH, w: e.w, h: e.h, tilt };
      }
    }
    return best;
  }

  /** Can the piece be carried through a doorway width x height? */
  function doorway(piece, width, height) {
    let best = null;
    for (const view of ['front', 'side', 'top']) {
      const r = bestAngle(piece[view], width, height);
      // front first, then side, then end on: a later view must really be better
      if (!best || r.over < best.over - .6 || (best.over > EPS && r.over <= EPS)) {
        best = Object.assign({ view }, r);
      }
    }
    best.passes = best.over <= EPS;
    best.missing = best.passes ? 0 : Math.max(1, Math.ceil(best.over - EPS));
    best.spare = best.passes ? Math.max(0, Math.floor(-best.overW + EPS)) : 0;
    best.tight = best.passes && -best.over < TIGHT;
    return best;
  }

  /** Floor footprint of a placed piece: { x, y, w, d }. turn is 0, 90, 180, 270. */
  function footprint(item) {
    const p = PIECES[item.id], side = item.turn % 180 !== 0;
    return { x: item.x, y: item.y, w: side ? p.d : p.w, d: side ? p.w : p.d };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
  }

  /** The door hinges on the near wall (y = room length) and swings into the room. */
  function doorZone(room, door) {
    const hinge = Math.max(0, Math.min(20, room.w - door.w));
    return { hx: hinge, hy: room.l, r: Math.min(door.w, room.w) };
  }

  /** Does a rectangle reach into the quarter circle the door sweeps? */
  function hitsDoor(f, zone) {
    const x0 = Math.max(f.x, zone.hx), x1 = f.x + f.w;
    const y0 = f.y, y1 = Math.min(f.y + f.d, zone.hy);
    if (x1 <= x0 || y1 <= y0) return false;
    const dx = x0 - zone.hx, dy = zone.hy - y1;
    return dx * dx + dy * dy < zone.r * zone.r;
  }

  function clamp(item, room) {
    const f = footprint(item);
    return Object.assign({}, item, {
      x: Math.max(0, Math.min(room.w - f.w, item.x)),
      y: Math.max(0, Math.min(room.l - f.d, item.y))
    });
  }

  /** One answer for each placed piece, worst problem first. */
  function assess(room, door, items) {
    const zone = doorZone(room, door);
    return items.map((item, i) => {
      const piece = PIECES[item.id], f = footprint(item);
      const through = doorway(piece, door.w, door.h);
      const clashes = items.filter((o, j) => j !== i && overlaps(f, footprint(o))).map(o => o.id);
      let state = 'fits';
      if (!through.passes) state = 'doorway';
      else if (f.w > room.w || f.d > room.l) state = 'room';
      else if (hitsDoor(f, zone)) state = 'door';
      else if (clashes.length) state = 'overlap';
      return { id: item.id, state, through, clashes };
    });
  }

  const ORDER = ['doorway', 'room', 'door', 'overlap', 'fits'];
  function worst(results) {
    return results.slice().sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))[0] || null;
  }

  /** "76 cm" or "29.9 in". */
  function format(cm, unit) {
    return unit === 'in' ? (Math.round(cm / CM_PER_IN * 10) / 10) + ' in' : Math.round(cm) + ' cm';
  }

  /** Text from an input to centimetres; null if it is not a usable length. */
  function parse(text, unit, min, max) {
    const t = String(text).trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return null;
    const cm = Number(t) * (unit === 'in' ? CM_PER_IN : 1);
    return cm >= min - .5 && cm <= max + .5 ? cm : null;
  }

  return { PIECES, CM_PER_IN, extent, bestAngle, doorway, footprint, overlaps, doorZone, hitsDoor, clamp, assess, worst, format, parse };
});
