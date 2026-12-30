// One live picture for each project. Each only runs while it's on screen.

import { listen } from "./prices.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const ease = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };
const FONT = "Geist, system-ui, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

// `make` gets a drawing context and the size, and returns what draws one frame
function picture(id, make, watch) {
  const canvas = document.getElementById(id);
  const ctx = canvas.getContext("2d");
  const view = { width: 0, height: 0, time: 0, step: 0, mouse: null };
  let draw = null;
  let seen = false;
  let last = 0;
  let stop = null;

  function paint() {
    const ratio = canvas.width / view.width;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    draw(view);
  }
  function frame(now) {
    if (!seen || still.matches) return;
    requestAnimationFrame(frame);
    if (now - last < 15 || !draw) return;
    view.step = Math.min(0.05, (now - last) / 1000);
    view.time += view.step;
    last = now;
    paint();
  }
  new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width) return;
    const ratio = Math.min(devicePixelRatio, 2);
    [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
    Object.assign(view, { width, height });
    draw = make(ctx, view);
    if (still.matches) view.time = 4;
    paint();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    if (seen === entry.isIntersecting) return;
    seen = entry.isIntersecting;
    if (seen) {
      last = performance.now();
      requestAnimationFrame(frame);
      stop = watch?.(() => { if (still.matches && draw) paint(); });
    } else stop?.();
  }).observe(canvas);
  const card = canvas.closest(".visual");
  card.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    view.mouse = [event.clientX - box.left, event.clientY - box.top];
    if (still.matches && draw) paint();
  });
  card.addEventListener("pointerleave", () => { view.mouse = null; });
}

/* ---- Deepsint: scattered accounts become one person's fingerprint ---- */

const HANDLES = ["night_owl", "pixelfox", "mathcat"];

picture("deepsint", (ctx, { width, height }) => {
  const [cx, cy, a, b] = [width / 2, height * 0.46, height * 0.33, height * 0.42];
  const gap = clamp(height / 205, 1.7, 2.3);
  const dots = [];
  for (let y = -b; y <= b; y += gap) {
    for (let x = -a; x <= a; x += gap) {
      const [u, v] = [x / a, y / b];
      const far = Math.hypot(u, v);
      if (far > 1) continue;
      // Ridges loop over a core below the middle, and run flatter underneath it
      const low = v - 0.12;
      const loop = Math.hypot(u * 1.15, low < 0 ? low * 0.8 : low * 0.42 + 0.0);
      const bend = 0.05 * Math.sin(u * 5 + v * 3) + 0.03 * Math.sin(v * 11 - u * 4);
      const ridge = Math.sin((loop + bend * 0.8) * 78);
      const broken = Math.sin(u * 23 + v * 31) * Math.sin(u * 17 - v * 13);
      if (ridge < 0.05 || broken > 0.88) continue;
      const group = Math.floor(Math.random() * 14);
      const turn = group * 2.4;
      const reach = Math.random() ** 0.6 * height * 0.1;
      const angle = Math.random() * Math.PI * 2;
      dots.push({
        x: cx + x, y: cy + y, v,
        fromX: width * (0.5 + 0.44 * Math.cos(turn) * (0.55 + (group % 3) * 0.22)) + Math.cos(angle) * reach,
        fromY: height * (0.46 + 0.38 * Math.sin(turn) * (0.6 + (group % 4) * 0.13)) + Math.sin(angle) * reach,
        wait: Math.random() * 0.45, light: (0.45 + ridge * 0.55) * (1 - far ** 6 * 0.7), swirl: Math.random() * 6.28,
      });
    }
  }
  const size = gap * 0.8;
  return ({ time, mouse }) => {
    const round = Math.floor(time / 9);
    const t = time % 9;
    const handle = HANDLES[round % HANDLES.length];
    const scan = cy - b * 1.1 + ((t - 3.4) / 2.6) * b * 2.2;
    for (const level of [0, 1, 2]) {
      ctx.fillStyle = ["rgb(150 160 180 / .5)", "rgb(226 232 243 / .85)", "#9db8ff"][level];
      for (const dot of dots) {
        const near = t > 3.4 && t < 6 && Math.abs(dot.y - scan) < 9;
        if ((near ? 2 : dot.light > 0.62 ? 1 : 0) !== level) continue;
        const home = ease((t - 1.5 - dot.wait) / 1.3) * (1 - ease((t - 7.4 - dot.wait) / 1.1));
        const drift = (1 - home) * 7;
        let x = dot.fromX + (dot.x - dot.fromX) * home + Math.sin(time * 0.9 + dot.swirl) * drift;
        let y = dot.fromY + (dot.y - dot.fromY) * home + Math.cos(time * 0.8 + dot.swirl) * drift;
        if (mouse) {
          const [dx, dy] = [x - mouse[0], y - mouse[1]];
          const push = 26 * Math.exp(-(dx * dx + dy * dy) / 2600);
          const long = Math.hypot(dx, dy) + 0.01;
          x += dx / long * push;
          y += dy / long * push;
        }
        ctx.fillRect(x, y, size, size);
      }
    }
    if (t > 3.4 && t < 6) {
      const beam = ctx.createLinearGradient(cx - a * 1.5, 0, cx + a * 1.5, 0);
      beam.addColorStop(0, "#7da2ff00"); beam.addColorStop(0.5, "#a9c1ff"); beam.addColorStop(1, "#7da2ff00");
      ctx.fillStyle = beam;
      ctx.fillRect(cx - a * 1.5, scan, a * 3, 1.5);
    }
    const small = width < 460 ? 13 : 15;
    ctx.font = `500 ${small}px ${MONO}`;
    ctx.textBaseline = "alphabetic";
    const typed = `@${handle.slice(0, Math.floor(clamp(t / 1.1) * handle.length))}`;
    ctx.fillStyle = "#f2f3f5";
    ctx.fillText(typed + (time % 1 < 0.5 ? "_" : ""), 20, height - 20);
    ctx.font = `500 ${small}px ${FONT}`;
    ctx.fillStyle = "#9ca2ad";
    ctx.textAlign = "right";
    ctx.fillText(t < 1.2 ? "" : t < 2.9 ? "Finding accounts" : t < 6 ? "Matching them up" : "Same person", width - 20, height - 20);
    ctx.textAlign = "left";
  };
});

