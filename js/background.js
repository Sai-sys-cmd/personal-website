// Behind the page: something from math or computer science in a sheet of dots, and every tab has its own.
// The sheet is a fluid. Move the mouse to stir it, click to send a wave through it, drag the shape to spin it.

import { createFluid } from "./fluid.js";
import { SHAPES } from "./shapes.js";

const BACK = [7 / 255, 8 / 255, 10 / 255];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const roomy = matchMedia("(min-width: 75rem)"); // room for the shape beside the words

// Goes in front of each shape's own code
const SHAPE = `#version 300 es
uniform float time, dot_size, light, loose;
uniform vec3 tint;
uniform vec2 center, scale, pointer;
uniform vec4 wave; // where a click landed, how far its ring has spread, how strong it still is
uniform mat3 turn;
out vec3 shade;
mat2 spin(float angle) { return mat2(cos(angle), sin(angle), -sin(angle), cos(angle)); }
void put(vec3 at, float lit, float big) {
  at += loose * .9 * sin(at.yzx * 7. + float(gl_VertexID) * .37); // come apart, on the way to another tab
  at = turn * at;
  float near = 1. / (2.7 - min(at.z, 1.6));
  vec2 spot = at.xy * near * 2.35;
  vec2 away = spot - pointer;
  spot += normalize(away + 1e-4) * .17 * exp(-dot(away, away) * 20.);
  vec2 out_from = spot - wave.xy;
  float front = (length(out_from) - wave.z) * 7.;
  spot += normalize(out_from + 1e-4) * .17 * wave.w * exp(-front * front);
  gl_Position = lit > 0. ? vec4(center + spot * scale, 0., 1.) : vec4(9.);
  gl_PointSize = dot_size * (.35 + near * 1.5) * big;
  shade = mix(tint, vec3(.95, .97, 1.), smoothstep(.27, .42, near)) * light * (.12 + near * near * 1.25) * lit; // colored further back
}`;
const SHEET = `#version 300 es
in vec2 dot_at; // where it is on the screen
in vec3 flow; // which way the fluid pushes it, and how much smoke is there
uniform vec2 screen;
uniform float dot_size, light;
uniform vec3 tint;
uniform vec3 waves[4]; // where each click landed, and how long ago
out vec3 shade;
void main() {
  vec2 at = dot_at + flow.xy * .9 / (1. + length(flow.xy) * .07);
  float ring = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 out_from = dot_at - waves[i].xy;
    float far = length(out_from) + .01, front = (far - waves[i].z * 620.) / 60.;
    float push = exp(-front * front) * max(0., 1. - waves[i].z / 2.2);
    at += out_from / far * push * 12.;
    ring += push;
  }
  float smoke = smoothstep(0., .8, flow.z), lit = min(1.2, smoke + ring * .8);
  gl_Position = vec4(at.x / screen.x * 2. - 1., 1. - at.y / screen.y * 2., 0., 1.);
  gl_PointSize = dot_size * (1. + lit * 1.5);
  shade = light * (vec3(.1, .105, .12) + mix(tint * tint, mix(tint, vec3(1.), .3), min(1., lit)) * lit * .75);
}`;
const DOT = `#version 300 es
precision mediump float;
in vec3 shade;
out vec4 color;
void main() { color = vec4(shade * smoothstep(.5, .15, length(gl_PointCoord - .5)), 1.); }`;

