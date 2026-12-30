// Pick a job or project and the skills used there light up. Pick a skill and the
// places it was used light up, and show at the bottom so you can go to them.

import { go } from "./main.js";

const places = [...document.querySelectorAll(".place")];
const caps = [...document.querySelectorAll(".cap")];
const answer = document.getElementById("used");
const usedAt = (cap) => (cap.dataset.used ?? "").split(" ").filter(Boolean);
let chosen = null;

function light(from) {
  const place = from?.dataset.place;
  for (const cap of caps) {
    const on = place ? usedAt(cap).includes(place) : cap === from;
    cap.classList.toggle("on", on);
    cap.classList.toggle("off", Boolean(from) && !on);
  }
  for (const other of places) other.classList.toggle("on", place ? other === from : Boolean(from) && usedAt(from).includes(other.dataset.place));
}

export function pick(button) {
  chosen = button;
  for (const other of [...places, ...caps]) if (other.hasAttribute("aria-pressed")) other.setAttribute("aria-pressed", other === chosen);
  light(chosen);
  answer.hidden = !chosen;
  if (!chosen) return;
  if (chosen.matches(".cap")) chosen.scrollIntoView({ block: "center", behavior: "instant" });

  const name = Object.assign(document.createElement("b"), { textContent: (chosen.querySelector("span") ?? chosen).textContent.trim() });
  const from = chosen.dataset.place ? [chosen] : places.filter((place) => usedAt(chosen).includes(place.dataset.place));
  const many = caps.filter((cap) => usedAt(cap).includes(chosen.dataset.place)).length;
  const says = document.createElement("span");
  says.textContent = chosen.dataset.place ? `${many} ${many === 1 ? "skill" : "skills"}` : from.length ? "Used in" : "Not in anything on this page yet";
  answer.replaceChildren(name, says, ...from.map((place) => {
    const link = place.cloneNode(true);
    link.classList.remove("on");
    link.removeAttribute("aria-pressed");
    link.removeAttribute("data-place");
    if (chosen.dataset.place) link.append(" details");
    link.addEventListener("click", () => go(place.dataset.place));
    return link;
  }));
}

for (const button of document.querySelectorAll("button.place, button.cap")) {
  button.addEventListener("click", () => pick(chosen === button ? null : button));
  button.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") light(button); });
  button.addEventListener("pointerleave", () => light(chosen));
}
