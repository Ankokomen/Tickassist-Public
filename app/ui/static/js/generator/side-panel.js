/* The generator's right-hand side: the note preview, or in its place the
   Reference or a manual, so either can be read while the note is written.

   The switch in the preview's head chooses. "Manual" is there once a manual
   has been opened: from an error code's "Open manual", or from any manual
   link in the Reference (on this side or on the Reference page, which
   brings you back here). Ctrl-, Shift- or middle-click on a link in the
   Reference still opens it in a new tab.

   The note's action buttons stay where they are, and Copy Note, Save and
   the rest work the same whichever side is shown. */

import { $ } from "../core/dom.js";
import { switchPage } from "../pages/nav.js";

const VIEWS = ["note", "reference", "manual"];
let manualUrl = "";

export function initSidePanel() {
  const panel = $("preview-panel");
  if (!panel) return;
  document.querySelectorAll("#side-switch [data-side]").forEach((b) =>
    b.addEventListener("click", () => show(b.dataset.side)));

  $("btn-manual-close").addEventListener("click", closeManual);
  $("btn-manual-tab").addEventListener("click", () => {
    if (manualUrl) window.open(manualUrl, "_blank", "noopener");
  });

  catchManualLinks($("side-reference-frame"));
  catchManualLinks($("reference-frame"));
}

// Show the note, the Reference or the manual on this side.
export function show(view) {
  if (!VIEWS.includes(view) || (view === "manual" && !manualUrl)) view = "note";
  const panel = $("preview-panel");
  panel.classList.toggle("side-open", view !== "note");
  $("side-reference").classList.toggle("hidden", view !== "reference");
  $("side-manual").classList.toggle("hidden", view !== "manual");
  document.querySelectorAll("#side-switch [data-side]").forEach((b) =>
    b.setAttribute("aria-checked", String(b.dataset.side === view)));
  if (view === "reference") {
    const frame = $("side-reference-frame");
    if (!frame.getAttribute("src")) frame.src = frame.dataset.src;   // large: only when first wanted
  }
}

// Open a manual (a /pmref/src/viewer.html link) in place of the note.
export function openManual(url) {
  const panel = $("preview-panel");
  if (!panel) { window.open(url, "_blank", "noopener"); return; }
  const link = new URL(url, location.href);
  manualUrl = link.href;
  // Named as the viewer names it: from its file.
  const name = (link.searchParams.get("file") || "Manual").replace(/_/g, " ").replace(/\.pdf$/i, "");
  const page = link.searchParams.get("page");
  $("side-manual-title").textContent = page ? `${name} - p.${page}` : name;
  $("side-manual-title").title = name;
  $("side-manual-frame").src = manualUrl;
  document.querySelector('#side-switch [data-side="manual"]').classList.remove("hidden");
  switchPage("generator");
  show("manual");
}

function closeManual() {
  manualUrl = "";
  $("side-manual-frame").removeAttribute("src");
  document.querySelector('#side-switch [data-side="manual"]').classList.add("hidden");
  show("note");
}

// The Reference opens its manuals as links to its viewer in a new tab: open
// them here instead. The Reference is served from this app, so its pages
// can be reached; each page it loads gets the same treatment.
function catchManualLinks(frame) {
  if (!frame) return;
  frame.addEventListener("load", () => {
    let doc;
    try { doc = frame.contentDocument; } catch (e) { return; }
    if (!doc) return;
    doc.addEventListener("click", (e) => {
      if (e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
      const a = e.target.closest && e.target.closest("a[href]");
      if (!a || !a.pathname.endsWith("/viewer.html")) return;
      e.preventDefault();
      openManual(a.href);
    }, true);
  });
}