// A soft glow under the dots, from the same smoke
const GLOW = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID % 2 * 4 - 1, gl_VertexID / 2 * 4 - 1, 0., 1.); }`;
const GLOW_COLOR = `#version 300 es
precision highp float;
uniform sampler2D smoke;
uniform vec2 screen, cells;
uniform float gap, light;
uniform vec3 tint;
out vec4 color;
float at(vec2 cell) { // softer than one look, which would show the squares
  float sum = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) sum += texture(smoke, (cell + vec2(i, j) * .8) / cells).r * float((2 - abs(i)) * (2 - abs(j)));
  return sum / 16.;
}
void main() {
  vec2 cell = vec2(gl_FragCoord.x, screen.y - gl_FragCoord.y) / gap + 1.5;
  float here = at(cell);
  vec2 slope = vec2(at(cell + vec2(1., 0.)) - at(cell - vec2(1., 0.)), at(cell + vec2(0., 1.)) - at(cell - vec2(0., 1.)));
  float edge = max(0., dot(slope, vec2(-.55, -.83))); // lit from the top left
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5;
  color = vec4(light * (tint * tint * here * .2 + tint * edge * .5) + grain / 255., 1.);
}`;

// The code that places each dot, and where its settings go
function createCode(gl, code, paint = DOT) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, code], [gl.FRAGMENT_SHADER, paint]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));

  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(program, i);
    uniforms[name.replace("[0]", "")] = { place: gl.getUniformLocation(program, name), type };
  }
  return { program, uniforms };
}

function set(gl, uniforms, values) {
  for (const [name, value] of Object.entries(values)) {
    const { place, type } = uniforms[name] ?? {};
    if (!place) continue;
    if (type === gl.FLOAT) gl.uniform1f(place, value);
    else if (type === gl.FLOAT_VEC2) gl.uniform2fv(place, value);
    else if (type === gl.FLOAT_VEC3) gl.uniform3fv(place, value);
    else if (type === gl.FLOAT_VEC4) gl.uniform4fv(place, value);
    else gl.uniformMatrix3fv(place, false, value);
  }
}

// Puts dots on the graphics card. Lists named in `changes` are sent again each time, from that place on.
function createDots(gl, { program, uniforms }, data, { count, changes = {} }) {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const buffers = Object.entries(data).map(([name, [values, size]]) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, values, name in changes ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, size, gl.FLOAT, false, 0, 0);
    return { buffer, values, from: changes[name] };
  });
  const draw = (values) => {
    gl.useProgram(program);
    gl.bindVertexArray(array);
    set(gl, uniforms, values);
    for (const { buffer, values: all, from } of buffers) {
      if (from === undefined) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, all, from);
    }
    gl.drawArrays(gl.POINTS, 0, count);
  };
  const remove = () => {
    for (const { buffer } of buffers) gl.deleteBuffer(buffer);
    gl.deleteVertexArray(array);
  };
  return { draw, remove };
}

function createScene(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return null;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.clearColor(...BACK, 1);

  // Each shape is made the first time it's needed
  const made = {};
  function get(name) {
    if (!made[name]) {
      const shape = SHAPES[name].make();
      made[name] = { shape, dots: createDots(gl, createCode(gl, SHAPE + shape.vertex), shape.data, shape), here: 0 }; // here: 0 is gone, 1 is all there
    }
    return made[name];
  }

  let width, height, ratio, room;
  let center, radius, middle; // where the shape is, how big, and how much of it is still the opening’s
  let from, to, gone = 1; // it glides between the two
  const sheetCode = createCode(gl, SHEET);
  const glowCode = createCode(gl, GLOW, GLOW_COLOR);
  const nothing = gl.createVertexArray();
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [setting, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, setting, value);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  let sheet, flow, smoke, fluid, gap, cells;
  let now = null;
  let slow = 1; // the first shape takes its time to come together
  let tint = null, aim = null; // the color of the smoke, and what it is turning into
  const turned = [0, 0]; // by hand
  let spin = [0, 0];
  let held = null, moved = 0;
  let mouse = null;
  let waves = [];
  let clock = 0;

  // Above my name on the opening, then beside the words. Small screens only have room behind them
  function place() {
    if (document.documentElement.classList.contains("opening")) {
      const above = document.querySelector("h1").getBoundingClientRect().top;
      room = width;
      return [width / 2, above * 0.53, Math.min(above * 0.47, width * 0.47), 1];
    }
    const words = document.querySelector("main").getBoundingClientRect().right;
    room = roomy.matches ? width - words : 0;
    return roomy.matches ? [words + room / 2, innerHeight / 2, Math.min(innerHeight * 0.42, room * 0.55), 0] : [width * 0.72, 190, 190, 0];
  }
  function glide(step) {
    gone = Math.min(1, gone + step / 1.1);
    const part = 1 - (1 - gone) ** 4;
    const [x, y, size, much] = to.map((end, i) => (gone < 1 ? from[i] + (end - from[i]) * part : end));
    center = [x, y];
    radius = size;
    middle = much;
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    to = place();
    gone = 1;
    glide(0);
    gap = Math.max(12, Math.sqrt((width * height) / 14000)); // about 14,000 dots at most
    const across = Math.ceil(width / gap) + 3;
    const down = Math.ceil(height / gap) + 3;
    const places = new Float32Array(across * down * 2);
    for (let i = 0; i < across * down; i++) places.set([(i % across - 1) * gap, (Math.floor(i / across) - 1) * gap], i * 2);
    cells = [across, down];
    flow = new Float32Array(across * down * 3);
    smoke = new Uint8Array(across * down);
    fluid = createFluid(across, down);
    sheet?.remove();
    sheet = createDots(gl, sheetCode, { dot_at: [places, 2], flow: [flow, 3] }, { count: across * down, changes: { flow: 0 } });
    for (let i = 0; i < 240; i++) stir(i / 30 - 8, 1 / 30); // so it's already moving
    if (still.matches) draw();
  }

  // x and y are places on the screen
  const pour = (x, y, pushX, pushY, smoke, wide) => fluid.pour(x / gap + 1, y / gap + 1, pushX, pushY, smoke, wide);
  function stir(time, step) {
    // Three things circle the shape and one crosses the page, and they all leave smoke behind
    for (let i = 0; i < 3; i++) {
      const angle = time * 0.5 + (i / 3) * 2 * Math.PI;
      const far = radius * (1.08 + 0.2 * Math.sin(time * 0.37 + i * 2));
      pour(center[0] + Math.cos(angle) * far, center[1] + Math.sin(angle) * far, -Math.sin(angle) * 70 * step, Math.cos(angle) * 70 * step, step * 3.4, 1.7);
    }
    pour(width * (0.5 + 0.48 * Math.sin(time * 0.23)), height * (0.5 + 0.46 * Math.sin(time * 0.31 + 1)), Math.cos(time * 0.23) * 60 * step, Math.cos(time * 0.31 + 1) * 60 * step, step * 3.4, 1.9);
    fluid.step(time, step);
    fluid.copyTo(flow);
  }
  const burst = (x, y, strength, wide) => {
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * 2 * Math.PI;
      pour(x + Math.cos(angle) * wide, y + Math.sin(angle) * wide, Math.cos(angle) * strength, Math.sin(angle) * strength, 0.4, 2);
    }
  };

  // The shape has its own coordinates: its center is 0 and its edge is 1
  const inShape = (x, y) => [(x - center[0]) / radius, (center[1] - y) / radius];

  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!now) return;
    const beside = (bright, behind) => (roomy.matches ? bright : behind + (bright - behind) * middle); // dimmer where it’s behind the words
    const light = beside(1, 0.45 - 0.2 * Math.min(1, scrollY / 380));
    for (let i = 0; i < smoke.length; i++) smoke[i] = Math.min(255, flow[i * 3 + 2] * 200);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, ...cells, 0, gl.RED, gl.UNSIGNED_BYTE, smoke);
    gl.useProgram(glowCode.program);
    gl.bindVertexArray(nothing);
    set(gl, glowCode.uniforms, { screen: [canvas.width, canvas.height], cells, gap: gap * ratio, light, tint });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    sheet.draw({
      screen: [width, height],
      dot_size: 1.8 * ratio,
      light,
      tint,
      waves: [0, 1, 2, 3].flatMap((i) => (waves[i] ? [waves[i].x, waves[i].y, waves[i].age] : [0, 0, 9])),
    });

    // On small screens the shape sits behind the name and leaves with it
    const bright = beside(1.05, 0.5 * Math.max(0, 1 - scrollY / 380));
    if (!bright) return;
    const wave = waves.at(-1);
    for (const { shape, dots, here } of Object.values(made)) {
      if (!here) continue;
      const part = here * here * (3 - 2 * here);
      const yaw = shape.face[0] + turned[0] + Math.sin(clock * 0.3) * shape.sway;
      const pitch = shape.face[1] + turned[1] + Math.sin(clock * 0.23) * 0.11;
      const [sy, cy, sx, cx] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
      dots.draw({
        ...shape.uniforms,
        tint,
        time: clock,
        dot_size: 1.8 * ratio,
        light: bright * part,
        loose: 1 - part,
        center: [center[0] / width * 2 - 1, 1 - center[1] / height * 2],
        scale: [radius / width * 2, radius / height * 2],
        pointer: mouse ? inShape(...mouse) : [9, 9],
        wave: wave ? [...inShape(wave.x, wave.y), wave.age * 900 / radius, Math.max(0, 1 - wave.age / 1.6)] : [0, 0, 0, 0],
        turn: [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy],
      });
    }
  }

  let last = 0;
  function frame(time) {
    requestAnimationFrame(frame);
    const step = Math.min(0.034, (time - last) / 1000);
    last = time;
    if (still.matches || step <= 0) return;
    clock += step;
    if (gone < 1) glide(step);
    stir(clock, step);
    tint = tint.map((part, i) => part + (aim[i] - part) * Math.min(1, step * 2.5));
    for (const thing of Object.values(made)) {
      thing.here = Math.max(0, Math.min(1, thing.here + (thing === now ? step / slow : -step) / 0.95));
      if (thing.here) thing.shape.update?.(step);
    }
    if (!held) {
      spin = spin.map((speed) => speed * 0.94 ** (step * 30));
      spin.forEach((speed, i) => { turned[i] += speed * step * 30; });
    }
    for (const wave of waves) wave.age += step;
    waves = waves.filter((wave) => wave.age < 2.2);
    draw();
  }

  const ripple = (x, y) => {
    if (still.matches) return;
    waves = [...waves.slice(-3), { x, y, age: 0 }];
    burst(x, y, 26, 20);
  };
  const onPage = (event) => event.target.closest("a, button, dialog");
  addEventListener("pointermove", (event) => {
    if (still.matches || event.pointerType !== "mouse") return;
    const to = [event.clientX, event.clientY];
    if (mouse) {
      const [dx, dy] = [to[0] - mouse[0], to[1] - mouse[1]];
      const long = Math.hypot(dx, dy);
      const parts = Math.min(12, Math.ceil(long / gap)); // a fast mouse still leaves one line
      for (let i = 1; i <= parts; i++) pour(mouse[0] + (dx * i) / parts, mouse[1] + (dy * i) / parts, (dx / long) * Math.min(26, long * 0.9), (dy / long) * Math.min(26, long * 0.9), Math.min(0.3, long * 0.02), 2.1);
    }
    mouse = to;
    if (!event.buttons) held = null;
    if (!held) return;
    spin = [(to[0] - held[0]) * 0.006, (to[1] - held[1]) * 0.006];
    moved += Math.abs(to[0] - held[0]) + Math.abs(to[1] - held[1]);
    spin.forEach((amount, i) => { turned[i] += amount; });
    held = to;
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { mouse = null; });
  addEventListener("pointerdown", (event) => {
    moved = 0;
    if (onPage(event) || event.pointerType !== "mouse" || event.clientX < width - room) return;
    held = [event.clientX, event.clientY];
    event.preventDefault(); // or dragging would select the words
  });
  addEventListener("pointerup", (event) => {
    held = null;
    if (moved < 6 && !onPage(event)) ripple(event.clientX, event.clientY);
  });
  addEventListener("scroll", () => { if (still.matches) draw(); }, { passive: true });
  let later = 0;
  addEventListener("resize", () => { clearTimeout(later); later = setTimeout(resize, 120); });

  resize();
  requestAnimationFrame(frame);

  // Get the other shapes ready while nothing else is going on
  const soon = window.requestIdleCallback ?? ((run) => setTimeout(run, 400));
  const next = ([name, ...rest]) => name && soon(() => { get(name); next(rest); });
  next(Object.keys(SHAPES));

  return {
    ripple,
    // Glides the shape to where it belongs now, and says whether it had to
    move(sudden) {
      const next = place();
      if (next.every((part, i) => Math.abs(part - to[i]) < 1)) return false;
      [from, to, gone] = [[...center, radius, middle], next, sudden || still.matches ? 1 : 0];
      glide(0);
      if (still.matches) draw();
      return true;
    },
    center: () => center,
    show(name, sudden) {
      const thing = get(name);
      if (thing === now) return;
      slow = now ? 1 : 2.2;
      if (now && !still.matches) burst(...center, 34, radius * 0.45); // blow the old smoke away
      now = thing;
      aim = SHAPES[name].tint;
      if (sudden || still.matches || !tint) tint = [...aim];
      if (!still.matches && !thing.here) thing.shape.start?.();
      if (!sudden && !still.matches) return;
      for (const other of Object.values(made)) other.here = Number(other === now);
      if (still.matches) draw();
    },
  };
}

export function createBackground(canvas) {
  const scene = createScene(canvas);
  if (!scene) canvas.classList.add("still");
  const bar = document.querySelector(".bar");
  const about = document.getElementById("about");
  let wide = false;
  // Projects fill the whole width, so it goes quiet below the tabs there
  const quiet = () => canvas.style.setProperty("--quiet", wide ? `${bar.getBoundingClientRect().bottom}px` : "200vh");
  addEventListener("scroll", quiet, { passive: true });
  addEventListener("resize", quiet);
  return (name, { sudden, aside }) => {
    wide = aside;
    quiet();
    const shown = SHAPES[scene || name === "opening" ? name : "experience"]; // without a graphics card it’s a picture of that one
    about.querySelector("b").textContent = shown.name;
    about.querySelector("span").textContent = shown.says;
    if (!scene) return;
    const moved = scene.move(sudden);
    scene.show(name, sudden);
    document.documentElement.style.setProperty("--tint", `rgb(${SHAPES[name].tint.map((part) => Math.round(255 * (0.35 + 0.65 * part))).join(" ")})`);
    if (sudden) return;
    if (moved) return scene.ripple(...scene.center());
    const tab = document.querySelector("[role=tab][aria-selected=true]")?.getBoundingClientRect();
    if (tab) scene.ripple(tab.left + tab.width / 2, tab.top + tab.height / 2);
  };
}
