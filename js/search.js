// Search everything on the page: jobs, projects, skills, links and the math behind it.
// Open it with the button, with / or with Ctrl K.

import { copyEmail, go } from "./main.js";
import { SHAPES } from "./shapes.js";
import { pick } from "./skills.js";

const get = (id) => document.getElementById(id);
const [dialog, box, list] = [get("search"), get("search-box"), get("search-results")];
const words = (element) => element.textContent.replace(/\s+/g, " ").trim();
const tabName = (element) => words(get(element.closest("[role=tabpanel]").getAttribute("aria-labelledby")));

/* ---- Everything there is to find ---- */

const short = { js: "javascript", ts: "typescript", py: "python", cpp: "c++", postgres: "postgresql", ml: "vision model", os: "operating system", cv: "resume", contact: "email" };
const kinds = { Experience: "Job", Projects: "Project", Extracurriculars: "Extracurricular", Education: "Education" };
const things = [
  { name: "Resume", kind: "PDF", lines: ["Open my resume, built with LaTeX"], open: () => { location.href = "resume.pdf"; } },
  ...[...document.querySelectorAll("[data-item]")].map((item) => ({
    name: words(item.querySelector("h3")),
    kind: kinds[tabName(item)],
    lines: [...item.querySelectorAll("p:not(.go, .when), .points li"), ...item.querySelectorAll(".tags")].map((line) => (line.matches(".tags") ? [...line.children].map(words).join(", ") : words(line))),
    open: () => go(item.dataset.item),
  })),
  ...[...document.querySelectorAll(".cap")].map((cap) => ({
    name: words(cap.querySelector("span")),
    kind: "Skill",
    lines: [cap.dataset.used ? `Used in ${cap.dataset.used.split(" ").map((place) => words(document.querySelector(`[data-place="${place}"]`))).join(", ")}` : ""],
    open: () => { go("skills"); pick(cap); },
  })),
  ...[...document.querySelectorAll("#links a:not(.button, [href^=mailto])")].map((link) => ({ name: words(link), kind: "Link", lines: [link.href.replace(/^https:\/\/(www\.)?|\/$/g, "")], open: () => { location.href = link.href; } })),
  { name: "Copy my email", kind: "Contact", lines: [words(get("email"))], open: copyEmail },
  ...Object.entries(SHAPES).map(([tab, { name, says }]) => ({ name, kind: "Math", lines: [says], open: () => { if (tab === "opening") document.querySelector("h1 a").click(); else go(tab), scrollTo(0, 0); } })),
];

// Every word has to be somewhere. A match in the name counts for more, and at its start for even more.
function find(text) {
  const terms = text.toLowerCase().split(/\s+/).filter(Boolean).map((term) => short[term] ?? term);
  if (!terms.length) return things.filter(({ kind }) => ["PDF", "Project", "Job", "Contact"].includes(kind)).map((thing) => ({ thing, line: thing.lines[0], terms }));
  const starts = (where, term) => where.startsWith(term) || where.includes(` ${term}`);
  return things.flatMap((thing) => {
    const name = thing.name.toLowerCase();
    let score = 0;
    for (const term of terms) {
      const line = thing.lines.some((each) => starts(each.toLowerCase(), term)) ? 2 : term.length > 2 && thing.lines.some((each) => each.toLowerCase().includes(term)) ? 1 : 0;
      const best = name === term ? 9 : name.startsWith(term) ? 7 : starts(name, term) ? 5 : term.length > 2 && name.includes(term) ? 3 : line;
      if (!best) return [];
      score += best;
    }
    const line = thing.lines.find((each) => terms.some((term) => starts(each.toLowerCase(), term))) ?? thing.lines.find((each) => terms.some((term) => each.toLowerCase().includes(term))) ?? thing.lines[0];
    return [{ thing, line, terms, score }];
  }).sort((a, b) => b.score - a.score);
}

/* ---- Showing it ---- */

let results = [];
let chosen = 0;

function marked(text, terms) {
  const parts = document.createDocumentFragment();
  const all = terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  for (const [i, part] of (all.length ? text.split(new RegExp(`(${all.join("|")})`, "gi")) : [text]).entries()) {
    parts.append(i % 2 ? Object.assign(document.createElement("mark"), { textContent: part }) : part);
  }
  return parts;
}
function choose(i) {
  chosen = i;
  [...list.children].forEach((row, k) => row.setAttribute("aria-selected", k === chosen));
  const row = list.children[chosen];
  if (row?.id) box.setAttribute("aria-activedescendant", row.id);
  else box.removeAttribute("aria-activedescendant");
  row?.scrollIntoView({ block: "nearest" });
}
function show() {
  results = find(box.value).slice(0, 12);
  list.replaceChildren(...results.map(({ thing, line, terms }, i) => {
    const row = Object.assign(document.createElement("li"), { id: `result-${i}`, role: "option" });
    const [name, kind, says] = ["b", "span", "p"].map((tag) => document.createElement(tag));
    name.append(marked(thing.name, terms));
    kind.textContent = thing.kind;
    says.append(marked(line ?? "", terms));
    row.append(name, kind, says);
    row.addEventListener("click", () => use(i));
    row.addEventListener("pointermove", () => { if (chosen !== i) choose(i); });
    return row;
  }));
  get("search-none").hidden = results.length > 0;
  get("search-none").textContent = `Nothing here matches “${box.value.trim()}”.`;
  choose(0);
}
function use(i) {
  const result = results[i];
  if (!result) return;
  dialog.close();
  result.thing.open();
}
function start() {
  if (document.querySelector("dialog[open]")) return;
  box.value = "";
  dialog.showModal();
  show();
}

get("find").addEventListener("click", start);
box.addEventListener("input", show);
box.addEventListener("keydown", (event) => {
  const to = { ArrowDown: chosen + 1, ArrowUp: chosen - 1 }[event.key];
  if (event.key === "Enter") use(chosen);
  else if (to !== undefined && results.length) choose((to + results.length) % results.length);
  else return;
  event.preventDefault();
});
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
addEventListener("keydown", (event) => {
  const typing = event.target.closest?.("input, textarea, [contenteditable]");
  const shortcut = (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) || (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey));
  if (!shortcut) return;
  event.preventDefault();
  start();
});
