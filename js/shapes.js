// One for the opening, and the six things beside the page, one for each tab. Each is a
// pile of dots and a little code, run once per dot, that calls put(where, how bright, how big).

const TURN = 2 * Math.PI;
const small = matchMedia("(max-width: 75rem)").matches; // fewer dots on phones

/* ---- Mandelbulb: a fractal in three dimensions, for the opening ---- */

function mandelbulb() {
  const many = small ? 16000 : 42000;
  const spots = []; // spread evenly over a ball, each one looking for the surface below it
  for (let i = 0; i < many; i++) {
    const y = 1 - (2 * i + 1) / many, round = Math.sqrt(1 - y * y), angle = i * Math.PI * (3 - Math.sqrt(5));
    spots.push(Math.cos(angle) * round, y, Math.sin(angle) * round);
  }
  return {
    count: many,
    face: [0.4, 0.5],
    sway: 0.5,
    data: { spot: [new Float32Array(spots), 3] },
    vertex: `
      in vec3 spot;
      // How far a place is from the surface, and how close its path came to the middle
      vec2 bulb(vec3 at, float power) {
        vec3 z = at;
        float grow = 1., r = length(z), low = 9.;
        for (int i = 0; i < 6; i++) {
          if (r > 2.) break;
          float up = acos(clamp(z.y / r, -1., 1.)) * power, around = atan(z.z, z.x) * power, big = pow(r, power - 1.);
          grow = big * power * grow + 1.;
          z = big * r * vec3(sin(up) * cos(around), cos(up), sin(up) * sin(around)) + at;
          r = length(z);
          low = min(low, r);
        }
        return vec2(.5 * log(max(r, 1.0001)) * r / grow, low);
      }
      void main() {
        float power = 6. + 2.6 * sin(time * .16 + .9), far = 1.32;
        vec2 here = vec2(0.);
        for (int i = 0; i < 26; i++) {
          here = bulb(spot * far, power);
          if (here.x < .002) break;
          far -= here.x * .9;
        }
        float deep = smoothstep(.62, 1.12, far), hollow = smoothstep(.1, .95, here.y);
        put(spot * far * .92, (.12 + 2.6 * deep * deep) * (.25 + hollow), .62 + .7 * deep);
      }`,
  };
}

/* ---- Gradient descent: balls roll downhill until they reach a low point ---- */

// Each hill or hole: x, z, how wide, how high
const HILLS = [
  [-0.42, 0.3, 0.3, -0.62], [0.45, -0.38, 0.26, -0.8], [0.3, 0.5, 0.24, -0.4], [-0.5, -0.5, 0.26, -0.42], [0.02, 0.02, 0.22, 0.52],
  [-0.05, 0.8, 0.26, 0.34], [0.82, 0.12, 0.26, 0.4], [-0.85, -0.1, 0.24, 0.36], [0.02, -0.75, 0.25, 0.42],
];
function height(x, z) {
  let sum = 0.05 * Math.sin(5 * x + 1) * Math.cos(6 * z) + 0.12 * (x * x + z * z);
  for (const [hx, hz, wide, high] of HILLS) sum += high * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * wide * wide));
  return sum;
}

