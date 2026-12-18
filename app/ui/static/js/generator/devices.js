/* ---- generator: more than one device on a call ---------------------------- */

import { $, fireInput, getVal } from "../core/dom.js";
import { createCombobox } from "../lists/combobox.js";
import { watchListedField } from "../lists/lists.js";

// A call can be about several units. The first has the Device Type and Unit
// Serial # boxes the form always had; putting a device type in adds a row for
// the next one, and so on without limit. Only the first serial can be asked
// for by a Required Fields rule - the rest are there if they are known.
//
// What the rows hold lives in one hidden field of the form, as JSON
// ([{"type": "Viso", "serial": "123"}, ...], or nothing). That field is the
// ticket's extra_devices column, so saving, opening, clearing, the draft and
// Import all carry the rows the way they carry any other field; the rows
// themselves are only the way to type into it.
const rows = [];          // { wrap, type, serial }, made once each and reused

export function parseDevices(text) {
  let list;
  try { list = JSON.parse(text || "[]"); } catch (e) { return []; }
  if (!Array.isArray(list)) return [];
  const clean = (v) => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
  return list.map((d) => ({ type: clean(d && d.type), serial: clean(d && d.serial) }))
    .filter((d) => d.type || d.serial);
}

// The second device onwards, as the form holds them now.
export function extraDevices() { return parseDevices(getVal("extraDevices")); }

const shownRows = () => rows.filter((r) => !r.wrap.classList.contains("hidden"));
const isEmpty = (r) => !r.type.value.trim() && !r.serial.value.trim();

function typed() {
  return shownRows().map((r) => ({ type: r.type.value.trim(), serial: r.serial.value.trim() }))
    .filter((d) => d.type || d.serial);
}

// A row was typed in: the hidden field follows, and says so the way a typed
// field does, which is what redraws the preview and keeps the draft.
function rowChanged() {
  const field = $("extraDevices");
  const list = parseDevices(JSON.stringify(typed()));
  field.value = list.length ? JSON.stringify(list) : "";
  fireInput(field);
}

function makeRow() {
  const n = rows.length + 2;
  const wrap = document.createElement("div");
  wrap.className = "row-2 extra-device";
  wrap.innerHTML =
    `<div class="combo">
       <input class="input small" type="text" id="deviceType${n}" data-listed="device_types"
              placeholder="Device Type ${n}" aria-label="Device Type ${n}"
              autocomplete="off" role="combobox" aria-autocomplete="list">
       <div class="combo-menu hidden" id="deviceType${n}-menu" role="listbox"></div>
     </div>
     <input class="input small" type="text" id="serialNumber${n}"
            placeholder="Unit Serial # ${n} (optional)" aria-label="Unit Serial # ${n}">`;
  $("extra-devices").appendChild(wrap);
  const row = { wrap, type: $(`deviceType${n}`), serial: $(`serialNumber${n}`) };
  row.type.addEventListener("input", rowChanged);
  row.serial.addEventListener("input", rowChanged);
  // Same list, same checking, as the first Device Type.
  watchListedField(row.type.id, createCombobox(row.type.id, `deviceType${n}-menu`, "device_types", rowChanged));
  rows.push(row);
  return row;
}

function hide(row) {
  row.wrap.classList.add("hidden");
  row.type.value = ""; row.serial.value = "";
  row.type.classList.remove("list-invalid");
}
function show(row) { row.wrap.classList.remove("hidden"); return row; }

// One empty row waits after the last device type entered, and no more.
function settle() {
  let shown = shownRows();
  const typeBefore = (k) => (k === 0 ? getVal("deviceType") : shown[k - 1].type.value.trim());
  while (shown.length && isEmpty(shown[shown.length - 1]) && !typeBefore(shown.length - 1)) {
    hide(shown.pop());
  }
  if (typeBefore(shown.length)) show(rows[shown.length] || makeRow());
}

// Called on every redraw of the form. The rows are rebuilt only when the
// hidden field was changed from outside them (a ticket opened, the form
// cleared, a draft restored, a note imported), never under the user's typing.
export function syncExtraDevices() {
  const field = $("extraDevices");
  if (!field || !$("extra-devices")) return;
  const want = parseDevices(field.value);
  if (JSON.stringify(want) !== JSON.stringify(parseDevices(JSON.stringify(typed())))) {
    rows.forEach(hide);
    want.forEach((d, i) => {
      const row = show(rows[i] || makeRow());
      row.type.value = d.type; row.serial.value = d.serial;
    });
  }
  settle();
}
