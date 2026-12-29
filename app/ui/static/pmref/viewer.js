// Document viewer: opens a bundled PDF at a page and highlights a phrase.
// URL: viewer.html?file=<pdf file name>&page=<n>&q=<text to highlight>
import * as pdfjsLib from './vendor/pdfjs/build/pdf.min.mjs';
globalThis.pdfjsLib = pdfjsLib;
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/build/pdf.worker.min.mjs', import.meta.url).href;
const { EventBus, PDFLinkService, PDFFindController, PDFViewer } = await import('./vendor/pdfjs/web/pdf_viewer.mjs');

const params = new URLSearchParams(location.search);
const file = params.get('file') || '';
const startPage = parseInt(params.get('page') || '1', 10) || 1;
const query = params.get('q') || '';
// Optional highlight boxes (page fractions x,y,w,h;...) for the start page, e.g. a part number on a scanned drawing.
const boxes = (params.get('box') || '').split(';').filter(Boolean).map(b => b.split(',').map(Number)).filter(b => b.length === 4 && b.every(isFinite));
const boxLabel = params.get('boxlabel') || '';
let boxScrolled = false;
const $ = id => document.getElementById(id);

// Where the documents live: inside the installed app, the bundled resource folder (served by the
// asset protocol); in a plain browser during development, ../docs next to src.
async function docUrl(name) {
  const T = window.__TAURI__;
  if (T && T.path && T.core) {
    const dir = await T.path.resourceDir();
    return T.core.convertFileSrc(await T.path.join(dir, 'docs', name));
  }
  return new URL('../docs/' + encodeURIComponent(name), location.href).href;
}

const container = $('viewerContainer');
const eventBus = new EventBus();
const linkService = new PDFLinkService({ eventBus });
const findController = new PDFFindController({ eventBus, linkService });
const viewer = new PDFViewer({ container, eventBus, linkService, findController });
linkService.setViewer(viewer);

function find(q, again) {
  if (!q) return;
  eventBus.dispatch('find', { source: null, type: again ? 'again' : '', query: q, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: false, matchDiacritics: false });
}
eventBus.on('updatefindmatchescount', e => { const m = e.matchesCount || {}; $('findStatus').textContent = m.total ? `${m.current} of ${m.total}` : ''; });
eventBus.on('updatefindcontrolstate', e => { if (e.state === 1) $('findStatus').textContent = 'Not found'; });
eventBus.on('pagechanging', e => { $('pageNum').value = e.pageNumber; });
eventBus.on('pagerendered', e => {
  if (!boxes.length || e.pageNumber !== startPage) return;
  const div = e.source && e.source.div; if (!div) return;
  div.querySelectorAll('.pm-hl').forEach(n => n.remove());
  boxes.forEach(b => {
    const h = document.createElement('div'); h.className = 'pm-hl';
    h.style.left = (b[0] * 100) + '%'; h.style.top = (b[1] * 100) + '%'; h.style.width = (b[2] * 100) + '%'; h.style.height = (b[3] * 100) + '%';
    h.title = boxLabel; div.appendChild(h);
  });
  if (!boxScrolled) {
    boxScrolled = true;
    const b = boxes.slice().sort((p, q) => p[1] - q[1] || p[0] - q[0])[0];
    container.scrollTop = div.offsetTop + b[1] * div.clientHeight - container.clientHeight / 2;
    container.scrollLeft = Math.max(0, div.offsetLeft + b[0] * div.clientWidth - container.clientWidth / 3);
    $('findStatus').textContent = (boxLabel ? boxLabel + ' ' : 'Part ') + 'highlighted' + (boxes.length > 1 ? ' in ' + boxes.length + ' places' : '');
  }
});
eventBus.on('pagesinit', () => {
  viewer.currentScaleValue = 'page-width';
  $('pageCount').textContent = '/ ' + viewer.pagesCount;
  viewer.currentPageNumber = Math.min(startPage, viewer.pagesCount);
  if (query) { $('findBox').value = query; find(query, false); }
});