function descent() {
  const [lines, along, balls, trail] = small ? [40, 120, 16, 110] : [64, 190, 26, 170];
  const land = [];
  for (let line = 0; line < lines; line++) {
    for (let i = 0; i < along; i++) {
      const [a, b] = [(line / (lines - 1)) * 2 - 1, (i / along) * 2 - 1];
      if (Math.hypot(a, b) > 1) continue;
      for (const [x, z] of [[a * 1.12, b * 1.12], [b * 1.12, a * 1.12]]) land.push(x, height(x, z), z, 0);
    }
  }
  const first = land.length;
  const spot = new Float32Array(first + balls * trail * 4); // x, y, z, and how fresh: 0 is land, 1 is a ball
  spot.set(land);

  const all = Array.from({ length: balls }, () => ({ path: [] }));
  const drop = (ball, age) => {
    const [angle, far] = [Math.random() * TURN, 0.35 + 0.72 * Math.random()];
    Object.assign(ball, { x: Math.cos(angle) * far, z: Math.sin(angle) * far, vx: 0, vz: 0, age, path: [] });
  };
  function roll(ball) {
    ball.age += 1 / 60;
    if (ball.age < 0) return;
    if (ball.age > 6) drop(ball, 0);
    // Which way is down here?
    const e = 0.004;
    const slopeX = (height(ball.x + e, ball.z) - height(ball.x - e, ball.z)) / (2 * e);
    const slopeZ = (height(ball.x, ball.z + e) - height(ball.x, ball.z - e)) / (2 * e);
    ball.vx = ball.vx * 0.955 - slopeX * 0.00042;
    ball.vz = ball.vz * 0.955 - slopeZ * 0.00042;
    ball.x += ball.vx;
    ball.z += ball.vz;
    ball.path.unshift([ball.x, height(ball.x, ball.z) + 0.014, ball.z]);
    ball.path.length = Math.min(ball.path.length, trail);
  }
  let left = 0;
  const shape = {
    count: spot.length / 4,
    face: [0.5, 0.62],
    sway: 0.35,
    data: { spot: [spot, 4] },
    changes: { spot: first }, // everything from here on moves
    vertex: `
      in vec4 spot;
      void main() {
        vec3 at = spot.xyz + vec3(0., .06, 0.);
        float edge = 1. - smoothstep(.86, 1.12, length(at.xz)), high = clamp(at.y * .9 + .55, 0., 1.), fresh = spot.w;
        if (fresh == 0.) put(at, (.34 + 1.75 * high * high) * (.1 + .9 * edge), .95);
        else if (fresh > .99) put(at, 7., 4.2);
        else put(at, 3.4 * fresh * abs(fresh), .8 + fresh * .9);
      }`,
    start() { all.forEach((ball, i) => drop(ball, i * -0.23)); },
    update(step) {
      for (left += step * 60; left >= 1; left--) all.forEach(roll);
      all.forEach((ball, b) => {
        const fade = Math.min(1, (6 - ball.age) * 1.2);
        for (let i = 0; i < trail; i++) {
          const at = ball.path[i];
          spot.set(at ? [...at, i ? 0.95 * (1 - i / trail) * fade + 0.001 : Math.max(0.05, fade)] : [0, 0, 0, -1], first + (b * trail + i) * 4);
        }
      });
    },
  };
  shape.start();
  for (let i = 0; i < 160; i++) shape.update(1 / 60);
  return shape;
}

/* ---- 120-cell: a four-dimensional shape made of 120 dodecahedrons ---- */

function cell120() {
  const gold = (1 + Math.sqrt(5)) / 2;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const unit = (v) => { const size = Math.hypot(...v); return v.map((n) => n / size); };

  // Start from the corners of its twin, the 600-cell
  const twin = [];
  for (let i = 0; i < 4; i++) for (const sign of [1, -1]) twin.push([0, 1, 2, 3].map((k) => (k === i ? sign : 0)));
  for (let signs = 0; signs < 16; signs++) twin.push([0, 1, 2, 3].map((k) => ((signs >> k) & 1 ? 0.5 : -0.5)));
  const orders = ["0123", "0231", "0312", "1032", "1203", "1320", "2013", "2130", "2301", "3021", "3102", "3210"]; // the even ones
  for (const order of orders) {
    for (let signs = 0; signs < 8; signs++) {
      const corner = [0, 0, 0, 0];
      [gold / 2, 0.5, 0.5 / gold].forEach((n, k) => { corner[order[k]] = (signs >> k) & 1 ? n : -n; });
      twin.push(corner);
    }
  }
  // Four of those that all touch make a pyramid, and the middle of each pyramid is a corner of the 120-cell
  const near = twin.map((v, i) => twin.flatMap((w, j) => (j > i && dot(v, w) > 0.8 ? [j] : [])));
  const corners = [];
  near.forEach((list, a) => {
    for (const b of list) for (const c of near[b]) if (list.includes(c)) for (const d of near[c]) {
      if (list.includes(d) && near[b].includes(d)) corners.push(unit([0, 1, 2, 3].map((k) => twin[a][k] + twin[b][k] + twin[c][k] + twin[d][k])));
    }
  });
  const each = small ? 13 : 26; // dots along an edge
  const spots = [];
  corners.forEach((v, i) => {
    for (let j = i + 1; j < corners.length; j++) {
      if (dot(v, corners[j]) > 0.96) for (let k = 0; k < each; k++) spots.push(...unit(v.map((n, x) => n + ((corners[j][x] - n) * k) / each)));
    }
  });
  return {
    count: spots.length / 4,
    face: [0.3, 0.25],
    sway: 0.4,
    data: { spot: [new Float32Array(spots), 4] },
    vertex: `
      in vec4 spot;
      void main() {
        vec4 at = spot;
        at.xw *= spin(.4 + time * .16);
        at.yz *= spin(.25 + time * .1);
        float near = 1. / (1.22 - at.w), corner = float(gl_VertexID % ${each} == 0);
        put(at.xyz * near * .69, (.16 + .22 * near * near) * (1. + corner * 1.2), .62 + .2 * near + corner * .6);
      }`,
  };
}