/* ---- Crypto: the live order book, flowing away like a landscape ---- */

const NEEDED = ((1 + 0.008) / (1 - 0.009) - 1) * 100; // buying on Kraken, then selling on Coinbase
const ACROSS = 120;
const BACK = 46;
let market = null;
const land = [];
let level = new Float32Array(ACROSS);

function survey({ bids, asks }) {
  const row = new Float32Array(ACROSS);
  const middle = (bids[0][0] + asks[0][0]) / 2;
  const reach = Math.max(middle - bids[Math.floor(bids.length * 0.8)][0], asks[Math.floor(asks.length * 0.8)][0] - middle);
  for (const [side, way] of [[bids, -1], [asks, 1]]) {
    let sum = 0;
    for (const [price, amount] of side) {
      sum += amount;
      const at = ACROSS / 2 + way * (1.5 + Math.abs(price - middle) / reach * (ACROSS / 2 - 2));
      for (let i = Math.max(0, Math.round(at) - 5); i <= Math.min(ACROSS - 1, Math.round(at) + 5); i++) {
        row[i] += Math.log1p(amount * 5) * Math.exp(-((i - at) ** 2) / 2.4) + sum * 0.004;
      }
    }
  }
  // The tallest pile sets the scale
  const most = Math.max(...row);
  return row.map((value) => (value / most) ** 0.85 * 3.4);
}

