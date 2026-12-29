/* ---- the Reference page: Planmeca Service Reference ----------------------- */

import { onPageShown } from "./nav.js";

// The app (app/ui/static/pmref) is large: load it the first time the page
// opens, then keep it (and where it was left) for the rest of the session.
export function initReference() {
  onPageShown("reference", () => {
    const frame = document.getElementById("reference-frame");
    if (frame && !frame.getAttribute("src")) frame.src = frame.dataset.src;
  });
}