/* ---- Hilbert curve: one line that folds until it fills a cube ---- */

// Where the line is after this many steps, by John Skilling's method
function hilbertStop(index, bits) {
  const at = [0, 0, 0];
  for (let b = 0; b < bits * 3; b++) if ((index >> (bits * 3 - 1 - b)) & 1) at[b % 3] |= 1 << (bits - 1 - Math.floor(b / 3));
  const carry = at[2] >> 1;
  at[2] ^= at[1];
  at[1] ^= at[0];
  at[0] ^= carry;
  for (let q = 2; q < 1 << bits; q *= 2) {
    for (let i = 2; i >= 0; i--) {
      const swap = at[i] & q ? 0 : (at[0] ^ at[i]) & (q - 1);
      if (at[i] & q) at[0] ^= q - 1;
      at[0] ^= swap;
      at[i] ^= swap;
    }
  }
  return at;
}

function hilbert() {
  const count = small ? 18000 : 36000;
  const data = {};
  for (let bits = 1; bits <= 4; bits++) {
    const last = 8 ** bits - 1;
    const stops = Array.from({ length: last + 1 }, (_, i) => hilbertStop(i, bits).map((n) => (((n + 0.5) / 2 ** bits) * 2 - 1) * 0.66));
    const path = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const far = (i / count) * last;
      const from = stops[Math.floor(far)];
      const to = stops[Math.floor(far) + 1];
      for (let k = 0; k < 3; k++) path[i * 3 + k] = from[k] + (to[k] - from[k]) * (far % 1);
    }
    data[`fold${bits}`] = [path, 3];
  }
  let clock = 20;
  return {
    count,
    face: [0.55, 0.42],
    sway: 0.45,
    data,
    uniforms: { folds: 3 },
    vertex: `
      in vec3 fold1, fold2, fold3, fold4;
      uniform float folds; // how many times it has folded, up to 3
      float part(float fold, float along) { return smoothstep(0., 1., (folds - fold) * 1.7 - along * .7); }
      void main() {
        float along = float(gl_VertexID) / ${count}.;
        vec3 at = mix(mix(mix(fold1, fold2, part(0., along)), fold3, part(1., along)), fold4, part(2., along));
        float spark = pow(fract(along * 4. - time * .09), 60.);
        put(at, mix(1.5, 1.05, clamp((folds - 1.) / 2., 0., 1.)) + spark * 4., 1.02 + spark * 1.6);
      }`,
    start() { clock = 1.2; },
    update(step) {
      clock = (clock + step) % 34;
      const fold = Math.floor(clock / 2.6) + Math.min(1, (clock % 2.6) / 1.7); // fold, rest, fold, rest
      this.uniforms.folds = clock < 30 ? Math.min(3, fold) : 3 * (1 - (clock - 30) / 4);
    },
  };
}

/* ---- Lorenz attractor: follow one point forever and it never repeats itself ---- */

export function lorenzPath(count) {
  const step = 0.0055;
  const flow = ([x, y, z]) => [10 * (z - x), x * z - (8 / 3) * y, x * (28 - y) - z]; // y is up, to stand the wings upright
  const move = (at, way, by) => at.map((n, k) => n + way[k] * by);
  const path = new Float32Array(count * 3);
  let at = [0.1, 20, 0];
  for (let i = -3000; i < count; i++) {
    const a = flow(at);
    const b = flow(move(at, a, step / 2));
    const c = flow(move(at, b, step / 2));
    const d = flow(move(at, c, step));
    at = at.map((n, k) => n + ((a[k] + 2 * b[k] + 2 * c[k] + d[k]) * step) / 6);
    if (i >= 0) path.set([at[0] / 25.5, (at[1] - 25) / 25.5, at[2] / 25.5], i * 3);
  }
  return path;
}