picture("orderbook", (ctx, { width, height }) => {
  let wait = 0;
  let moved = 0;
  const colors = ctx.createLinearGradient(0, 0, width, 0);
  for (const [at, color] of [[0, "#1c8f66"], [0.3, "#43e8a8"], [0.485, "#b8ffe2"], [0.515, "#ffd0d8"], [0.7, "#ff5f7e"], [1, "#a52a45"]]) colors.addColorStop(at, color);
  const dollars = (price) => price.toLocaleString("en-US", { style: "currency", currency: "USD" });
  return ({ step, time }) => {
    if (market?.book) {
      const goal = survey(market.book);
      if (!land.length) {
        level = goal;
        for (let i = 0; i < BACK; i++) land.push(goal);
      }
      level = level.map((value, i) => value + (goal[i] - value) * Math.min(1, step * 7));
      wait += step;
      if (wait > 0.13) {
        wait = 0;
        land.unshift(Float32Array.from(level));
        land.length = BACK;
      }
      moved = wait / 0.13;
      land[0] = level;
    }
    ctx.lineJoin = "round";
    for (let r = land.length - 1; r >= 0; r--) {
      const deep = clamp((r + (r ? moved : 0)) / BACK);
      const close = (1 - deep) ** 1.7;
      const base = height * (0.42 + close * 0.42);
      const wide = width * (0.62 + close * 0.5);
      const left = (width - wide) / 2;
      const tall = height * (0.035 + close * 0.085);
      ctx.beginPath();
      ctx.moveTo(left, base + 40);
      for (let i = 0; i < ACROSS; i++) ctx.lineTo(left + i / (ACROSS - 1) * wide, base - land[r][i] * tall);
      ctx.lineTo(left + wide, base + 40);
      ctx.fillStyle = "#0b0d11";
      ctx.globalAlpha = 1;
      ctx.fill();
      ctx.strokeStyle = colors;
      ctx.globalAlpha = r ? 0.1 + close * 0.6 : 1;
      ctx.lineWidth = r ? 1 : 2.2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const shade = ctx.createLinearGradient(0, height * 0.74, 0, height);
    shade.addColorStop(0, "#0b0d1100"); shade.addColorStop(0.55, "#0b0d11");
    ctx.fillStyle = shade;
    ctx.fillRect(0, height * 0.74, width, height * 0.26);

    const [small, big] = width < 460 ? [12, 19] : [14, 27];
    const line = (text, x, y, size, color, weight = 500, align = "left") => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(text, x, y);
      ctx.textAlign = "left";
    };
    if (!market?.kraken || !market?.coinbase) {
      line(market?.failed ? "Live prices aren't loading right now" : "Connecting to Kraken and Coinbase", 20, height - 20, small, "#9ca2ad");
      return;
    }
    const { kraken, coinbase } = market;
    line("Kraken", 20, 18 + small, small, "#9ca2ad");
    line(dollars(kraken.bid), 20, 24 + small + big, big, "#f2f3f5", 600);
    line("Coinbase", width - 20, 18 + small, small, "#9ca2ad", 500, "right");
    line(dollars(coinbase.bid), width - 20, 24 + small + big, big, "#f2f3f5", 600, "right");
    const gap = Math.max(coinbase.bid / kraken.ask, kraken.bid / coinbase.ask) * 100 - 100;
    if (market.saved) line(`${gap.toFixed(3)}% gap on ${market.saved}`, 20, height - 20, small, "#f2f3f5", 600);
    else {
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 4);
      ctx.fillStyle = "#43e8a8";
      ctx.beginPath(); ctx.arc(25, height - 25, 4, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      line(`Live bitcoin gap ${gap.toFixed(3)}%`, 38, height - 20, small, "#f2f3f5", 600);
    }
    line(`${NEEDED.toFixed(2)}% beats the fees`, width - 20, height - 20, small, "#9ca2ad", 500, "right");
  };
}, (changed) => listen((news) => { market = news; changed(); }));

/* ---- Vision model: a web page, and the code it turns into ---- */

const CODE = `<!doctype html> <html lang="en"> <head> <title>Out There</title> <link rel="stylesheet" href="style.css"> </head> <body> <nav class="top"> <a class="logo" href="/">Out There</a> <a href="/trips">Trips</a> <a href="/guides">Guides</a> <a class="button" href="/join">Join</a> </nav> <main class="hero"> <img class="sun" src="sun.svg" alt=""> <h1>Go somewhere quiet.</h1> <p>Small trips to big places.</p> <a class="button big" href="/trips">Find a trip</a> </main> <section class="cards"> <article> <h2>Fjords</h2> <p>5 days</p> </article> <article> <h2>Dunes</h2> <p>4 days</p> </article> </section> <style> .hero { display: grid; place-items: center; min-height: 90vh; background: linear-gradient(#1b1464, #c2418c, #ffb36b); } .sun { width: 9rem; filter: drop-shadow(0 0 4rem #ffd9a0); } h1 { font-size: 5rem; letter-spacing: -.05em; } .button { padding: .7rem 1.4rem; border-radius: 99px; background: #fff; } </style> </body> </html> `;

