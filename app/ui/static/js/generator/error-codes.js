/* What the error codes in Error / Log Info and Problem /
   Request mean.

   The code tables come from Planmeca Service Reference's data (the Planmeca
   technical guide and the units' technical manuals), read out by the server
   at /api/reference/codes. A code means different things on different units
   (H194 is "X-ray connection not established!" on a ProMax, "CPU connection
   not established." on a Viso), so the Device Type boxes choose the table;
   with no unit known, every unit that has the code is listed.

   Each field has its own box under it. A code typed in both is listed once,
   under the first field that has it.

   Nothing is written into the note by itself. "Add meaning" puts the meaning
   after the code in Error / Log Info, and a short form of it in Problem /
   Request ("H194: X-ray connection not established"), which the case title
   is made from. Each is only added where it isn't already, so clicking
   again, or adding a meaning typed out by hand, never doubles it. "Open
   manual" opens the manual at its page, in place of the note preview. */

import { $, escapeHtml, escapeRe, fireInput } from "../core/dom.js";
import { api } from "../core/api.js";
import { extraDevices } from "./devices.js";
import { openManual } from "./side-panel.js";

// The fields looked at, in the order they are on the form.
const FIELDS = ["errorInfo", "problem"];

// The shapes the units' codes take: ProMax and Viso E123 / H123, Viso's
// Device Tool DT123-4567, ProOne E12-345 / H12-345, ProX E.12 (shown on the
// unit as Er.12).
const CODE_RE = /\b(DT\d{3}-\d{4}|[EH]\d{2}-\d{3}|[EH]\d{3})\b|\bEr?\.\s?(\d{2})\b/gi;

// Device Type text -> the unit's key in the tables.
const UNIT_MATCH = [
  ["viso", /viso/i],
  ["proone", /pro\s*one/i],
  ["prox", /pro\s*x\b/i],
  ["promax", /pro\s*max/i],
];

let units = null;      // [{ key, label, codes: Map(code -> [rows]) }]
let shownFor = null;   // what the boxes were drawn for, so they are drawn once per change

const boxId = (field) => `error-codes-${field}`;

export async function initErrorCodes() {
  const fields = FIELDS.filter((f) => $(f));
  if (!fields.length) return;
  for (const field of fields) {
    const box = document.createElement("div");
    box.id = boxId(field);
    box.className = "error-codes hidden";
    box.dataset.field = field;
    box.setAttribute("aria-live", "polite");
    $(field).insertAdjacentElement("afterend", box);
    box.addEventListener("click", onClick);
  }

  try {
    const data = await api("GET", "/api/reference/codes");
    units = (data.units || []).map((u) => {
      const codes = new Map();
      for (const r of u.codes) {
        const k = r.code.toUpperCase();
        if (!codes.has(k)) codes.set(k, []);
        codes.get(k).push(r);
      }
      return { key: u.key, label: u.label, codes };
    });
  } catch (e) {
    return;           // no tables: the boxes simply never show
  }
  // The fields can be typed, imported, restored from a draft or opened from
  // a saved ticket, not all of which say so with an event: look every so often.
  refresh();
  document.addEventListener("input", refresh);
  setInterval(refresh, 800);
}

function deviceUnits() {
  const types = [$("deviceType") ? $("deviceType").value : "", ...extraDevices().map((d) => d.type)];
  const keys = [];
  for (const t of types) {
    const hit = UNIT_MATCH.find(([, re]) => re.test(t));
    if (hit && !keys.includes(hit[0])) keys.push(hit[0]);
  }
  return keys;
}

// Codes found in the text, in order, each once: { code, typed }.
function codesIn(text) {
  const seen = new Set(), out = [];
  for (const m of text.matchAll(CODE_RE)) {
    const code = m[1] ? m[1].toUpperCase() : `E.${m[2]}`;
    if (!seen.has(code)) { seen.add(code); out.push({ code, typed: m[0] }); }
  }
  return out;
}

// For one code: the rows to show, from the units on the call if any of them
// has it, otherwise from every unit that does.
function lookup(code, keys) {
  const has = units.filter((u) => u.codes.has(code));
  const mine = has.filter((u) => keys.includes(u.key));
  return { rows: (mine.length ? mine : has).map((u) => ({ unit: u, rows: u.codes.get(code) })),
           guessed: !mine.length };
}

// "X-ray connection not established!" -> "X-ray connection not established"
const shortText = (t) => t.replace(/[\s.!:;]+$/, "");