function lorenz() {
  const count = small ? 14000 : 30000;
  return {
    count,
    face: [0.35, 0.12],
    sway: 0.5,
    data: { spot: [lorenzPath(count), 3] },
    vertex: `
      in vec3 spot;
      void main() {
        float spark = pow(fract(float(gl_VertexID) / ${count}. * 5. - time * .07), 60.); // five of them, running along the path
        put(spot, .75 + spark * 2.6, 1. + spark * 1.8);
      }`,
  };
}

/* ---- Hopf fibration: circles that all loop through each other and never touch ---- */

function hopf() {
  const [around, along] = small ? [[8, 12, 16], 200] : [[12, 18, 24], 420]; // circles in each ring, and dots in each circle
  const spots = []; // which ring, which circle, how far along it, and where its light starts
  around.forEach((many, ring) => {
    for (let circle = 0; circle < many; circle++) {
      const start = (circle * 3) / many + ring / 3; // so the lights sweep around together
      for (let i = 0; i < along; i++) spots.push(0.16 + ring * 0.24, (TURN * circle) / many, (TURN * i) / along, start);
    }
  });
  return {
    count: spots.length / 4,
    face: [0.3, 0.82],
    sway: 0.4,
    data: { spot: [new Float32Array(spots), 4] },
    vertex: `
      in vec4 spot;
      vec2 to(float angle) { return vec2(cos(angle), sin(angle)); }
      void main() {
        // A circle on a sphere in four dimensions. Tilting it there turns the rings inside out here.
        vec2 one = cos(spot.x) * to(spot.z + spot.y + time * .16), two = sin(spot.x) * to(spot.z);
        vec2 tilt = to(.13 * sin(time * .21));
        vec4 at = vec4(tilt.x * one - tilt.y * two, tilt.y * one + tilt.x * two);
        vec3 spread = vec3(at.x, at.z, at.y) / (1. - at.w) * .45; // its shadow in three
        float light_at = fract(spot.z / 6.2831853 - time * .09 + spot.w), glow = pow(light_at, 9.);
        put(spread, (.8 + glow * 2.4) * (1. - smoothstep(1.15, 1.6, length(spread))), .9 + glow * .7);
      }`,
  };
}

/* ---- Fourier series: spinning circles, tip to tail, that write my name ---- */

const CIRCLES = 64;
// Points the pen goes through, there and back
const NAME = [
  [-0.52, 0.42], [-0.66, 0.56], [-0.86, 0.5], [-0.9, 0.32], [-0.74, 0.16], [-0.58, -0.02], [-0.6, -0.24], [-0.8, -0.34], [-0.98, -0.22], // S
  [-0.8, -0.34], [-0.55, -0.3], [-0.3, -0.12], [-0.08, 0.1], [-0.2, 0.17], [-0.38, 0.06], [-0.42, -0.16], [-0.28, -0.32], [-0.1, -0.18], [0, 0.12], [-0.01, -0.16], [0.1, -0.32], // a
  [0.26, -0.18], [0.4, 0.12], [0.39, -0.14], [0.5, -0.32], [0.68, -0.22], [0.8, -0.04], // i
];
function pen(t) {
  const points = [...NAME, ...NAME.slice(1, -1).reverse()];
  const from = Math.floor(t * points.length);
  const part = t * points.length - from;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(from + k + points.length) % points.length]);
  return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * part + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * part ** 2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * part ** 3));
}

// How fast each circle turns, and where its tip starts. The biggest come first.
export function circlesFor(draw, many) {
  const points = Array.from({ length: 1024 }, (_, i) => draw(i / 1024));
  const circles = [];
  for (let speed = -80; speed <= 80; speed++) {
    let [x, y] = [0, 0];
    points.forEach(([px, py], i) => {
      const [c, s] = [Math.cos((TURN * speed * i) / 1024), Math.sin((TURN * speed * i) / 1024)];
      x += (px * c + py * s) / 1024;
      y += (py * c - px * s) / 1024;
    });
    circles.push([speed, x, y]);
  }
  const size = ([speed, x, y]) => (speed ? Math.hypot(x, y) : 9);
  return circles.sort((a, b) => size(b) - size(a)).slice(0, many);
}