function webPage(width, height) {
  const canvas = new OffscreenCanvas(Math.round(width * 2), Math.round(height * 2));
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  for (const [at, color] of [[0, "#15104f"], [0.35, "#5b2a9d"], [0.6, "#d14b8f"], [0.78, "#ff9a6b"], [1, "#ffcf8a"]]) sky.addColorStop(at, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const sun = [width * 0.68, height * 0.56, height * 0.17];
  const glow = ctx.createRadialGradient(sun[0], sun[1], sun[2] * 0.6, sun[0], sun[1], sun[2] * 3.2);
  glow.addColorStop(0, "#fff0c8cc"); glow.addColorStop(1, "#ffb36b00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#fff4d6";
  ctx.beginPath(); ctx.arc(...sun, 0, 7); ctx.fill();
  for (const [base, tall, color, seed] of [[0.7, 0.16, "#8a2f86", 1], [0.8, 0.15, "#521f6d", 4], [0.92, 0.13, "#230f45", 9]]) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 3) {
      const u = x / width * 7 + seed;
      ctx.lineTo(x, height * (base - tall * (0.5 * Math.abs(Math.sin(u)) + 0.32 * Math.abs(Math.sin(u * 2.3 + 1)) + 0.12 * Math.sin(u * 6))));
    }
    ctx.lineTo(width, height); ctx.fill();
  }
  const unit = height / 100;
  ctx.fillStyle = "#fff";
  ctx.font = `650 ${unit * 4.4}px ${FONT}`;
  ctx.fillText("Out There", unit * 7, unit * 10);
  ctx.font = `500 ${unit * 3.6}px ${FONT}`;
  ctx.fillText("Trips", width - unit * 52, unit * 10);
  ctx.fillText("Guides", width - unit * 38, unit * 10);
  const pill = (x, y, w, h, back, text, front, size) => {
    ctx.fillStyle = back;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = front;
    ctx.font = `600 ${size}px ${FONT}`;
    ctx.textAlign = "center"; ctx.fillText(text, x + w / 2, y + h / 2 + size * 0.35); ctx.textAlign = "left";
  };
  pill(width - unit * 21, unit * 4.8, unit * 14, unit * 7.6, "#ffffff2e", "Join", "#fff", unit * 3.6);
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${unit * 14}px ${FONT}`;
  ctx.letterSpacing = `${-unit * 0.7}px`;
  ctx.fillText("Go somewhere", unit * 7, unit * 36);
  ctx.fillText("quiet.", unit * 7, unit * 49);
  ctx.letterSpacing = "0px";
  ctx.font = `450 ${unit * 4.4}px ${FONT}`;
  ctx.fillText("Small trips to big places.", unit * 7.4, unit * 58);
  pill(unit * 7, unit * 64, unit * 33, unit * 10.5, "#fff", "Find a trip", "#2a1150", unit * 4.4);
  return canvas;
}

picture("vision", (ctx, { width, height }) => {
  const page = webPage(width, height);
  const size = clamp(height / 34, 9, 13);
  const row = size * 1.36;
  ctx.font = `500 ${size}px ${MONO}`;
  const letter = ctx.measureText("m").width;
  const columns = Math.ceil(width / letter);
  const code = new OffscreenCanvas(page.width, page.height);
  const pen = code.getContext("2d");
  pen.scale(2, 2);
  pen.font = `600 ${size}px ${MONO}`;
  for (let r = 0; r * row < height; r++) {
    pen.fillText(Array.from({ length: columns }, (_, i) => CODE[(r * columns + i) % CODE.length]).join(""), 0, (r + 0.8) * row);
  }
  pen.globalCompositeOperation = "source-in";
  pen.filter = "brightness(1.55) saturate(1.15)";
  pen.drawImage(page, 0, 0, width, height);
  let beam = width * 0.5;
  return ({ time, step, mouse }) => {
    const goal = mouse ? mouse[0] : width * (0.5 + 0.4 * Math.sin(time * 0.55));
    beam = still.matches ? goal : beam + (goal - beam) * Math.min(1, step * 9);
    ctx.drawImage(page, 0, 0, width, height);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, beam, height); ctx.clip();
    ctx.fillStyle = "#07080b";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(code, 0, 0, width, height);
    // Letters still settling, just behind the beam
    ctx.font = `600 ${size}px ${MONO}`;
    const first = Math.floor(beam / letter);
    for (let r = 0; r * row < height; r++) {
      const many = 1 + Math.floor(Math.random() * 4);
      ctx.fillStyle = "#07080b";
      ctx.fillRect((first - many) * letter, r * row, many * letter + letter, row);
      ctx.fillStyle = "#fff";
      ctx.fillText(Array.from({ length: many + 1 }, () => "<>/=\"{}#;:"[Math.floor(Math.random() * 10)]).join(""), (first - many) * letter, (r + 0.8) * row);
    }
    ctx.restore();
    const glow = ctx.createLinearGradient(beam - 50, 0, beam + 50, 0);
    glow.addColorStop(0, "#fff0"); glow.addColorStop(0.5, "#ffffff59"); glow.addColorStop(1, "#fff0");
    ctx.fillStyle = glow;
    ctx.fillRect(beam - 50, 0, 100, height);
    ctx.fillStyle = "#fff";
    ctx.fillRect(beam - 1, 0, 2, height);
  };
});

/* ---- whoami: noise to everyone, a chat to whoever holds the link ---- */

const CHAT = [[0, "you up?"], [1, "yeah what's good"], [0, "nobody can read this right"], [1, "not even the server"], [0, "good. room's gone in 1 h"]];

picture("whoami", (ctx, { width, height }) => {
  const size = clamp(height / 24, 10, 14);
  ctx.font = `500 ${size}px ${MONO}`;
  const [letter, row] = [ctx.measureText("m").width * 1.12, size * 1.5];
  const [columns, rows] = [Math.ceil(width / letter), Math.ceil(height / row)];
  const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/=";
  const any = () => LETTERS[Math.floor(Math.random() * LETTERS.length)];
  const noise = Array.from({ length: rows }, () => Array.from({ length: columns }, any));
  const chat = new OffscreenCanvas(Math.round(width * 2), Math.round(height * 2));
  const pen = chat.getContext("2d");
  pen.scale(2, 2);
  pen.fillStyle = "#0b0d11";
  pen.fillRect(0, 0, width, height);
  const tall = height / 6.2;
  const words = clamp(tall * 0.36, 12, 19);
  pen.font = `500 ${words}px ${FONT}`;
  CHAT.forEach(([mine, text], i) => {
    const wide = pen.measureText(text).width + words * 1.9;
    const x = mine ? width - wide - width * 0.07 : width * 0.07;
    const y = height * 0.07 + i * tall * 1.06;
    pen.fillStyle = mine ? "#f2f3f5" : "#272c36";
    pen.beginPath(); pen.roundRect(x, y, wide, tall * 0.8, tall * 0.3); pen.fill();
    pen.fillStyle = mine ? "#0b0d11" : "#f2f3f5";
    pen.fillText(text, x + words * 0.95, y + tall * 0.4 + words * 0.35);
  });
  const lens = new OffscreenCanvas(chat.width, chat.height);
  const glass = lens.getContext("2d");
  const around = height * 0.42;
  let at = [width * 0.35, height * 0.4];
  return ({ time, step, mouse }) => {
    const goal = mouse ?? [width * (0.5 + 0.3 * Math.sin(time * 0.6)), height * (0.48 + 0.24 * Math.sin(time * 0.95))];
    at = at.map((value, i) => still.matches ? goal[i] : value + (goal[i] - value) * Math.min(1, step * 8));
    for (let i = 0; i < rows * columns * 0.02; i++) noise[Math.floor(Math.random() * rows)][Math.floor(Math.random() * columns)] = any();
    ctx.font = `500 ${size}px ${MONO}`;
    ctx.fillStyle = "#4a5160";
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) ctx.fillText(noise[r][c], c * letter, (r + 0.8) * row);
    glass.setTransform(1, 0, 0, 1, 0, 0);
    glass.globalCompositeOperation = "copy";
    glass.drawImage(chat, 0, 0);
    glass.setTransform(2, 0, 0, 2, 0, 0);
    glass.globalCompositeOperation = "destination-in";
    const hole = glass.createRadialGradient(...at, around * 0.86, ...at, around);
    hole.addColorStop(0, "#000"); hole.addColorStop(1, "#0000");
    glass.fillStyle = hole;
    glass.fillRect(0, 0, width, height);
    ctx.drawImage(lens, 0, 0, width, height);
    ctx.strokeStyle = "#ffffff30";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(...at, around * 0.95, 0, 7); ctx.stroke();
  };
});

/* ---- StockFolio: you against the market ---- */

picture("stockfolio", (ctx, { width, height }) => {
  const LONG = 150;
  let lines, began;
  const walk = (drift, shake) => {
    let value = 0;
    let pace = 0;
    return Array.from({ length: LONG }, (_, i) => { if (i) { pace = pace * 0.86 + (Math.random() - 0.5) * shake; value += drift + pace; } return value; });
  };
  const start = (time) => {
    const market = walk(0.05, 0.34);
    const own = walk(0.045, 0.6);
    lines = [market.map((value) => value), own.map((value, i) => value + market[i] * 0.7)];
    began = time;
  };
  start(0);
  return ({ time, mouse }) => {
    if (time - began > 9) start(time);
    const shown = still.matches ? LONG - 1 : Math.min(LONG - 1, (time - began) / 5.5 * LONG);
    const all = lines.flat();
    const [low, high] = [Math.min(...all) - 1, Math.max(...all) + 1];
    const x = (i) => i / (LONG - 1) * width * 0.94;
    const y = (value) => height * (0.86 - (value - low) / (high - low) * 0.52);
    const at = mouse ? clamp(mouse[0] / (width * 0.94)) * (LONG - 1) : shown;
    const spot = Math.min(shown, at);
    const read = (line) => { const i = Math.floor(spot); return line[i] + ((line[i + 1] ?? line[i]) - line[i]) * (spot - i); };
    const [market, own] = lines.map(read);
    const color = own >= market ? "#3fe39b" : "#ff6680";
    ctx.strokeStyle = "#ffffff0d";
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, height * i / 6); ctx.lineTo(width, height * i / 6); ctx.stroke(); }
    const trace = (line) => {
      ctx.beginPath();
      for (let i = 0; i <= Math.floor(shown); i++) ctx.lineTo(x(i), y(line[i]));
      const i = Math.floor(shown);
      if (line[i + 1] !== undefined) ctx.lineTo(x(shown), y(line[i] + (line[i + 1] - line[i]) * (shown - i)));
    };
    trace(lines[1]);
    ctx.lineTo(x(shown), height); ctx.lineTo(0, height);
    const fill = ctx.createLinearGradient(0, height * 0.3, 0, height);
    fill.addColorStop(0, `${color}66`); fill.addColorStop(1, `${color}00`);
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineJoin = "round";
    trace(lines[0]); ctx.strokeStyle = "#7d8594"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.shadowColor = color; ctx.shadowBlur = 16;
    trace(lines[1]); ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.shadowBlur = 0;
    if (mouse) { ctx.fillStyle = "#ffffff40"; ctx.fillRect(x(spot), 0, 1, height); }
    for (const [value, tint] of [[market, "#aab1be"], [own, color]]) {
      ctx.fillStyle = tint;
      ctx.beginPath(); ctx.arc(x(spot), y(value), 4.5, 0, 7); ctx.fill();
    }
    const show = (value) => `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(1)}%`;
    const [small, big] = width < 460 ? [12, 21] : [14, 30];
    for (const [name, value, tint, left] of [["You", own, color, 20], ["S&P 500", market, "#aab1be", 20 + big * 4.6]]) {
      ctx.fillStyle = "#9ca2ad"; ctx.font = `500 ${small}px ${FONT}`; ctx.fillText(name, left, 18 + small);
      ctx.fillStyle = tint; ctx.font = `650 ${big}px ${FONT}`; ctx.fillText(show(value), left, 23 + small + big);
    }
  };
});

/* ---- Ridgeline: the week as mountains, with a sun you can move ---- */

picture("ridgeline", (ctx, { width, height }) => {
  let sun = [width * 0.7, height * 0.3];
  const RIDGES = 7;
  const hill = (r, u) => 0.42 * Math.sin(u * 2.1 + r * 1.9) + 0.3 * Math.sin(u * 4.3 + r * 3.1) + 0.13 * Math.sin(u * 9.7 + r * 5.3) + 0.05 * Math.sin(u * 23 + r);
  const drops = Array.from({ length: 70 }, () => [Math.random(), Math.random(), 0.6 + Math.random() * 0.6]);
  return ({ time, step, mouse }) => {
    const goal = mouse ? [mouse[0], Math.min(mouse[1], height * 0.55)] : [width * (0.62 + 0.24 * Math.sin(time * 0.25)), height * (0.3 + 0.1 * Math.cos(time * 0.25))];
    sun = sun.map((value, i) => still.matches ? goal[i] : value + (goal[i] - value) * Math.min(1, step * 5));
    const up = 1 - sun[1] / (height * 0.55);
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, `hsl(${222 - up * 14} 55% ${11 + up * 13}%)`);
    sky.addColorStop(0.62, `hsl(${262 - up * 58} ${46 + up * 6}% ${34 + up * 17}%)`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(...sun, 0, ...sun, height * 0.75);
    glow.addColorStop(0, "#ffe9b0"); glow.addColorStop(0.09, "#ffe0a3cc"); glow.addColorStop(0.3, "#ffb98a3d"); glow.addColorStop(1, "#ffb98a00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(...sun, height * 0.066, 0, 7); ctx.fill();
    const lean = (sun[0] / width - 0.5) * 2;
    for (let r = 0; r < RIDGES; r++) {
      const close = r / (RIDGES - 1);
      const base = height * (0.5 + close * 0.44);
      const top = [];
      for (let x = 0; x <= width + 4; x += 4) top.push([x, base - hill(r, x / width * (3.4 - close) + time * (0.02 + close * 0.05) - lean * close * 0.35) * height * (0.09 + close * 0.05)]);
      ctx.beginPath(); ctx.moveTo(0, height);
      for (const point of top) ctx.lineTo(...point);
      ctx.lineTo(width, height);
      ctx.fillStyle = `hsl(${218 + close * 12} ${40 - close * 6}% ${31 - close * 26 + up * 8 * (1 - close)}%)`;
      ctx.fill();
      // The side facing the sun catches it
      const lit = ctx.createLinearGradient(sun[0] - width * 0.45, 0, sun[0] + width * 0.45, 0);
      lit.addColorStop(0, "#ffd79a00"); lit.addColorStop(0.5, `rgb(255 219 160 / ${0.95 - close * 0.45})`); lit.addColorStop(1, "#ffd79a00");
      ctx.beginPath();
      for (const point of top) ctx.lineTo(...point);
      ctx.strokeStyle = lit; ctx.lineWidth = 1.6; ctx.stroke();
      if (r === 2 || r === 4) {
        ctx.strokeStyle = "#cfe3ff59"; ctx.lineWidth = 1;
        for (const [u, v, speed] of drops) {
          const x = (u * 0.34 + (r === 2 ? 0.06 : 0.6)) * width;
          const fall = (v + time * speed) % 1;
          ctx.beginPath(); ctx.moveTo(x, base - height * 0.17 + fall * height * 0.17); ctx.lineTo(x - 2, base - height * 0.17 + fall * height * 0.17 + 8); ctx.stroke();
        }
      }
    }
  };
});

/* ---- DarkOS: the screen leans toward the cursor ---- */

const screen = document.querySelector(".crt");
screen.closest(".visual").addEventListener("pointermove", (event) => {
  const box = event.currentTarget.getBoundingClientRect();
  screen.style.setProperty("--x", (event.clientX - box.left) / box.width * 2 - 1);
  screen.style.setProperty("--y", (event.clientY - box.top) / box.height * 2 - 1);
});
screen.closest(".visual").addEventListener("pointerleave", () => { for (const name of ["--x", "--y"]) screen.style.removeProperty(name); });