// The short form for Problem / Request: up to the first comma or bracket,
// at most about 45 characters, cut at a word.
function shortMeaning(text) {
  let t = shortText(text).split(/\s*[,;(]\s*|\s+-\s+/)[0];
  if (t.length > 45) t = t.slice(0, 45).replace(/\s+\S*$/, "");
  return t;
}

// The meaning is already in the note: added before, or typed out by hand.
// Spacing and case are ignored; long meanings are matched on their start.
const squash = (t) => t.toLowerCase().replace(/\s+/g, " ");
const alreadyIn = (meaning, texts) => {
  const want = squash(meaning).slice(0, 40);
  return texts.some((t) => squash(t).includes(want));
};

function refresh() {
  if (!units) return;
  const fields = FIELDS.filter((f) => $(f));
  const texts = fields.map((f) => $(f).value), keys = deviceUnits();
  const key = texts.join("\u0000") + "\u0000" + keys.join(",");
  if (key === shownFor) return;
  shownFor = key;

  const listed = new Set();          // codes already under an earlier field
  fields.forEach((field, n) => {
    const items = [];
    for (const { code, typed } of codesIn(texts[n])) {
      if (listed.has(code)) continue;
      listed.add(code);
      const { rows, guessed } = lookup(code, keys);
      rows.forEach(({ unit, rows: list }) => list.forEach((r, i) => {
        const meaning = shortText(r.text), short = shortMeaning(r.text);
        const done = field === "problem" ? alreadyIn(short, [texts[n]])
          : alreadyIn(meaning, [texts[n]]) && (!$("problem") || alreadyIn(short, [$("problem").value]));
        items.push(
          `<div class="ec-row">
             <div class="ec-text"><span class="ec-code">${escapeHtml(code)}</span>
               <span class="ec-unit">${escapeHtml(unit.label)}${guessed ? "?" : ""}${list.length > 1 ? ` (${i + 1})` : ""}</span>
               ${escapeHtml(r.text)}${r.fix ? ` <span class="ec-fix">Fix: ${escapeHtml(r.fix)}</span>` : ""}</div>
             <div class="ec-actions">
               ${done ? `<span class="ec-added">Added</span>`
                       : `<button type="button" class="btn-link" data-ec-add="${escapeHtml(typed)}"
                            data-ec-meaning="${escapeHtml(meaning)}" data-ec-short="${escapeHtml(short)}"
                            data-ec-code="${escapeHtml(code)}">Add meaning</button>`}
               ${r.file && r.page ? `<button type="button" class="btn-link" data-ec-file="${escapeHtml(r.file)}"
                            data-ec-page="${r.page}" data-ec-code="${escapeHtml(code)}"
                            title="${escapeHtml(r.manual)}">Open manual p.${r.page}</button>` : ""}
             </div>
           </div>`);
      }));
    }
    const box = $(boxId(field));
    box.innerHTML = items.length
      ? (keys.length ? "" : `<div class="ec-hint">No Device Type yet: showing every unit with this code.</div>`) + items.join("")
      : "";
    box.classList.toggle("hidden", !items.length);
  });
}

// Put `meaning` after the code as typed in the field, unless the field
// already has it. Whether anything changed.
function insertAfterCode(field, typed, meaning) {
  if (alreadyIn(meaning, [field.value])) return false;
  const m = new RegExp(escapeRe(typed), "i").exec(field.value);
  if (!m) return false;
  const end = m.index + m[0].length;
  field.value = field.value.slice(0, end) + ` (${meaning})` + field.value.slice(end);
  return true;
}

// The short form in Problem / Request: after the code if it is there,
// otherwise added to the end ("H194: ..." on its own, in brackets after
// what is already written).
function addToProblem(problem, code, short) {
  if (alreadyIn(short, [problem.value])) return false;
  const typed = codesIn(problem.value).find((c) => c.code === code);
  if (typed) return insertAfterCode(problem, typed.typed, short);
  const text = problem.value.trimEnd();
  problem.value = text ? `${text} (${code}: ${short})` : `${code}: ${short}`;
  return true;
}

const changed = (field) => { fireInput(field); fireInput(field, "change"); };

function onClick(e) {
  const add = e.target.closest("[data-ec-add]");
  if (add) {
    const { ecAdd: typed, ecMeaning: meaning, ecShort: short, ecCode: code } = add.dataset;
    const field = $(e.currentTarget.dataset.field), problem = $("problem");
    if (field === problem) {
      if (addToProblem(problem, code, short)) changed(problem);
    } else {
      if (insertAfterCode(field, typed, meaning)) changed(field);
      if (problem && addToProblem(problem, code, short)) changed(problem);   // the title follows
    }
    refresh();
    return;
  }
  const open = e.target.closest("[data-ec-file]");
  if (open) {
    const q = new URLSearchParams({ file: open.dataset.ecFile, page: open.dataset.ecPage, q: open.dataset.ecCode });
    openManual(`/pmref/src/viewer.html?${q}`);
  }
}
