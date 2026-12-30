// The opening, the tabs, jumping to one thing on them, and running a project over the page.

import { createBackground } from "./background.js";

const get = (id) => document.getElementById(id);
const showShape = createBackground(get("background"));

/* ---- Tabs ---- */

const tabs = [...document.querySelectorAll("[role=tab]")];
const bar = document.querySelector(".bar");
const title = document.title;
const root = document.documentElement; // has the class “opening” while that’s what is showing
const opening = () => root.classList.contains("opening");
const still = matchMedia("(prefers-reduced-motion: reduce)");

// Shows a tab, or none of them on the opening
function open(tab, { sudden = false, scroll = false } = {}) {
  for (const other of tabs) {
    other.setAttribute("aria-selected", other === tab);
    other.tabIndex = other === (tab ?? tabs[0]) ? 0 : -1;
    get(other.getAttribute("aria-controls")).hidden = other !== (tab ?? tabs[0]);
  }
  document.title = tab ? `${tab.textContent} | ${title}` : title;
  showShape(tab ? tab.id.slice(4) : "opening", { sudden, aside: tab?.id === "tab-projects" });
  if (!tab) return;
  // On a phone, bring the tab into the row
  tab.parentElement.scrollTo({ left: tab.offsetLeft - 60, behavior: sudden ? "instant" : "smooth" });
  // Further down the page, start the new tab from its top
  const top = bar.parentElement.getBoundingClientRect().top + scrollY + bar.previousElementSibling.offsetHeight;
  if (scroll && scrollY > top) scrollTo({ top, behavior: "instant" });
}

// Goes to a tab, or to one job or project on it: saiskh.vercel.app/#deepsint works too
export function go(name, how) {
  const leaving = opening();
  if (named() !== name) history[leaving ? "pushState" : "replaceState"](null, "", `#${name}`); // so Back returns to the opening
  const item = document.querySelector(`[data-item="${CSS.escape(name)}"]`);
  const tab = tabs.find((tab) => tab.hash === `#${name}`) ?? tabs.find((tab) => item && get(tab.getAttribute("aria-controls")).contains(item)) ?? tabs[0];
  if (leaving) leave(tab, item);
  else open(tab, how);
  if (!item) return;
  item.scrollIntoView({ block: "start", behavior: "instant" });
  item.classList.remove("found");
  void item.offsetWidth; // or the same glow wouldn't play twice in a row
  item.classList.add("found");
}
const named = () => decodeURIComponent(location.hash.slice(1));

for (const tab of tabs) {
  tab.addEventListener("click", (event) => {
    event.preventDefault();
    go(tab.hash.slice(1), { scroll: true });
  });
  tab.addEventListener("keydown", (event) => {
    const to = { ArrowRight: tabs.indexOf(tab) + 1, ArrowLeft: tabs.indexOf(tab) - 1, Home: 0, End: -1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = tabs.at(to % tabs.length);
    next.focus();
    next.click();
  });
}

/* ---- The opening ---- */

// Changes the page, then slides everything from where it was to where it ended up
function rearrange(change) {
  const things = [...document.querySelectorAll("h1 span, .lead li, #links, .bar, #about")];
  const before = things.map((thing) => thing.getBoundingClientRect());
  for (const thing of things) thing.getAnimations().forEach((motion) => motion.cancel());
  change();
  if (still.matches) return;
  const after = things.map((thing) => thing.getBoundingClientRect());
  things.forEach((thing, i) => {
    const [was, is] = [before[i], after[i]];
    if (!is.width) return;
    const size = thing.matches("h1 span") ? was.height / is.height : 1;
    const slide = { transformOrigin: ["0 0", "0 0"], transform: [`translate(${was.x - is.x}px, ${was.y - is.y}px) scale(${size})`, "none"] };
    if (was.width) thing.animate(slide, { duration: 1000, easing: "cubic-bezier(.2, .8, .2, 1)" });
    else thing.animate({ opacity: [0, 1] }, { duration: 500, delay: 550, easing: "ease-out", fill: "backwards" }); // new here, so it waits for the rest to pass
  });
}

function leave(tab, sudden) {
  const change = () => {
    root.classList.remove("opening", "arriving");
    open(tab);
  };
  setTimeout(() => { if (!opening()) removeEventListener("wheel", scrolledIn); }, 900); // or the same flick would keep going down the page
  if (sudden) return change();
  rearrange(change);
  if (!still.matches) get(tab.getAttribute("aria-controls")).animate({ opacity: [0, 1], translate: ["0 3rem", "0 0"] }, { duration: 900, delay: 200, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" });
}

function start() {
  addEventListener("wheel", scrolledIn, { passive: false });
  if (opening()) return open(null);
  rearrange(() => {
    root.classList.add("opening");
    scrollTo({ top: 0, behavior: "instant" });
    open(null);
  });
}

// Scrolling, swiping up and the down keys all lead in, once there's no more of the opening to scroll
const canEnter = () => opening() && !document.querySelector("dialog[open]") && scrollY + innerHeight >= root.scrollHeight - 2;
function scrolledIn(event) {
  if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || document.querySelector("dialog[open]")) return;
  if (opening() && !canEnter()) return;
  event.preventDefault();
  if (opening() && event.deltaY > 0) go("experience");
}
let finger = null;
addEventListener("touchstart", (event) => { finger = canEnter() ? event.touches[0] : null; }, { passive: true });
addEventListener("touchmove", (event) => {
  if (!finger) return;
  const up = finger.clientY - event.touches[0].clientY;
  if (up < 40 || up < Math.abs(finger.clientX - event.touches[0].clientX)) return;
  finger = null;
  go("experience");
}, { passive: true });
addEventListener("keydown", (event) => {
  if (!["ArrowDown", "PageDown", " "].includes(event.key) || event.target !== document.body || !canEnter()) return;
  event.preventDefault();
  go("experience");
});

// My name leads back to it
document.querySelector("h1 a").addEventListener("click", (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  if (opening()) return;
  history.pushState(null, "", location.pathname);
  start();
});
addEventListener("hashchange", () => (named() ? go(named()) : start()));
if (named()) go(named(), { sudden: true });
else start();

// The bar only needs a back once words slide under it
new IntersectionObserver(([entry]) => bar.classList.toggle("stuck", !entry.isIntersecting)).observe(get("links"));

/* ---- Running a project ---- */

const runner = get("runner");
for (const button of document.querySelectorAll("[data-run]")) {
  button.addEventListener("click", () => {
    const frame = document.createElement("iframe"); // a new one each time, to leave the Back button alone
    frame.allow = "clipboard-write"; // for whoami’s invite links
    frame.src = button.dataset.run;
    frame.title = `${button.dataset.name}, running`;
    get("runner-name").textContent = button.dataset.name;
    get("runner-open").href = button.dataset.run;
    get("stage").replaceChildren(frame);
    runner.showModal();
  });
}
get("runner-close").addEventListener("click", () => runner.close());
runner.addEventListener("click", (event) => { if (event.target === runner) runner.close(); });
runner.addEventListener("close", () => get("stage").replaceChildren());

/* ---- Copying my email ---- */

export async function copyEmail() {
  const button = get("copy");
  try {
    await navigator.clipboard.writeText(get("email").textContent);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Select it to copy";
  }
  setTimeout(() => { button.textContent = "Copy"; }, 2000);
}
get("copy").addEventListener("click", copyEmail);