function fourier() {
  const [round, arm, trail] = small ? [70, 8, 6000] : [110, 12, 15000];
  const parts = []; // which part, which circle, how far along it
  for (let circle = 1; circle < CIRCLES; circle++) {
    for (let i = 0; i < round; i++) parts.push(0, circle, i / round);
    for (let i = 0; i < arm; i++) parts.push(1, circle, i / arm);
  }
  for (let i = 0; i < trail; i++) parts.push(2, CIRCLES, i / trail);
  parts.push(3, CIRCLES, 0, 4, 0, 0); // the tip, and the dot on the i
  return {
    count: parts.length / 3,
    face: [0.2, 0.12],
    sway: 0.35,
    data: { part: [new Float32Array(parts), 3] },
    uniforms: { circles: new Float32Array(circlesFor(pen, CIRCLES).flat()), written: 1.62 },
    vertex: `
      in vec3 part;
      uniform vec3 circles[${CIRCLES}];
      uniform float written; // how many times it has gone over the name
      vec2 arm(int i, float t) { return spin(${TURN} * fract(circles[i].x * t)) * circles[i].yz; }
      vec2 tip(int many, float t) { vec2 at = vec2(0.); for (int i = 0; i < many; i++) at += arm(i, t); return at; }
      void place(vec2 at, float back, float lit, float big) { put(vec3(at + vec2(.09, 0.), .2 - back * .42), lit, big); }
      void main() {
        int circle = int(part.y);
        float now = fract(written), size = circle < ${CIRCLES} ? length(circles[circle].yz) : 0., large = smoothstep(0., .25, size);
        if (part.x == 0.) place(tip(circle, now) + size * vec2(cos(part.z * ${TURN}), sin(part.z * ${TURN})), 0., size > .012 ? .5 + 2.2 * large : 0., .95);
        else if (part.x == 1.) place(tip(circle, now) + arm(circle, now) * part.z, 0., size > .008 ? 1.6 + 2. * large : 0., 1.05);
        else if (part.x == 3.) place(tip(circle, now), 0., 6., 4.2);
        else if (part.x == 4.) place(vec2(.41, .36), 0., 5. * smoothstep(.44, .47, written), 5.);
        else {
          float old = part.z * 1.5;
          float lit = old > written ? 0. : (.5 + 2.8 * exp(-old * 4.)) * (1. - part.z * .85) * (old < .55 ? 1.5 : .55);
          place(tip(circle, fract(written - old)), old, lit, 1.1 + .9 * exp(-old * 12.));
        }
      }`,
    start() { this.uniforms.written = 0; },
    update(step) {
      const { uniforms } = this;
      uniforms.written += step * 0.085;
      if (uniforms.written > 9) uniforms.written -= 5; // the numbers stay small, and nothing jumps
    },
  };
}

// The colors are for the smoke around each one
export const SHAPES = {
  opening: {
    make: mandelbulb, tint: [0.45, 0.58, 1], name: "Mandelbulb",
    says: "One short equation, run over and over at every point in space. Zoom in and there’s always more.",
  },
  experience: {
    make: cell120, tint: [0.45, 0.58, 1], name: "120-cell",
    says: "A shape with 120 sides that only fits in four dimensions. This is the shadow it casts in three.",
  },
  projects: {
    make: descent, tint: [0.25, 0.85, 0.8], name: "Gradient descent",
    says: "How AI learns. Every ball feels which way is down and rolls until it can’t get any lower.",
  },
  skills: {
    make: hilbert, tint: [0.68, 0.5, 1], name: "Hilbert curve",
    says: "One line that keeps folding until it fills a whole cube, and never crosses itself.",
  },
  extracurriculars: {
    make: lorenz, tint: [0.3, 0.72, 1], name: "Lorenz attractor",
    says: "Three small equations about weather. The path never repeats, but it always draws these wings.",
  },
  education: {
    make: hopf, tint: [1, 0.5, 0.72], name: "Hopf fibration",
    says: "Every circle here loops through all the others, and no two of them ever touch.",
  },
  resume: {
    make: fourier, tint: [0.5, 0.62, 1], name: "Fourier series",
    says: "64 spinning circles, each one riding on the last, that add up to my name.",
  },
};