$('docName').textContent = file.replace(/_/g, ' ').replace(/\.pdf$/i, '');
if (window.parent !== window) $('docName').style.visibility = 'hidden'; // the app's panel already shows the name
document.title = $('docName').textContent;
$('prevPage').onclick = () => { if (viewer.currentPageNumber > 1) viewer.currentPageNumber--; };
$('nextPage').onclick = () => { if (viewer.currentPageNumber < viewer.pagesCount) viewer.currentPageNumber++; };
$('pageNum').onchange = () => { const n = parseInt($('pageNum').value, 10); if (n >= 1 && n <= viewer.pagesCount) viewer.currentPageNumber = n; };
$('zoomIn').onclick = () => { viewer.currentScale = Math.min(viewer.currentScale * 1.2, 6); };
$('zoomOut').onclick = () => { viewer.currentScale = Math.max(viewer.currentScale / 1.2, 0.25); };
$('fitWidth').onclick = () => { viewer.currentScaleValue = 'page-width'; };
// Ctrl + mouse wheel zooms the page (not the whole app window), keeping the point under the cursor in place.
container.addEventListener('wheel', e => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const old = viewer.currentScale;
  const next = Math.min(6, Math.max(0.25, old * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
  if (next === old) return;
  const r = container.getBoundingClientRect();
  const px = e.clientX - r.left + container.scrollLeft, py = e.clientY - r.top + container.scrollTop;
  viewer.currentScale = next;
  const f = next / old;
  container.scrollLeft = px * f - (e.clientX - r.left);
  container.scrollTop = py * f - (e.clientY - r.top);
}, { passive: false });
// Keyboard zoom stays inside the viewer too.
window.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.key === '+' || e.key === '=') { e.preventDefault(); viewer.currentScale = Math.min(viewer.currentScale * 1.2, 6); }
  else if (e.key === '-') { e.preventDefault(); viewer.currentScale = Math.max(viewer.currentScale / 1.2, 0.25); }
  else if (e.key === '0') { e.preventDefault(); viewer.currentScaleValue = 'page-width'; }
});
// Hand tool (default): click and drag to move around the page. The button switches to text selection.
let grab = true, drag = null;
function setTool(on) {
  grab = on;
  container.classList.toggle('grab', on);
  $('toolBtn').classList.toggle('on', on);
  $('toolBtn').textContent = on ? 'Hand tool' : 'Select text';
}
setTool(true);
$('toolBtn').onclick = () => setTool(!grab);
container.addEventListener('mousedown', e => {
  if (!grab || e.button !== 0) return;
  drag = { x: e.clientX, y: e.clientY, l: container.scrollLeft, t: container.scrollTop };
  container.classList.add('grabbing'); e.preventDefault();
});
window.addEventListener('mousemove', e => {
  if (!drag) return;
  container.scrollLeft = drag.l - (e.clientX - drag.x);
  container.scrollTop = drag.t - (e.clientY - drag.y);
});
window.addEventListener('mouseup', () => { drag = null; container.classList.remove('grabbing'); });
container.addEventListener('dblclick', () => { viewer.currentScaleValue = viewer.currentScaleValue === 'page-width' ? '1' : 'page-width'; });

// Highlights (part numbers on drawings, the section a link points to) can be switched off: right-click a
// highlight, or use the toolbar button. Remembered on this computer.
let hlOff = false;
try { hlOff = localStorage.getItem('pmref-hl-off') === '1'; } catch (e) { /* no storage */ }
function setHl(off, say) {
  hlOff = off; document.body.classList.toggle('hl-off', off);
  $('hlBtn').textContent = off ? 'Highlights off' : 'Highlights on'; $('hlBtn').classList.toggle('on', !off);
  try { localStorage.setItem('pmref-hl-off', off ? '1' : '0'); } catch (e) { /* no storage */ }
  if (say) $('findStatus').textContent = off ? 'Highlights hidden (button to show)' : 'Highlights shown';
}
if (boxes.length || query) $('hlBtn').hidden = false;
setHl(hlOff, false);
$('hlBtn').onclick = () => setHl(!hlOff, true);
container.addEventListener('contextmenu', e => {
  // the boxes ignore the mouse (pointer-events: none), so test the click point against every highlight
  const hit = Array.from(container.querySelectorAll('.pm-hl, .textLayer .highlight')).some(n => {
    const r = n.getBoundingClientRect(); return e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6;
  });
  if (!hit || hlOff) return;
  e.preventDefault(); setHl(true, true);
});
$('findBox').onkeydown = e => { if (e.key === 'Enter') { if (hlOff) setHl(false, false); $('hlBtn').hidden = false; find($('findBox').value, false); } };
$('findNext').onclick = () => { if (hlOff) setHl(false, false); find($('findBox').value, true); };

try {
  if (!file) throw new Error('No document was given.');
  // wasmUrl: decoders for JPEG 2000 / JBIG2 images (e.g. the ProOne technical manual's photos); without them those images render blank
  const pdf = await pdfjsLib.getDocument({ url: await docUrl(file), wasmUrl: new URL('./vendor/pdfjs/wasm/', location.href).href }).promise;
  viewer.setDocument(pdf);
  linkService.setDocument(pdf, null);
} catch (err) {
  $('error').hidden = false;
  $('error').textContent = 'Could not open ' + (file || 'the document') + ': ' + (err && err.message ? err.message : err);
}
