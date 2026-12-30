/* Planmeca Imaging Package reference - shared app (DokuWiki plugin + standalone preview).
 * Mounts on any element with class "pmref-root" that contains a <script type="application/json" class="pmref-data">.
 */
(function () {
  'use strict';

  var UNITS = [
    { id: 'all', label: 'All units' },
    { id: 'promax', label: 'ProMax (all types)' },
    { id: 'proone', label: 'ProOne' },
    { id: 'prosensor', label: 'ProSensor' },
    { id: 'dixi', label: 'Dixi' },
    { id: 'prox', label: 'ProX' },
    { id: 'romexis', label: 'Romexis & workstation' }
  ];
  var UNIT_LABEL = { promax: 'ProMax', promax3d: 'ProMax 3D', proone: 'ProOne', prosensor: 'ProSensor', dixi: 'Dixi', prox: 'ProX',
    workstation: 'Workstation / DIDAPI', recopc: 'RecoPC', proscanner: 'ProScanner', proline: 'Proline' };

  // top-level unit buttons -> internal data set ('pm' = Planmeca Imaging Package)
  var UBTN = [['promax', 'ProMax'], ['proone', 'ProOne'], ['prosensor', 'ProSensor & Dixi'], ['prox', 'ProX'], ['reco', 'Reconstruction PCs'], ['rx', 'Romexis'], ['viso', 'Viso']];
  var PRODOF = { promax: 'pm', proone: 'pm', prosensor: 'pm', prox: 'pm', viso: 'viso', rx: 'rx', reco: 'reco' };
  var PMU = ['promax', 'proone', 'prosensor', 'prox'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // drop bulletin sentences that only talk about a different unit
  var UNIT_RX = { promax: /ProMax|Dimax|SmartPan|ProFace/i, proone: /ProOne/i, prosensor: /ProSensor/i, dixi: /Dixi/i, prox: /ProX\b/i };
  function textForUnit(t, sel) {
    if (!sel || sel === 'all' || sel === 'romexis' || !UNIT_RX[sel === 'promax3d' ? 'promax' : sel]) return true;
    sel = sel === 'promax3d' ? 'promax' : sel;
    if (UNIT_RX[sel].test(t)) return true;
    return !Object.keys(UNIT_RX).some(function (k) { return k !== sel && UNIT_RX[k].test(t); });
  }
  function matchUnit(units, sel, includeShared) {
    if (sel === 'all') return true;
    units = units || [];
    var has = function (u) { return units.indexOf(u) >= 0; };
    if (sel === 'promax') return has('promax') || has('promax3d') || has('recopc') || (includeShared && has('workstation'));
    if (sel === 'romexis') return has('workstation');
    return has(sel) || (includeShared && has('workstation'));
  }

  function App(root, data, opts) {
    this.root = root; this.d = data; this.opts = opts || {};
    this.order = data.order;
    this.idx = {}; var self = this;
    this.order.forEach(function (v, i) { self.idx[v] = i; });
    this.pk = {}; data.packages.forEach(function (p) { self.pk[p.v] = p; });
    this.iss = {}; data.issues.forEach(function (i) { self.iss[i.id] = i; });
    var latest = this.order[this.order.length - 1];
    var h = this.readHash();
    this.s = {
      tab: h.tab || 'howto', v: h.v && this.pk[h.v] ? h.v : latest, unit: h.unit || 'all',
      from: h.from && this.pk[h.from] ? h.from : this.order[this.order.length - 3],
      to: h.to && this.pk[h.to] ? h.to : latest, shared: true, q: '', os: h.os || 'all', rv: null,
      prod: h.prod || 'pm', model: h.model || 'all', u: h.u || null, sys: h.sys === '1', refa: h.refa || '', atb: h.atb || '', osp: h.osp || '', htp: h.htp || '', htpg: h.htpg || '', _last: h.u ? null : (function () { try { return JSON.parse(localStorage.getItem('pmref-last') || 'null'); } catch (e) { return null; } })()
    };
    if (this.s._last && PRODOF[this.s._last.u]) { this.s.u = this.s._last.u; this.s.prod = PRODOF[this.s._last.u]; if (this.s.prod === 'pm') this.s.unit = this.s._last.u; this.s.tab = this.s._last.tab || this.s.tab; }
    delete this.s._last;
    if (!this.s.u || !PRODOF[this.s.u]) this.s.u = this.s.prod === 'pm' ? (PMU.indexOf(this.s.unit) >= 0 ? this.s.unit : (this.s.unit === 'dixi' ? 'prosensor' : 'promax')) : this.s.prod;
    if (this.s.htp || this.s.htpg) this.s.htKey = this.s.u + this.s.tab;
    this.rc = data.reco || null;
    Object.assign(this.s, { rprod: 'all', rstat: 'all', rmodel: h.rmodel || 't3660', ros: h.ros || 'Ubuntu 22.04', rcprod: h.rcprod || 'ip', rtarget: h.rtarget || '' });
    this.vi = data.viso || null;
    if (this.vi) {
      this.vk = {}; this.vi.packages.forEach(function (p) { self.vk[p.v] = p; });
      this.vidx = {}; this.vi.order.forEach(function (v, i) { self.vidx[v] = i; });
      var vl = this.vi.order[this.vi.order.length - 1];
      this.s.vv = h.vv && this.vk[h.vv] ? h.vv : vl;
      this.s.vfrom = h.vfrom && this.vk[h.vfrom] ? h.vfrom : this.vi.order[this.vi.order.length - 6];
      this.s.vto = h.vto && this.vk[h.vto] ? h.vto : vl;
    }
    this.rx = data.romexis || null;
    if (this.rx) {
      this.rk = {}; this.rx.releases.forEach(function (r) { self.rk[r.v] = r; });
      this.ridx = {}; this.rx.order.forEach(function (v, i) { self.ridx[v] = i; });
      this.s.rv = h.rv && this.rk[h.rv] ? h.rv : this.rx.order[this.rx.order.length - 1];
      this.s.rfrom = h.rfrom && this.rk[h.rfrom] ? h.rfrom : this.rx.order[this.rx.order.length - 8];
      this.s.rto = h.rto && this.rk[h.rto] ? h.rto : this.rx.order[this.rx.order.length - 1];
    }
    this.shut = {}; this.htdone = {}; this._mcRun = 0;
    try { this.shut = JSON.parse(localStorage.getItem('pmref-shut') || '{}') || {}; } catch (e) { this.shut = {}; }
    try { this.htdone = JSON.parse(localStorage.getItem('pmref-htdone') || '{}') || {}; } catch (e) { this.htdone = {}; }
    try { this.s.htmodel = JSON.parse(localStorage.getItem('pmref-htmodel') || '{}') || {}; } catch (e) { this.s.htmodel = {}; }
    var th = 'light'; try { th = localStorage.getItem('pmref-theme') || 'light'; } catch (e) { /* no storage */ }
    this.cb = false; this.zoom = 1;
    try { this.cb = localStorage.getItem('pmref-cb') === '1'; this.zoom = parseFloat(localStorage.getItem('pmref-zoom')) || 1; } catch (e) { /* no storage */ }
    if (th === 'hc') { th = 'dark'; this.cb = true; try { localStorage.setItem('pmref-cb', '1'); } catch (e) { /* no storage */ } } // the old high-contrast mode becomes Dark + colour-blind safe
    this.setTheme(th, true); this.applyA11y();
    this.render();
    if (this.s.sys) this.manualCheck();
    window.addEventListener('popstate', function (e) {
      if (e.state && e.state.i != null) self._hi = e.state.i;
      self._popping = true; self.restoreHash(location.hash);
    });
    window.addEventListener('hashchange', function () {
      var h2 = self.readHash();
      if (h2.u && h2.u !== self.s.u && PRODOF[h2.u]) { self.s.u = h2.u; self.s.prod = PRODOF[h2.u]; self.s.tab = h2.tab || 'version'; self.render(); }
    });
  }

  App.prototype.setTheme = function (t, quiet) {
    this.theme = t === 'dark' ? 'dark' : 'light';
    try { document.documentElement.setAttribute('data-pmtheme', this.theme); localStorage.setItem('pmref-theme', this.theme); } catch (e) { /* preview */ }
    if (!quiet) this.render();
    if (this.prismTheme) this.prismTheme();
  };
  App.prototype.saveShut = function () { try { localStorage.setItem('pmref-shut', JSON.stringify(this.shut)); } catch (e) { /* no storage */ } };
  // apply an app address (#pm_u=…&pm_tab=…) to the state and render it
  App.prototype.restoreHash = function (hash) {
    var h2 = {}; String(hash || '').replace(/^#/, '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0] && p[0].indexOf('pm_') === 0) h2[p[0].slice(3)] = decodeURIComponent(p[1] || ''); });
    if (!h2.u || !PRODOF[h2.u]) { this._popping = false; return; }
    var S = this.s; S.u = h2.u; S.prod = PRODOF[h2.u]; if (S.prod === 'pm') S.unit = h2.unit || h2.u; S.tab = h2.tab || 'version'; S.sys = h2.sys === '1';
    if (h2.v && this.pk[h2.v]) S.v = h2.v; if (h2.vv && this.vk && this.vk[h2.vv]) S.vv = h2.vv; if (h2.rv && this.rk && this.rk[h2.rv]) S.rv = h2.rv;
    S.refa = h2.refa || ''; S.atb = h2.atb || ''; S.refKey = (S.prod === 'pm' ? S.u : S.prod) + S.tab; S.osp = h2.osp || ''; S.htp = h2.htp || ''; S.htpg = h2.htpg || ''; S.htctx = null; S.htKey = S.u + S.tab;
    this.render();
  };
  App.prototype.readHash = function () {
    var out = {};
    (location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) {
      var p = kv.split('='); if (p[0] && p[0].indexOf('pm_') === 0) out[p[0].slice(3)] = decodeURIComponent(p[1] || '');
    });
    return out;
  };
  App.prototype.writeHash = function () {
    var s = this.s, h = 'pm_u=' + s.u + '&pm_prod=' + s.prod + '&pm_tab=' + s.tab + (s.sys ? '&pm_sys=1' : '');
    var isRef = s.tab === 'ref' || s.tab === 'eref', isHt = s.tab === 'howto' || s.tab === 'enduser';
    if (s.tab === 'grid' && s.osp) h += '&pm_osp=' + encodeURIComponent(s.osp);
    if (isRef && s.refa) h += '&pm_refa=' + encodeURIComponent(s.refa) + (s.atb ? '&pm_atb=' + encodeURIComponent(s.atb) : '');
    if (isHt && (s.htp || s.htpg)) h += (s.htp ? '&pm_htp=' + encodeURIComponent(s.htp) : '') + (s.htpg ? '&pm_htpg=' + encodeURIComponent(s.htpg) : '');
    // a new view (unit, tab, article, board, guide) is a new browser history entry, so Back / Forward work
    var view = [s.u, s.sys ? 1 : 0, s.tab, s.tab === 'grid' ? (s.osp || '') + (s.gridk || '') : '', s.tab === 'version' ? (s.prod === 'pm' ? s.v : s.prod === 'viso' ? s.vv : s.rv) : '', isRef ? s.refa : '', isRef ? s.atb : '', isHt ? s.htp : '', isHt ? s.htpg : ''].join('|');
    if (s.prod === 'pm') h += '&pm_v=' + encodeURIComponent(s.v) + '&pm_unit=' + s.unit + (s.tab === 'upgrade' ? '&pm_from=' + encodeURIComponent(s.from) + '&pm_to=' + encodeURIComponent(s.to) : '');
    if (s.prod === 'rx') h += '&pm_rv=' + encodeURIComponent(s.rv) + '&pm_os=' + s.os + (s.tab === 'upgrade' ? '&pm_rfrom=' + encodeURIComponent(s.rfrom) + '&pm_rto=' + encodeURIComponent(s.rto) : '');
    if (s.prod === 'viso') h += '&pm_vv=' + encodeURIComponent(s.vv) + '&pm_model=' + s.model + (s.tab === 'upgrade' ? '&pm_vfrom=' + encodeURIComponent(s.vfrom) + '&pm_vto=' + encodeURIComponent(s.vto) : '');
    try {
      if (this._hi == null) { this._hi = 0; this._hmax = 0; }
      if (this._view && this._view !== view && !this._popping) { this._hi++; this._hmax = this._hi; history.pushState({ pm: 1, i: this._hi }, '', '#' + h); }
      else history.replaceState({ pm: 1, i: this._hi }, '', '#' + h);
    } catch (e) { /* preview iframes */ }
    if (this._view !== view) this.trailAdd('#' + h);
    this._view = view; this._popping = false;
    this.navState();
  };

  App.prototype.pdfUrl = function (pdf, media, page, q, box, boxlabel) {
    if (!pdf) return null;
    if (this.opts.viewer) return this.opts.viewer + '?file=' + encodeURIComponent(pdf) + (page ? '&page=' + page : '') + (q ? '&q=' + encodeURIComponent(q) : '') + (box ? '&box=' + encodeURIComponent(box) + '&boxlabel=' + encodeURIComponent(boxlabel || '') : '');
    if (this.opts.pdfBase != null) return this.opts.pdfBase + encodeURIComponent(media) + (page ? '#page=' + page : '');
    return null;
  };
  App.prototype.docLink = function (label, pdf, media, page, q) {
    var u = this.pdfUrl(pdf, media, page, q);
    return u ? '<a class="pmref-doc" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(label) + '</a>' : '<span class="pmref-doc">' + esc(label) + '</span>';
  };
  App.prototype.docById = function (id) {
    var doc = null; this.d.docs.forEach(function (x) { if (x.id === id && !doc) doc = x; });
    if (!doc) { // same bulletin, other revision letter (PX-146 -> PX-146B): take the latest we have
      var base = id.replace(/[A-Z]$/, '');
      this.d.docs.forEach(function (x) { if (x.id.replace(/[A-Z]$/, '') === base && (!doc || x.id > doc.id)) doc = x; });
    }
    return doc;
  };
  App.prototype.bulletinRef = function (ref) {
    // turn "IS-089B" or "IS-089B vs IS-091A" into links where we have the doc
    var self = this;
    return esc(ref).replace(/\b([A-Z]{2}-\d{3}[A-Z]?)\b/g, function (m) {
      var doc = self.docById(m);
      var u = doc && self.pdfUrl(doc.file, doc.media);
      return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + m + '</a>' : m;
    });
  };
  App.prototype.vlabel = function (v) { return /^\d{4}/.test(v) ? 'IP ' + v : 'IP ' + v; };
  App.prototype.vlink = function (v) {
    return '<a href="#" class="pmref-vlink" data-goto="' + esc(v) + '">' + esc(this.vlabel(v)) + '</a>';
  };
  App.prototype.chips = function (units) {
    return (units || []).map(function (u) { return '<span class="pmref-chip pmref-u-' + u + '">' + esc(UNIT_LABEL[u] || u) + '</span>'; }).join('');
  };

  // --------------------------------------------------------------- issue analysis
  App.prototype.issueStatus = function (iss, v) {
    var self = this, iv = this.idx[v], latest = this.order[this.order.length - 1];
    var listed = iss.listed_in.map(function (x) { return self.idx[x]; });
    var lastListed = Math.max.apply(null, listed.length ? listed : [-1]);
    var laterFix = iss.fixed_claims.filter(function (f) { return self.idx[f.v] > iv; })[0];
    var earlierFix = iss.fixed_claims.filter(function (f) { return self.idx[f.v] <= iv; })[0];
    var out = { kind: 'open', html: '' };
    if (laterFix) {
      var stillListedAfter = iss.listed_in.filter(function (x) { return self.idx[x] >= self.idx[laterFix.v]; });
      out.kind = stillListedAfter.length ? 'conflict' : 'fixed';
      out.target = laterFix.v;
      out.html = '<b>Fixed in ' + this.vlink(laterFix.v) + '</b> &mdash; download ' + esc(this.vlabel(laterFix.v)) + ' or later.' +
        '<div class="pmref-quote">"' + esc(laterFix.text) + '" (' + this.bulletinRef(laterFix.bulletin) + ')</div>' +
        (stillListedAfter.length ? '<div class="pmref-warn">Conflict: still listed as a known issue in ' +
          esc(stillListedAfter.map(function (x) { return self.vlabel(x); }).join(', ')) + '. Verify before relying on the fix.</div>' : '');
    } else if (earlierFix && iss.listed_in.indexOf(v) >= 0) {
      out.kind = 'conflict';
      out.html = '<b>Inconsistent:</b> ' + this.vlink(earlierFix.v) + ' bulletin lists this as fixed, but it is still listed as a known issue here.' +
        '<div class="pmref-quote">"' + esc(earlierFix.text) + '" (' + this.bulletinRef(earlierFix.bulletin) + ')</div>';
    } else if (lastListed < this.order.length - 1 && lastListed >= iv) {
      var nxt = this.order[lastListed + 1];
      out.kind = 'dropped'; out.target = nxt;
      out.html = '<b>No longer listed from ' + this.vlink(nxt) + '</b> &mdash; no explicit "Fixed" statement found in the bulletins. Treat ' +
        esc(this.vlabel(nxt)) + ' as the likely resolution and verify.';
    } else {
      out.kind = 'open';
      out.html = '<b>Still open</b> &mdash; listed in the latest bulletin (' + esc(this.vlabel(latest)) + ').';
    }
    if (out.target && this.s.unit !== 'all' && this.s.unit !== 'romexis') {
      var ut = this.pk[out.target].units[this.s.unit];
      if (ut && ut[0] === 'no') {
        out.html += '<div class="pmref-warn">' + esc(this.vlabel(out.target)) + ' does not support ' + esc(UNIT_LABEL[this.s.unit]) + ' - this upgrade path is not available for this unit.</div>';
        out.blocked = true;
      }
    }
    return out;
  };

  // support milestones: grouped by topic, "ended / not applicable" folded away at the bottom
  App.prototype.msGroup = function (t) {
    var G = [['Workstation & operating system', /windows|macos|32-bit|\bos\b|workstation/i], ['User interface', /gui|protouch|touch ?screen/i],
      ['Sensors', /sensor|dixi|dimax|proceph|grabber/i], ['Reconstruction PCs', /recopc|centos|ubuntu|t5810|t3600|z800|\breco/i],
      ['Unit hardware & models', /tube|cam3|canon|\bv2\b|proline|3d max|proone sw|hardware/i], ['Licensing, server & database', /licen|java|server|sql|firebird|database/i]];
    for (var i = 0; i < G.length; i++) if (G[i][1].test(t)) return G[i][0];
    return 'Other';
  };
  App.prototype.msTable = function (ms, label) {
    var self = this;
    if (!ms.length) return '';
    var ORDER = ['Workstation & operating system', 'User interface', 'Sensors', 'Reconstruction PCs', 'Unit hardware & models', 'Licensing, server & database', 'Other'];
    var RANK = { last: 0, no_soon: 1, info: 2, new: 3, yes: 4 };
    var ended = function (x) { return x.st.k === 'no' || /^not yet/i.test(x.st.t || ''); };
    var table = function (list) {
      var by = {}; list.forEach(function (x) { var g = self.msGroup(x.m.topic); (by[g] = by[g] || []).push(x); });
      return '<table class="pmref-ms"><tr><th>Topic</th><th>Status in ' + esc(label) + '</th><th>Detail</th></tr>' + ORDER.filter(function (g) { return by[g]; }).map(function (g) {
        return '<tr class="pmref-ms-group"><td colspan="3">' + esc(g) + '</td></tr>' + by[g].sort(function (a, b) { return (RANK[a.st.k] == null ? 5 : RANK[a.st.k]) - (RANK[b.st.k] == null ? 5 : RANK[b.st.k]); }).map(function (x) {
          return '<tr class="pmref-ms-' + x.st.k + '"><td>' + esc(x.m.topic) + '</td><td>' + esc(x.st.t || 'Note') + '</td><td>' + esc(x.m.text) + ' <span class="pmref-src">' + self.bulletinRef(x.m.src) + '</span></td></tr>';
        }).join('');
      }).join('') + '</table>';
    };
    var now = ms.filter(function (x) { return !ended(x); }), off = ms.filter(ended);
    return '<h4>Support status in ' + esc(label) + '</h4>' + (now.length ? table(now) : '<p class="pmref-muted">Nothing that applies to this version.</p>') +
      (off.length ? '<details class="pmref-ms-off"><summary>Not supported or not applicable in ' + esc(label) + ' <span class="pmref-count">' + off.length + '</span></summary>' + table(off) + '</details>' : '');
  };
  App.prototype.milestoneState = function (m, v) {
    var iv = this.idx[v];
    if (m.only) return m.only.indexOf(v) >= 0 ? { k: 'last', t: 'Applies to this version' } : { k: 'no', t: 'Only ' + m.only.map(this.vlabel.bind(this)).join(', ') };
    if (m.last && this.idx[m.last] != null) {
      if (iv > this.idx[m.last]) return { k: 'no', t: 'Not supported (last was ' + this.vlabel(m.last) + ')' };
      if (iv === this.idx[m.last]) return { k: 'last', t: 'Last supporting release' };
      return { k: 'yes', t: 'Supported (ends after ' + this.vlabel(m.last) + ')' };
    }
    if (m.first_unsupported && this.idx[m.first_unsupported] != null) {
      if (iv >= this.idx[m.first_unsupported]) return { k: 'no', t: 'Not supported from ' + this.vlabel(m.first_unsupported) };
      return { k: 'yes', t: 'Supported (ends at ' + this.vlabel(m.first_unsupported) + ')' };
    }
    if (m.first_supported && this.idx[m.first_supported] != null) {
      if (iv >= this.idx[m.first_supported]) return { k: 'yes', t: 'Supported (from ' + this.vlabel(m.first_supported) + ')' };
      return { k: 'no', t: 'Not supported (needs ' + this.vlabel(m.first_supported) + '+)' };
    }
    return { k: 'info', t: '' };
  };

  // --------------------------------------------------------------- render shell
  App.prototype.render = function () {
    var s = this.s, self = this;
    // keep the unit button in step with links that jump between data sets
    if (PRODOF[s.u] !== s.prod) s.u = s.prod === 'pm' ? (PMU.indexOf(s.unit) >= 0 ? s.unit : (s.unit === 'dixi' ? 'prosensor' : 'promax')) : s.prod;
    if (s.prod === 'pm' && !(s.u === 'prosensor' && s.unit === 'dixi')) s.unit = s.u;
    var UB = UBTN.filter(function (p) { return PMU.indexOf(p[0]) >= 0 || (p[0] === 'viso' && self.vi) || (p[0] === 'rx' && self.rx) || (p[0] === 'reco' && self.rc); });
    var PARTS = (this.d.parts || {});
    var REF = ((this.d.ref || {}).units || {}), EREF = ((this.d.ref || {}).eunits || {});
    var HTALL = ((this.d.howto || {}).procs || {}), UCAT = { 'For the office': 1, 'Quality checks': 1, 'Cleaning & care': 1, 'Romexis quick reference': 1 }, HT = {}, HU = {};
    Object.keys(HTALL).forEach(function (u) { HTALL[u].forEach(function (p) { if (UCAT[p.cat]) HU[u] = 1; else HT[u] = 1; }); });
    // By symptom (symptoms.py): after How To on every unit that has symptoms
    var SY = this.d.symptoms || {}, symTab = function (u, list) { if (!SY[u]) return list; var i = -1; list.forEach(function (t, j) { if (t[0] === 'howto') i = j; }); var out = list.slice(); out.splice(i < 0 ? out.length : i + 1, 0, ['symptom', 'By symptom']); return out; };
    var TABS = { pm: [['version', 'Version lookup'], ['upgrade', 'Upgrade planner'], ['matrix', 'Version history'], ['grid', 'Support grid'], ['qn', 'Quality notifications'], ['history', 'Issue history'], ['hardware', 'Hardware & serials']].concat(PARTS[s.u] ? [['parts', 'Spare parts']] : []).concat(REF[s.u] ? [['ref', 'Reference']] : []).concat(HT[s.u] ? [['howto', 'How To']] : []).concat(HU[s.u] ? [['enduser', 'End user steps']] : []).concat(EREF[s.u] ? [['eref', 'End user reference']] : []).concat(window.PMREF_PRISM_HTML && ['promax', 'proone', 'prosensor'].indexOf(s.u) >= 0 ? [['logs', 'Log analysis']] : []),
      viso: [['version', 'Version lookup'], ['upgrade', 'Upgrade planner'], ['matrix', 'Version history'], ['grid', 'Support grid'], ['qn', 'Quality notifications'], ['history', 'Issue history']].concat(this.vi && this.vi.hardware ? [['hardware', 'Hardware & serials']] : []).concat(PARTS.viso ? [['parts', 'Spare parts']] : []).concat(REF.viso ? [['ref', 'Reference']] : []).concat(HT.viso ? [['howto', 'How To']] : []).concat(HU.viso ? [['enduser', 'End user steps']] : []).concat(EREF.viso ? [['eref', 'End user reference']] : []).concat(window.PMREF_PRISM_HTML ? [['logs', 'Log analysis']] : []),
      reco: [['version', 'Models'], ['upgrade', 'Can it run…?'], ['matrix', 'Support grid'], ['qn', 'Quality notices']].concat(PARTS.reco ? [['parts', 'Spare parts']] : []).concat(this.rc && this.rc.logins ? [['logins', 'Logins & access']] : []).concat(REF.reco ? [['ref', 'Reference']] : []).concat(HT.reco ? [['howto', 'How To']] : []).concat(HU.reco ? [['enduser', 'End user steps']] : []),
      rx: [['version', 'Version lookup'], ['upgrade', 'Upgrade planner'], ['matrix', 'Version history'], ['grid', 'Support grid'], ['qn', 'Quality notifications'], ['history', 'Issue history'], ['libs', 'Implant libraries']].concat(REF.rx ? [['ref', 'Reference']] : []).concat(HT.rx ? [['howto', 'How To']] : []).concat(HU.rx ? [['enduser', 'End user steps']] : []) };
    var tabs = symTab(s.u, TABS[s.prod]).concat([['manuals', 'Manual library']]);
    if (!tabs.some(function (t) { return t[0] === s.tab; })) s.tab = tabs.some(function (t) { return t[0] === 'howto'; }) ? 'howto' : 'version';
    var MODNAME = { promax: 'Planmeca ProMax', proone: 'Planmeca ProOne', prosensor: 'Planmeca ProSensor & Dixi', prox: 'Planmeca ProX', reco: 'Reconstruction PCs', rx: 'Planmeca Romexis', viso: 'Planmeca Viso' };
    var usel = '<button type="button" class="pmref-helpbtn' + (s.help ? ' on' : '') + '" aria-pressed="' + (s.help ? 'true' : 'false') + '" title="New to PURA? Where everything is, and how to find it">Start here</button>' +
      '<button type="button" class="pmref-sysbtn' + (s.sys ? ' on' : '') + '" aria-pressed="' + (s.sys ? 'true' : 'false') + '" title="About PURA, what this copy contains, and a check for missing manuals">System</button>';
    // main tabs, Service first; sub-tabs in the same fixed order on every unit (not alphabetical), so each sits in the same place everywhere
    var GRPTIP = { 'Service': 'Step-by-step guides, reference facts, spare parts, hardware and log analysis for servicing the unit', 'Compatibility': 'Versions, upgrades and what works with what (Romexis, operating systems, PCs)', 'Known issues': 'Quality notifications and the known issues listed in the bulletins', 'End user': 'What the office staff need: step-by-step tasks and technique values' };
    var TABTIP = function (k) { return tabTip(k, s.prod); };
    var TGROUP = [['Service', ['howto', 'symptom', 'ref', 'parts', 'hardware', 'logins', 'logs', 'manuals']], ['Compatibility', ['version', 'upgrade', 'grid', 'matrix', 'libs']], ['Known issues', ['qn', 'history']], ['End user', ['enduser', 'eref']]];
    // four main tabs (one per group); only the chosen group's sub-tabs show. Every sub-tab button stays in the DOM (hidden rows) for links and tests.
    var GRP = TGROUP.map(function (g) { return { name: g[0], tabs: tabs.filter(function (t) { return g[1].indexOf(t[0]) >= 0; }).sort(function (a, b) { return g[1].indexOf(a[0]) - g[1].indexOf(b[0]); }) }; }).filter(function (g) { return g.tabs.length; });
    var curG = GRP.filter(function (g) { return g.tabs.some(function (t) { return t[0] === s.tab; }); })[0] || GRP[0];
    s.grpTab = s.grpTab || {}; if (curG) s.grpTab[curG.name] = s.tab;
    var tabBtns = '<nav class="pmref-maintabs" role="tablist" aria-label="Sections">' + GRP.map(function (g) {
      var first = s.grpTab[g.name] && g.tabs.some(function (t) { return t[0] === s.grpTab[g.name]; }) ? s.grpTab[g.name] : g.tabs[0][0];
      return '<button type="button" role="tab" class="pmref-mtab' + (g === curG ? ' on' : '') + '" aria-selected="' + (g === curG) + '" data-grp="' + esc(g.name) + '" data-first="' + first + '" title="' + esc((GRPTIP[g.name] || '') + ' (right-click to preview)') + '">' + esc(g.name) + '</button>';
    }).join('') + '</nav>' + GRP.map(function (g) {
      return '<nav class="pmref-tabs pmref-subtabs"' + (g === curG ? '' : ' hidden') + ' aria-label="' + esc(g.name) + '">' + g.tabs.map(function (t) { return '<button type="button" class="pmref-tab' + (t[0] === s.tab ? ' on' : '') + '" data-tab="' + t[0] + '" title="' + esc(TABTIP(t[0]) + ' (right-click to preview)') + '">' + t[1] + '</button>'; }).join('') + '</nav>';
    }).join('');
    var seg = function (cls, attr, list, cur) {
      return '<div class="pmref-segs">' + list.map(function (u) { return '<button type="button" class="pmref-seg ' + cls + (u[0] === cur ? ' on' : '') + '" ' + attr + '="' + u[0] + '">' + esc(u[1]) + '</button>'; }).join('') + '</div>';
    };
    var ctrl = '';
    if (s.prod === 'pm') {
      if (s.tab === 'version') ctrl += '<label class="pmref-field"><span>Imaging Package</span><select class="pmref-vsel">' + this.order.slice().reverse().map(function (v) {
        var tm = self.pk[v].team; return '<option value="' + esc(v) + '"' + (v === s.v ? ' selected' : '') + '>' + esc(self.vlabel(v)) + ' (' + esc(self.pk[v].bulletin) + ')' + self.vflagTag('pm', v, tm) + '</option>'; }).join('') + '</select></label>';
      if (s.u === 'promax' && ['parts', 'ref', 'howto', 'enduser', 'eref'].indexOf(s.tab) >= 0) {
        var MM = (this.d.howto.models || {}).promax || [], mcur = this.htModel() || 'all';
        ctrl += '<label class="pmref-field"><span>ProMax model</span><select class="pmref-htmodel-sel">' + MM.map(function (m) { return '<option value="' + m[0] + '"' + (mcur === m[0] ? ' selected' : '') + '>' + esc(m[1]) + '</option>'; }).join('') + '</select></label><div class="pmref-small pmref-muted" style="align-self:end">Hides parts, procedures and tables for other models. Remembered on this computer.</div>';
      }
      if (s.u === 'prosensor' && ['parts', 'ref', 'howto', 'enduser', 'eref', 'symptom'].indexOf(s.tab) < 0) ctrl += '<div class="pmref-field"><span>Sensor</span>' + seg('', 'data-unit', [['prosensor', 'ProSensor'], ['dixi', 'Dixi']], s.unit) + '</div>';
      if (['hardware', 'parts', 'ref', 'howto', 'enduser', 'eref', 'grid', 'logs', 'manuals', 'symptom'].indexOf(s.tab) < 0) ctrl += '<label class="pmref-check"><input type="checkbox" class="pmref-shared"' + (s.shared ? ' checked' : '') + '> include shared workstation / DIDAPI items</label>';
    } else if (s.prod === 'viso') {
      if (s.tab === 'version') ctrl += '<label class="pmref-field"><span>Viso package</span><select class="pmref-visel">' + this.vi.order.slice().reverse().map(function (v) {
        var tm = self.vk[v].team; return '<option value="' + esc(v) + '"' + (v === s.vv ? ' selected' : '') + '>' + esc(self.vislabel(v)) + ' (' + esc(self.vk[v].bulletin) + ')' + self.vflagTag('viso', v, tm) + '</option>'; }).join('') + '</select></label>';
      if (['hardware', 'parts', 'ref', 'howto', 'enduser', 'eref', 'grid', 'logs', 'manuals', 'symptom'].indexOf(s.tab) < 0) ctrl += '<div class="pmref-field"><span>Viso model</span>' + seg('', 'data-model', [['all', 'All models'], ['G1', 'G1'], ['G3', 'G3'], ['G5', 'G5'], ['G7', 'G7'], ['v2', 'v2 hardware']], s.model) + '</div>';
    } else if (s.prod === 'reco') {
      if (s.tab === 'version') ctrl += '<div class="pmref-field"><span>Used with</span>' + seg('', 'data-rprod', [['all', 'ProMax + Viso'], ['ip', 'ProMax'], ['viso', 'Viso']], s.rprod) + '</div><div class="pmref-field"><span>Status</span>' + seg('', 'data-rstat', [['all', 'All'], ['current', 'Supported'], ['retired', 'Retired']], s.rstat) + '</div>';
      else ctrl += '<div class="pmref-small pmref-muted">Includes the US policy ending support for every Dell T5810 after IP 21.1 / Viso 18.2: [[T5810 policy]]</div>';
    } else {
      if (s.tab === 'version') ctrl += '<label class="pmref-field"><span>Romexis release</span><select class="pmref-rsel">' + this.rx.order.slice().reverse().map(function (v) {
        var r = self.rk[v]; return '<option value="' + esc(v) + '"' + (v === s.rv ? ' selected' : '') + '>' + esc(r.label) + (r.label !== v ? ' (official ' + esc(v) + ')' : '') + ' - ' + esc(r.bulletin) + '</option>'; }).join('') + '</select></label>';
      if (['grid', 'manuals', 'symptom'].indexOf(s.tab) < 0) ctrl += '<div class="pmref-field"><span>Show info for</span>' + seg('', 'data-os', [['all', 'Windows + macOS'], ['win', 'Windows'], ['mac', 'macOS']], s.os) + '</div>';
    }
    var V = {
      pm: { manuals: 'viewManuals', grid: 'viewGrid', logs: 'viewLogs', version: 'viewVersion', upgrade: 'viewUpgrade', matrix: 'viewMatrix', qn: 'viewQN', history: 'viewHistory', hardware: s.u === 'promax' ? 'viewHardware' : 'viewUnitHardware', parts: 'viewParts', ref: 'viewRef', howto: 'viewHowTo', symptom: 'viewSymptom', enduser: 'viewHowTo', eref: 'viewRef', enduser: 'viewHowTo', eref: 'viewRef' },
      viso: { manuals: 'viewManuals', grid: 'viewGrid', logs: 'viewLogs', version: 'viewViso', upgrade: 'viewVisoUpgrade', matrix: 'viewVisoMatrix', qn: 'viewVisoQN', history: 'viewHistory', hardware: 'viewVisoHardware', parts: 'viewParts', ref: 'viewRef', howto: 'viewHowTo', symptom: 'viewSymptom', enduser: 'viewHowTo', eref: 'viewRef', enduser: 'viewHowTo', eref: 'viewRef' },
      reco: { manuals: 'viewManuals', version: 'viewRecoModels', upgrade: 'viewRecoCheck', matrix: 'viewRecoMatrix', qn: 'viewRecoQN', logins: 'viewRecoLogins', parts: 'viewParts', ref: 'viewRef', howto: 'viewHowTo', symptom: 'viewSymptom', enduser: 'viewHowTo', eref: 'viewRef', enduser: 'viewHowTo', eref: 'viewRef' },
      rx: { manuals: 'viewManuals', grid: 'viewGrid', version: 'viewRomexis', upgrade: 'viewRxUpgrade', matrix: 'viewRxMatrix', qn: 'viewRxQN', history: 'viewHistory', libs: 'viewRxLibs', ref: 'viewRef', howto: 'viewHowTo', symptom: 'viewSymptom', enduser: 'viewHowTo', eref: 'viewRef', enduser: 'viewHowTo', eref: 'viewRef' }
    };
    var body = s.help ? this.viewHelp(tabs, GRP, GRPTIP) : s.sys ? this.viewSystem(UB, MODNAME) : this[V[s.prod][s.tab]]();
    var PU = (this.d.parts || {})[s.u];
    var counts = (PU ? PU.rows.length + ' spare part numbers, ' : '') + (s.prod === 'pm' ? this.d.packages.filter(function (p) { return !p.sheet_only; }).length + ' Imaging Package bulletins (+ team matrix), ' + this.d.qn.length + ' quality notifications'
      : s.prod === 'viso' ? this.vi.packages.filter(function (p) { return !p.sheet_only; }).length + ' Viso package bulletins (+ team matrix), ' + this.vi.qn.length + ' quality notifications'
      : s.prod === 'reco' ? this.rc.models.length + ' reconstruction PC models, ' + this.rc.qn.length + ' related quality notices'
      : this.rx.releases.length + ' Romexis bulletins, ' + this.rx.qn.length + ' quality notifications, ' + this.rx.libs.length + ' implant libraries');
    var missing = s.prod === 'pm' ? this.d.missing_refs : s.prod === 'viso' ? (this.vi.missing || []) : [];
    this.root.innerHTML =
      '<div class="pmref">' +
      '<div class="pmref-banner"><div class="pmref-bannerl"><div class="pmref-app">PURA &middot; Planmeca Unified Reference App' + (this.d.app ? ' &middot; <a href="#" class="pmref-verlink" title="What changed in this version (opens the System page)">v' + esc(this.d.app.version) + '</a>' : '') + '</div><div class="pmref-title pmref-module">' + esc(s.help ? 'Start here' : s.sys ? 'System' : (MODNAME[s.u] || s.u)) + '</div>' +
      '<div class="pmref-sub">' + (s.help ? 'Where everything is in PURA, and the quickest way to what you need' : s.sys ? 'About the app, what it contains, and a check for missing manuals' : counts + ' &middot; extracted ' + esc(this.d.generated)) + '</div></div>' +
      '<div class="pmref-bannerr">' + usel + '<div class="pmref-head">' +
      '<details class="pmref-dispmenu"><summary title="Theme, colour-blind safe mode, text size, fold or unfold sections">Display</summary><div class="pmref-themes"><span>Theme</span>' +
      [['light', 'Light'], ['dark', 'Dark']].map(function (t) { return '<button type="button" class="pmref-theme' + (self.theme === t[0] ? ' on' : '') + '" data-theme="' + t[0] + '">' + t[1] + '</button>'; }).join('') +
      '<button type="button" class="pmref-cbtog' + (self.cb ? ' on' : '') + '" aria-pressed="' + (self.cb ? 'true' : 'false') + '" title="Colours that stay distinct with colour blindness, plus symbols and border styles on every status">Colour-blind safe</button>' +
      '<span>Text size</span><button type="button" class="pmref-zoom" data-z="-1" title="Smaller text" aria-label="Smaller text">A&minus;</button><span class="pmref-zoomv">' + Math.round(self.zoom * 100) + '%</span><button type="button" class="pmref-zoom" data-z="1" title="Larger text" aria-label="Larger text">A+</button><span>Sections</span><button type="button" class="pmref-foldall" data-fold="shut">Collapse all</button><button type="button" class="pmref-foldall" data-fold="open">Expand all</button></div></details></div></div></div>' +
      (s.sys ? '' : this.tcBar(UB, MODNAME)) + (s.sys || s.help ? '' : this.extrasHtml(tabs, 'search') + tabBtns + this.extrasHtml(tabs, 'crumb') + (ctrl ? '<div class="pmref-controls">' + ctrl + '</div>' : '')) + '<div class="pmref-body">' + body + '</div>' +
      '<button type="button" class="pmref-totop" title="Back to top" aria-label="Back to top">&uarr; Top</button>' +
      '<div class="pmref-foot">Summaries are extracted from Planmeca technical bulletins. Where team notes and a bulletin disagree, the official bulletin takes precedence. Always confirm against the source bulletin before acting.' +
      (missing.length ? ' Not in this dataset: ' + esc(missing.join('; ')) + '.' : '') + '</div></div>';
    // [[T5810 policy]] in any data text -> a link to the policy page (text nodes only, never attributes)
    // [[Dell warranty]] -> Dell's support page (enter the service tag there), opened outside the app
    var MK = { '[[T5810 policy]]': function () { var a = document.createElement('a'); a.href = '#'; a.className = 'pmref-gopolicy'; a.textContent = 'Why? T5810 support policy'; return a; },
      '[[Dell warranty]]': function () { var a = document.createElement('a'); a.href = 'https://www.dell.com/support/home/en-us'; a.target = '_blank'; a.rel = 'noopener'; a.className = 'pmref-ext'; a.textContent = 'Check Dell warranty (opens dell.com) \u2197'; return a; } };
    Object.keys(MK).forEach(function (tok) {
      if (self.root.innerHTML.indexOf(tok) < 0) return;
      var tw = document.createTreeWalker(self.root, NodeFilter.SHOW_TEXT), tn, hits = [];
      while ((tn = tw.nextNode())) if (tn.nodeValue.indexOf(tok) >= 0) hits.push(tn);
      hits.forEach(function (n) {
        var parts = n.nodeValue.split(tok), f = document.createDocumentFragment();
        parts.forEach(function (t, i) { if (i) f.appendChild(MK[tok]()); if (t) f.appendChild(document.createTextNode(t)); });
        n.parentNode.replaceChild(f, n);
      });
    });
    this.bind();
    this.bindTc();
    this.bindExtras();
    this.bindLogs();
    if (s.tab === 'grid') this.bindGrid();
    if (s.tab === 'manuals') this.bindManuals();
    if (s.tab === 'symptom' && !s.sys) this.bindSymptom();
    if (!this._peekRoot) { this._peekRoot = true; this.bindPeek(); }
    this.writeHash();
    if (!s.sys) try { localStorage.setItem('pmref-last', JSON.stringify({ u: s.u, tab: s.tab })); } catch (e) { /* no storage */ }
  };

  // ---- System page: about the app, what is in it, and the manual check ----
  var MAN_RX = /manual|Manual|Wiring diagram|instructions|retrofit|Users|Device Tool|technical guide|QA Tests|^Planmeca_(ProMax|ProOne|ProX|Viso)\.pdf$|30024964|30004935|30008096/;
  function zipFor(f) { // mirrors tauri/make_zips.sh
    if (!MAN_RX.test(f) || /^[A-Z]{1,3}-[0-9]/.test(f)) return 'planmeca-ref-portable-windows.zip (the app download)';
    if (/ProMax|ProCeph|Device Tool|^Planmeca_ProMax/.test(f)) return 'planmeca-ref-manuals-promax.zip';
    if (/Viso/.test(f)) return 'planmeca-ref-manuals-viso.zip';
    if (/ProOne|ProX|ProSensor|Romexis|technical guide|30024964|30004935|30008096/.test(f)) return 'planmeca-ref-manuals-other.zip';
    return 'not in any download: ask the app owner';
  }
  App.prototype.docRefs = function () {
    if (this._docRefs) return this._docRefs;
    var out = {}, seen = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (seen) { if (seen.has(o)) return; seen.add(o); }
      if (Array.isArray(o)) { o.forEach(walk); return; }
      ['pdf', 'file'].forEach(function (k) {
        var f = o[k]; if (typeof f !== 'string' || !/\.pdf$/i.test(f)) return;
        var r = out[f] || (out[f] = { n: 0, labels: {} }); r.n++;
        var lab = o.id || o.bulletin || o.code || o.title || o.name; if (lab && typeof lab === 'string') r.labels[lab] = 1;
      });
      Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') walk(o[k]); });
    })(this.d);
    return (this._docRefs = out);
  };
  // ---- Start here: a short tour for new users (only the app's own layout and labels; no technical content)
  App.prototype.viewHelp = function (tabs, GRP, GRPTIP) {
    var s = this.s, U = UNITNAME[s.u] || s.u, hasSym = ((this.d.symptoms || {})[s.u] || []).length;
    var sec = function (id, t, body) { return '<section class="pmref-help"><h3 data-fold="help-' + id + '">' + t + '</h3>' + body + '</section>'; };
    var go = function (tab, label) { return tabs.some(function (x) { return x[0] === tab; }) ? '<a href="#" class="pmref-helpgo" data-tab="' + tab + '">' + label + '</a>' : label; };
    return '<div class="pmref-small" style="margin-bottom:10px">PURA is the team\'s offline reference for Planmeca units: the manuals and bulletins, rewritten into steps and checks, with every fact linked to its source page. Everything below is for the unit chosen at the top right (now: <b>' + esc(U) + '</b>).</div>' +
      sec('ways', 'Three ways in', '<ol class="pmref-htlist">' +
        '<li><b>Something is wrong?</b> ' + (hasSym ? go('symptom', 'By symptom') : 'By symptom') + ' (Service section): pick what the office reports, such as no exposure, dark images or a code on the display, and get the guides, code groups and boards to look at, in order.</li>' +
        '<li><b>You know a name, code or part number?</b> Use the search box at the top (press <kbd>/</kbd> from anywhere). It searches guides, error codes, spare parts, release notes, known issues and the text of every manual page. The list beside it searches this tab only, this unit (the default) or all units. Type an error code, such as E628, and it comes first in the list.</li>' +
        '<li><b>You want to browse?</b> Use the four sections under the search box, described below.</li></ol>') +
      sec('layout', 'Where everything is', GRP.map(function (g) {
        return '<h4>' + esc(g.name) + '</h4><div class="pmref-small pmref-muted">' + esc(GRPTIP[g.name] || '') + '</div><ul class="pmref-htlist">' +
          g.tabs.map(function (t) { return '<li>' + go(t[0], '<b>' + esc(t[1]) + '</b>') + ': ' + esc(tabTip(t[0], s.prod)) + '</li>'; }).join('') + '</ul>';
      }).join('')) +
      sec('guides', 'Using a guide', '<ul class="pmref-htlist">' +
        '<li>' + go('howto', '<b>How To</b>') + ' lists guides by category (Calibrations, Installation ...), some split into groups such as Dimax pan, SmartPan and 3D. The <b>Filter this list</b> box only filters that page.</li>' +
        '<li>A guide opens every stage on one page, in order. Tick a stage when it is done: it folds away, and the ticks are kept on this computer. <b>Print</b> gives a paper copy.</li>' +
        '<li><b>Sub-articles</b> are small pages that are one part of a bigger task (for example the ceph calibration tools). They are listed on the main guide, and each one says what it is <b>Part of</b>.</li>' +
        '<li>Click a section heading to fold or unfold it. <b>Display</b> (top right) has Collapse all and Expand all.</li>' +
        '<li>&#9734; <b>Add to favourites</b> (next to the page name) keeps a page in the Favourites row; recent pages are listed beside it. The arrows at the left go back and forward.</li>' +
        '<li>Right-click a tab, guide or article to preview it without opening it.</li></ul>') +
      sec('trust', 'What the labels mean', '<ul class="pmref-htlist">' +
        '<li>Each step ends with its source, such as <span class="pmref-srctag">p.142</span>. Click it to open the manual at that page with the passage highlighted.</li>' +
        '<li>Official Planmeca documents win. Where team notes disagree with them, both are shown and the official one is named.</li>' +
        '<li><b>Sources differ (newest followed):</b> two Planmeca documents disagree; the guide follows the newer one and shows both, with their dates.</li>' +
        '<li><b>Interpretation (verify):</b> the app\'s own reading, not a Planmeca statement. Check it before relying on it.</li>' +
        '<li><b>Team</b> tags mark the team\'s field knowledge, kept apart from Planmeca\'s instructions.</li>' +
        '<li>Version banners (Not recommended, Warning, Worth knowing) are the team\'s decisions about software versions.</li></ul>') +
      sec('display', 'Display and reading', '<div class="pmref-small"><b>Display</b> (top right): light or dark theme, colour-blind safe colours (statuses also get symbols and border styles), and text size (A&minus; / A+).</div>') +
      sec('report', 'Found a mistake?', '<div class="pmref-small">Tell the app owner, with the version number from the top of the screen (it opens the change log) and the page. Corrections go into the next release.</div>');
  };
  App.prototype.viewSystem = function (UB, MODNAME) {
    var d = this.d, vi = this.vi || {}, rx = this.rx || {}, rc = this.rc || {};
    var n = function (a) { return (a || []).length; };
    var parts = 0; Object.keys(d.parts || {}).forEach(function (u) { parts += n((d.parts[u] || {}).rows); });
    var procs = 0; Object.keys((d.howto || {}).procs || {}).forEach(function (u) { procs += n(d.howto.procs[u]); });
    var docs = Object.keys(this.docRefs()).length;
    var row = function (a, b) { return '<tr><th>' + esc(a) + '</th><td>' + b + '</td></tr>'; };
    return '<section class="pmref-sys"><h3>About PURA</h3>' +
      '<p>The Planmeca Unified Reference App (PURA) combines the official Planmeca documentation in one place. It cross-references known issues across every technical bulletin we have, together with the technical, user and calibration manuals, so a technician can see what applies to one unit and version without opening each document.</p>' +
      '<ul class="pmref-sysrules"><li>Official Planmeca documents win. Where team notes disagree, both are shown and the bulletin takes precedence.</li>' +
      '<li>Every fact links to the page it came from. Anything that is our interpretation is labelled as such.</li>' +
      '<li>Only information for the selected unit is shown.</li>' +
      '<li>Everything runs on this computer from one folder; nothing is sent anywhere. Log analysis reads a logs folder you copy here; equipment logs hold no patient data.</li></ul>' +
      (d.app ? '<h3 id="pmref-changelog">Version and change log</h3><p><b>PURA v' + esc(d.app.version) + '</b> &middot; built ' + esc(d.app.date) + '. When you report a problem, please give this version number.</p>' +
        d.app.log.map(function (e, i) { return '<details class="pmref-det pmref-cl"' + (i === 0 ? ' open' : '') + '><summary><b>v' + esc(e.v) + '</b> <span class="pmref-muted">' + esc(e.date) + '</span></summary><ul>' + e.items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></details>'; }).join('') : '') +
      '<h3>What this copy contains</h3><table class="pmref-systab"><tbody>' +
      (d.app ? row('PURA version', 'v' + esc(d.app.version) + ' (' + esc(d.app.date) + ')') : '') + row('Data extracted', esc(d.generated)) +
      row('Units and modules', esc(UB.map(function (p) { return MODNAME[p[0]] || p[1]; }).join(', '))) +
      row('Imaging Package bulletins', d.packages.filter(function (p) { return !p.sheet_only; }).length) +
      (vi.packages ? row('Viso package bulletins', vi.packages.filter(function (p) { return !p.sheet_only; }).length) : '') +
      (rx.releases ? row('Romexis release bulletins', n(rx.releases)) : '') +
      (rc.models ? row('Reconstruction PC models', n(rc.models)) : '') +
      row('Quality notifications', n(d.qn) + n(vi.qn) + n(rx.qn) + n(rc.qn)) +
      row('Spare part rows', parts) +
      row('How To and end-user procedures', procs) +
      row('Documents referenced', docs + ' PDFs') +
      '</tbody></table>' +
      '<h3>Manual check</h3><p class="pmref-small">Checks the docs folder for every PDF this app links to. A missing manual means its links won\'t open.</p>' +
      '<button type="button" class="pmref-mcheck">Check again</button><div class="pmref-mresult" aria-live="polite"></div>' +
      '<h3>This computer</h3><p class="pmref-small">Theme, text size, favourites, recent items, folded sections and ticked steps are saved in this browser profile only. Press <kbd>/</kbd> anywhere to search.</p>' +
      '<button type="button" class="pmref-resetset">Reset saved settings</button></section>';
  };
  App.prototype.manualCheck = function () {
    var self = this, box = this.root.querySelector('.pmref-mresult');
    if (!box) return;
    if (!this.opts.viewer) { box.innerHTML = '<p class="pmref-muted">The manual check runs in the installed app. This preview has no docs folder.</p>'; return; }
    var refs = this.docRefs(), names = Object.keys(refs).sort(), missing = [], done = 0, i = 0, run = ++this._mcRun;
    box.innerHTML = '<p class="pmref-muted">Checking ' + names.length + ' documents…</p>';
    var base = new URL(this.opts.viewer, location.href);
    var finish = function () {
      if (run !== self._mcRun || !self.root.contains(box)) return;
      if (!missing.length) { box.innerHTML = '<p class="pmref-ok">✓ All ' + names.length + ' documents are in the docs folder.</p>'; return; }
      var byZip = {}; missing.forEach(function (f) { (byZip[zipFor(f)] = byZip[zipFor(f)] || []).push(f); });
      box.innerHTML = '<p class="pmref-warnline">▲ ' + missing.length + ' of ' + names.length + ' documents are missing from the docs folder.</p>' +
        '<p class="pmref-small">To add them: put the zip named below next to the PlanmecaRef app folder (or in Downloads) and double-click <b>Add manuals.cmd</b> in the app folder.</p>' +
        Object.keys(byZip).sort().map(function (z) {
          return '<details class="pmref-mzip" open><summary>' + esc(z) + ' &middot; ' + byZip[z].length + ' missing</summary><table class="pmref-systab"><thead><tr><th>Missing file</th><th>Used by</th></tr></thead><tbody>' +
            byZip[z].map(function (f) { var stem = f.replace(/\.pdf$/i, ''), L = Object.keys(refs[f].labels).filter(function (l) { return l !== stem && l !== f; }).sort(); return '<tr><td>' + esc(f) + '</td><td class="pmref-small">' + esc(L.slice(0, 6).join(', ') + (L.length > 6 ? ' and ' + (L.length - 6) + ' more' : '') || refs[f].n + (refs[f].n === 1 ? ' link' : ' links') + ' in the app') + '</td></tr>'; }).join('') +
            '</tbody></table></details>';
        }).join('');
    };
    var probe = function (f, cb) {
      var x = new XMLHttpRequest(), fin = false, end = function (ok) { if (fin) return; fin = true; try { x.abort(); } catch (e) { /* gone */ } cb(ok); };
      var url = new URL('../docs/' + encodeURIComponent(f), base).href, http = /^https?:/.test(location.protocol);
      x.open(http ? 'HEAD' : 'GET', url, true);
      x.onprogress = function () { end(x.status === 0 || (x.status >= 200 && x.status < 300)); };
      x.onload = function () { end(x.status === 0 || (x.status >= 200 && x.status < 300)); };
      x.onerror = function () { end(false); };
      try { x.send(); } catch (e) { end(false); }
    };
    var next = function () {
      if (run !== self._mcRun) return;
      if (i >= names.length) return;
      var f = names[i++];
      probe(f, function (ok) { if (!ok) missing.push(f); done++; if (done === names.length) finish(); else next(); });
    };
    if (!names.length) { box.innerHTML = '<p class="pmref-muted">No documents referenced.</p>'; return; }
    for (var k = 0; k < 8; k++) next();
  };

  App.prototype.bind = function () {
    var self = this, r = this.root;
    var each = function (sel, fn) { Array.prototype.forEach.call(r.querySelectorAll(sel), fn); };
    var go = function () { self.render(); self.root.scrollIntoView({ behavior: 'smooth' }); };
    each('.pmref-usel', function (el) { el.onchange = function () { var u = el.value; if (!PRODOF[u]) return; self.s.sys = false; self.s.help = false; self.s.u = u; self.s.prod = PRODOF[u]; if (PRODOF[u] === 'pm') self.s.unit = u; self.render(); }; });
    each('.pmref-verlink', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.help = false; self.s.sys = true; self.render(); self.manualCheck(); setTimeout(function () { var h = self.root.querySelector('#pmref-changelog'); if (h) h.scrollIntoView(); }, 30); }; });
    each('.pmref-sysbtn', function (b) { b.onclick = function () { self.s.help = false; self.s.sys = !self.s.sys; self.render(); if (self.s.sys) self.manualCheck(); }; });
    // Start here page, the first-visit hint and the By symptom shortcuts
    each('.pmref-helpbtn, .pmref-gohelp', function (b) { b.onclick = function (e) { e.preventDefault(); self.s.sys = false; self.s.help = b.classList.contains('pmref-gohelp') ? true : !self.s.help; self.store('pmref-starthint', 1); go(); }; });
    each('.pmref-starthint-x', function (b) { b.onclick = function () { self.store('pmref-starthint', 1); var x = b.closest('.pmref-starthint'); if (x) x.remove(); }; });
    each('.pmref-gosym', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.help = false; self.s.sys = false; self.s.tab = 'symptom'; go(); }; });
    each('.pmref-helpgo', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.help = false; self.s.sys = false; self.s.tab = a.getAttribute('data-tab'); go(); }; });
    each('.pmref-mcheck', function (b) { b.onclick = function () { self.manualCheck(true); }; });
    each('.pmref-resetset', function (b) { b.onclick = function () {
      if (!window.confirm('Reset saved settings on this computer (theme, text size, favourites, recent items, folded sections, ticked steps)?')) return;
      try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('pmref-') === 0) localStorage.removeItem(k); }); } catch (e) { /* no storage */ }
      location.hash = ''; location.reload(); }; });
    each('.pmref-theme', function (b) { b.onclick = function () { self.setTheme(b.getAttribute('data-theme')); }; });
    var key = function (h3) { return self.s.u + '|' + self.s.tab + '|' + (self.s.tab === 'howto' ? (self.s.htpg || self.s.htp || 'idx') + '|' : '') + (h3.getAttribute('data-fold') || h3.textContent.replace(/\d+\s*$/, '').trim()); };
    each('section > h3', function (h3) {
      h3.classList.add('pmref-fold');
      var sec = h3.parentNode, k = key(h3);
      var dflt = /^kind-/.test(h3.getAttribute('data-fold') || '') || h3.getAttribute('data-dflt') === 'shut';  // long page lists on the How To home and done stages start collapsed
      if (self.shut[k] || (self.shut[k] === undefined && dflt)) sec.classList.add('pmref-shut');
      h3.onclick = function (e) {
        if (e.target.closest('a,button,input,select,label')) return;
        var on = !sec.classList.contains('pmref-shut'); sec.classList.toggle('pmref-shut', on);
        self.shut[k] = on ? 1 : 0; self.saveShut();
      };
    });
    each('.pmref-foldall', function (b) { b.onclick = function () {
      var shut = b.getAttribute('data-fold') === 'shut';
      each('section > h3.pmref-fold', function (h3) { h3.parentNode.classList.toggle('pmref-shut', shut); self.shut[key(h3)] = shut ? 1 : 0; });
      each('details', function (d) { d.open = !shut; });
      self.saveShut();
    }; });
    each('.pmref-tab', function (b) { b.onclick = function () { self.s.tab = b.getAttribute('data-tab'); self.render(); }; });
    each('.pmref-peekhint-x', function (b) { b.onclick = function () { self.store('pmref-peekhint', 1); var t = b.closest('.pmref-peekhint'); if (t) t.remove(); }; });
    each('.pmref-mtab', function (b) { b.onclick = function () { self.s.tab = b.getAttribute('data-first'); self.render(); }; });
    // external links open in the default browser: Tauri through its opener plugin; the installed portable app
    // (an Edge window on file://) through the pmref-open: handler that Install.cmd registers
    var installedPortable = location.protocol === 'file:' && /\/AppData\/Local\/PlanmecaRef\//i.test(decodeURIComponent(location.pathname));
    each('.pmref-ext', function (a) { a.onclick = function (e) {
      var T = window.__TAURI__;
      if (T && T.opener && T.opener.openUrl) { e.preventDefault(); T.opener.openUrl(a.href); return; }
      if (installedPortable) { e.preventDefault(); window.location.href = 'pmref-open:' + encodeURIComponent(a.href); }
    }; });
    each('.pmref-gopolicy', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.u = 'reco'; self.s.prod = PRODOF.reco; self.s.tab = 'ref'; self.s.erefFocus = 'Dell T5810 RecoPC: US support policy'; self.render(); }; });
    each('.pmref-hwlink', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.tab = 'hardware'; self.s.hwsec = 'boards'; go(); }; });
    each('.pmref-seg[data-hwsec]', function (b) { b.onclick = function () { self.s.hwsec = b.getAttribute('data-hwsec'); self.render(); }; });
    this.bindSerial();
    this.bindHistory();
    this.bindParts();
    this.bindRef();
    this.bindHowTo();
    each('.pmref-seg[data-unit]', function (b) { b.onclick = function () { self.s.unit = b.getAttribute('data-unit'); self.render(); }; });
    each('.pmref-seg[data-os]', function (b) { b.onclick = function () { self.s.os = b.getAttribute('data-os'); self.render(); }; });
    each('.pmref-seg[data-model]', function (b) { b.onclick = function () { self.s.model = b.getAttribute('data-model'); self.render(); }; });
    each('.pmref-vsel', function (el) { el.onchange = function () { self.s.v = el.value; self.render(); }; });
    each('.pmref-rsel', function (el) { el.onchange = function () { self.s.rv = el.value; self.render(); }; });
    each('.pmref-visel', function (el) { el.onchange = function () { self.s.vv = el.value; self.render(); }; });
    each('.pmref-from', function (el) { el.onchange = function () { self.s.from = el.value; self.render(); }; });
    each('.pmref-to', function (el) { el.onchange = function () { self.s.to = el.value; self.render(); }; });
    each('.pmref-rfrom', function (el) { el.onchange = function () { self.s.rfrom = el.value; self.render(); }; });
    each('.pmref-rto', function (el) { el.onchange = function () { self.s.rto = el.value; self.render(); }; });
    each('.pmref-vfrom', function (el) { el.onchange = function () { self.s.vfrom = el.value; self.render(); }; });
    each('.pmref-vto', function (el) { el.onchange = function () { self.s.vto = el.value; self.render(); }; });
    each('.pmref-seg[data-rprod]', function (b) { b.onclick = function () { self.s.rprod = b.getAttribute('data-rprod'); self.render(); }; });
    each('.pmref-seg[data-rstat]', function (b) { b.onclick = function () { self.s.rstat = b.getAttribute('data-rstat'); self.render(); }; });
    each('.pmref-seg[data-rcprod]', function (b) { b.onclick = function () { self.s.rcprod = b.getAttribute('data-rcprod'); self.render(); }; });
    each('.pmref-rmodel', function (el) { el.onchange = function () { self.s.rmodel = el.value; self.render(); }; });
    each('.pmref-ros', function (el) { el.onchange = function () { self.s.ros = el.value; self.render(); }; });
    each('.pmref-rcprod', function (el) { el.onchange = function () { self.s.rcprod = el.value; self.s.rtarget = ''; self.render(); }; });
    each('.pmref-rtarget', function (el) { el.onchange = function () { self.s.rtarget = el.value; self.render(); }; });
    each('.pmref-reveal', function (b) { b.onclick = function () {
      var on = b.getAttribute('data-on') === '1';
      Array.prototype.forEach.call(r.querySelectorAll('.pmref-secret'), function (sp) { sp.textContent = on ? '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022' : sp.getAttribute('data-secret'); });
      b.setAttribute('data-on', on ? '0' : '1'); b.textContent = on ? 'Reveal passwords' : 'Hide passwords'; }; });
    each('[data-logins]', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.prod = 'reco'; self.s.tab = 'logins'; go(); }; });
    each('.pmref-shared', function (el) { el.onchange = function () { self.s.shared = el.checked; self.render(); }; });
    each('[data-goto]', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.v = a.getAttribute('data-goto'); if (self.s.prod !== 'pm') { self.s.prod = 'pm'; self.s.u = 'promax'; } self.s.tab = 'version'; go(); }; });
    each('[data-rx]', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.rv = a.getAttribute('data-rx'); self.s.prod = 'rx'; self.s.tab = 'version'; go(); }; });
    each('[data-viso]', function (a) { a.onclick = function (e) { e.preventDefault(); self.s.vv = a.getAttribute('data-viso'); self.s.prod = 'viso'; self.s.tab = 'version'; go(); }; });
    each('.pmref-search', function (el) {
      el.oninput = function () {
        var term = el.value.toLowerCase();
        Array.prototype.forEach.call(r.querySelectorAll('[data-search]'), function (n) { n.style.display = !term || n.getAttribute('data-search').indexOf(term) >= 0 ? '' : 'none'; });
      };
    });
  };


  // --------------------------------------------------------------- version view
  App.prototype.viewVersion = function () {
    var self = this, s = this.s, p = this.pk[s.v], iv = this.idx[s.v];
    var u = s.unit, sh = s.shared;
    var pdfLink = p.pdf ? this.docLink('Open bulletin ' + p.bulletin + ' (PDF)', p.pdf, p.media) : '';
    var h = '<section class="pmref-hero"><div><h2>Imaging Package ' + esc(p.v) + '</h2>' +
      '<div class="pmref-meta">' + esc(p.bulletin) + ' &middot; ' + esc(p.date) + '</div></div><div>' + pdfLink + '</div></section>';

    h += this.vflagBanner('pm', s.v, p.team);
    var flags = this.d.flags.filter(function (f) { return f.v.indexOf(s.v) >= 0; });
    if (flags.length) {
      h += '<div class="pmref-flags"><div class="pmref-flags-h">Source discrepancies to be aware of</div><ul>' + flags.map(function (f) {
        return '<li>' + esc(f.text) + ' <span class="pmref-src">' + self.bulletinRef(f.src) + '</span></li>';
      }).join('') + '</ul></div>';
    }

    h += this.teamBox(p.team);
    // At a glance
    var unitCards = ['promax', 'proone', 'prosensor', 'dixi'].filter(function (k) { return u === 'all' || u === 'romexis' || u === k; }).map(function (k) {
      var st = p.units[k];
      var lbl = { yes: 'Supported', partial: 'Supported with limits', no: 'Not supported' }[st[0]];
      return '<div class="pmref-card pmref-st-' + st[0] + '"><div class="pmref-card-h">' + esc(UNIT_LABEL[k]) + '</div>' +
        '<div class="pmref-pill">' + lbl + '</div>' + (st[1] ? '<div class="pmref-small">' + esc(st[1]) + '</div>' : '') + '</div>';
    }).join('');
    var comp = Object.keys(p.components).filter(function (k) {
      if (u === 'all' || u === 'romexis') return true;
      if (u === 'promax') return /ProMax|RecoPC|Device|DIDAPI/.test(k);
      if (u === 'proone') return /ProOne|Device|DIDAPI/.test(k);
      if (u === 'prosensor') return /ProSensor|Device|DIDAPI/.test(k);
      if (u === 'prox') return /ProSensor|DIDAPI/.test(k);
      return /DIDAPI/.test(k);
    }).map(function (k) { return '<tr><th>' + esc(k) + '</th><td>' + esc(p.components[k]) + '</td></tr>'; }).join('');
    h += '<section><h3>At a glance</h3><h4>Update</h4><div class="pmref-sgrid pmref-gl2">' + this.glanceUpdate(p, u) + '</div><h4>Compatibility</h4><div class="pmref-sgrid pmref-gl2">' + this.glanceSoftware(p, 'IP') + unitCards +
      '</div>' + (p.series_note ? '<div class="pmref-small pmref-muted" style="margin:-4px 0 10px">' + esc(p.series_note) + '</div>' : '') + '<table class="pmref-kv">' + comp +
      (p.recopc_models && (u === 'all' || u === 'promax') ? '<tr><th>RecoPC models</th><td>' + esc(p.recopc_models) + '</td></tr>' : '') + '</table></section>';

    // Before you install: QNs + milestones
    var qns = this.d.qn.filter(function (q) { return q.affects.indexOf(s.v) >= 0 && matchUnit(q.units, u, sh); });
    var ms = this.d.milestones.filter(function (m) { return matchUnit(m.units, u, false) || u === 'all'; }).map(function (m) { return { m: m, st: self.milestoneState(m, s.v) }; })
      .filter(function (x) { return x.st.k !== 'yes' || u !== 'all'; });
    var H = this.d.hardware, hw = null;
    if (H && (u === 'all' || u === 'promax' || u === 'promax3d')) H.releases.forEach(function (r) { var l = (r.ip ? r.ip.split(/\s*&\s*/) : (r.ip_calc ? r.ip_calc.split(', ') : [])); if (l.indexOf(s.v) >= 0) hw = r; });
    if (hw) h += '<section><h3>ProMax hardware (PX-098P)</h3><div class="pmref-small"><b>ProMax SW ' + esc(hw.sw) + '</b> &middot; user interface: ' + esc(hw.gui) + ' &middot; Romexis at release: ' + esc(hw.rx) + (hw.note ? '<br>' + esc(hw.note) : '') + ' <a href="#" class="pmref-hwlink">PCB revisions, sensors &amp; feature requirements &rarr;</a></div></section>';
    h += '<section><h3>Before you install</h3>';
    if (qns.length) {
      h += qns.map(function (q) {
        return '<div class="pmref-qn"><div class="pmref-qn-h"><span class="pmref-badge red">Quality notification</span> ' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + '</div>' +
          '<div>' + esc(q.summary) + '</div><div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div>' +
          (q.fixed_in ? '<div class="pmref-fixline">Fixed in ' + (self.pk[q.fixed_in] ? self.vlink(q.fixed_in) : esc(self.vlabel(q.fixed_in)) + ' (bulletin not in dataset)') + '</div>' : '<div class="pmref-fixline open">No fixed version stated</div>') + '</div>';
      }).join('');
    } else {
      h += '<p class="pmref-muted">No quality notifications in the dataset target this version' + (u !== 'all' ? ' for this unit' : '') + '.</p>';
    }
    h += this.msTable(ms, this.vlabel(s.v));
    h += '</section>';

    // Calibration
    var pcal = p.calibration.filter(function (c) { return textForUnit(c, u); });
    if (pcal.length && (u === 'all' || u === 'promax' || u === 'proone')) {
      h += '<section><h3>Calibration when updating to this version</h3><ul>' + pcal.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></section>';
    }

    // Known issues
    var issues = p.issues.map(function (id) { return self.iss[id]; }).filter(function (i) { return matchUnit(i.units, u, sh); });
    var order = { conflict: 0, fixed: 1, dropped: 2, open: 3 };
    var rows = issues.map(function (i) { return { i: i, st: self.issueStatus(i, s.v) }; }).sort(function (a, b) { return order[a.st.kind] - order[b.st.kind]; });
    var fixTargets = {};
    rows.forEach(function (r) { if (r.st.target && !r.st.blocked) fixTargets[r.st.target] = (fixTargets[r.st.target] || 0) + 1; });
    var tgt = Object.keys(fixTargets).sort(function (a, b) { return self.idx[a] - self.idx[b]; });
    h += '<section><h3>Known issues in this version <span class="pmref-count">' + rows.length + '</span></h3>' +
      '<input class="pmref-search" type="search" placeholder="Filter issues and changes on this page…">' +
      (tgt.length ? '<div class="pmref-sum">Later releases that address issues below: ' + tgt.map(function (t) { return self.vlink(t) + ' (' + fixTargets[t] + ')'; }).join(' &middot; ') + '</div>' : '') +
      rows.map(function (r) {
        var i = r.i, span = i.listed_in.length ? self.vlabel(i.listed_in[0]) + ' &rarr; ' + self.vlabel(i.listed_in[i.listed_in.length - 1]) : '';
        return '<div class="pmref-issue pmref-k-' + r.st.kind + '" data-search="' + esc((i.title + ' ' + i.workaround).toLowerCase()) + '">' +
          '<div class="pmref-issue-h">' + esc(i.title) + ' ' + self.chips(i.units) + '</div>' +
          '<div class="pmref-small pmref-muted">Listed in bulletins: ' + span + ' (' + i.listed_in.length + ' releases)</div>' +
          '<div class="pmref-res">' + r.st.html + '</div>' +
          (i.workaround ? '<div class="pmref-small"><b>Workaround:</b> ' + esc(i.workaround) + '</div>' : '') + '</div>';
      }).join('') + (rows.length ? '' : '<p class="pmref-muted">No catalogued known issues for this selection.</p>') + '</section>';

    h += this.laterFixes('pm', s.v);
    // Important notes (verbatim)
    var pnotes = p.notes.filter(function (n) { return textForUnit(n, u); });
    if (pnotes.length) {
      h += '<details class="pmref-det"><summary>Important notes from the bulletin (' + pnotes.length + ')</summary><ul>' +
        pnotes.map(function (n) { return '<li data-search="' + esc(n.toLowerCase()) + '">' + self.bulletinRef(n) + '</li>'; }).join('') + '</ul></details>';
    }

    // Changes
    var ch = p.changes.filter(function (c) { return matchUnit(c.units, u, sh); });
    var groups = { Fixed: [], New: [], Change: [] };
    ch.forEach(function (c) { (groups[c.kind] || groups.Change).push(c); });
    h += '<details class="pmref-det" open><summary>What changed in this release (' + ch.length + ')</summary>' +
      ['Fixed', 'New', 'Change'].map(function (k) {
        if (!groups[k].length) return '';
        return '<h4>' + k + ' (' + groups[k].length + ')</h4><ul class="pmref-changes">' + groups[k].map(function (c) {
          return '<li data-search="' + esc((c.component + ' ' + c.text).toLowerCase()) + '"><span class="pmref-comp">' + esc(c.component) + '</span> ' + self.bulletinRef(c.text) + '</li>';
        }).join('') + '</ul>';
      }).join('') + (ch.length ? '' : '<p class="pmref-muted">No change entries for this selection.</p>') + '</details>';
    return h;
  };


  // --------------------------------------------------------------- fixes for bugs never announced (shown on every earlier release)
  App.prototype.histOk = function (P, x) {
    var s = this.s;
    if (P === 'pm') return matchUnit(x.units, s.unit, s.shared);
    if (P === 'viso') return this.modelOk(x.units);
    var o = Array.isArray(x.os) ? x.os[0] : x.os; return this.osOk(o);
  };
  App.prototype.fixStart = function (P, x) {
    var self = this, link = P === 'pm' ? function (v) { return self.vlink(v); } : P === 'viso' ? function (v) { return self.visolink(v); } : function (v) { return self.rxlink(v); };
    return x.start === 'stated' ? '<span class="pmref-tag new" title="The fix note itself names the version the bug was in">Affects from ' + link(x.found) + ' (stated in the fix)</span>'
      : '<span class="pmref-tag" title="Planmeca did not say when this bug started. Estimate: the release before the fix. It may be older.">Start not stated' + (x.est ? ' &middot; estimate ' + link(x.est) + ' or earlier' : '') + '</span>';
  };
  App.prototype.laterFixes = function (P, v) {
    var self = this, d = this.d, order = P === 'pm' ? d.order : P === 'viso' ? d.viso.order : d.romexis.order, ix = {};
    order.forEach(function (x, i) { ix[x] = i; });
    if (ix[v] == null) return '';
    var link = P === 'pm' ? function (x) { return self.vlink(x); } : P === 'viso' ? function (x) { return self.visolink(x); } : function (x) { return self.rxlink(x); };
    var L = ((d.history || {})[P] || []).filter(function (x) { return x.kind === 'fix' && ix[x.fix] > ix[v] && (!x.found || ix[x.found] <= ix[v]) && self.histOk(P, x); });
    if (!L.length) return '';
    L.sort(function (a, b) { return ix[a.fix] - ix[b.fix] || (a.start === 'stated' ? -1 : 1); });
    var nst = L.filter(function (x) { return x.start === 'stated'; }).length;
    return '<details class="pmref-det pmref-latefix"><summary>Fixed in a later release: may affect this version (' + L.length + (nst ? ', ' + nst + ' with a stated start' : '') + ')</summary>' +
      '<div class="pmref-small pmref-muted">Bugs that later bulletins say were fixed, but that were never listed as a known issue or quality notification. Most fix notes don\'t say when the bug started, so each one is shown on every earlier release. Nearest fix first. Match the symptom before blaming the version.</div>' +
      '<ul class="pmref-changes">' + L.map(function (x) {
        return '<li data-search="' + esc((x.title + ' ' + x.detail + ' fixed ' + x.fix).toLowerCase()) + '"><span class="pmref-tag ok">Fixed in ' + link(x.fix) + '</span> ' + self.fixStart(P, x) + ' ' + self.bulletinRef(x.text || x.detail || x.title) + ' <span class="pmref-muted pmref-small">(' + self.bulletinRef(x.src) + ')</span></li>';
      }).join('') + '</ul></details>';
  };

  // --------------------------------------------------------------- team version banners (version_flags.py + team matrix "DO NOT USE")
  App.prototype.vflags = function (P, v, team) {
    var u = this.s.u, out = (this.d.vflags || []).filter(function (f) { return f.prod === P && f.versions.indexOf(v) >= 0 && (!f.units || f.units.indexOf(u) >= 0); });
    if (team && team.avoid && !out.some(function (f) { return f.level === 'avoid'; })) out.unshift({ level: 'avoid', title: 'Do not use', text: team.note || '', action: '', src: ['Team matrix'] });
    return out;
  };
  App.prototype.vflagBanner = function (P, v, team) {
    var self = this, L = this.vflags(P, v, team); if (!L.length) return '';
    var lab = { avoid: 'Version not recommended', warn: 'Warning', note: 'Worth knowing' };
    return L.map(function (f) {
      return '<div class="pmref-vflag pmref-vflag-' + f.level + '" role="note"><div class="pmref-vflag-k">' + lab[f.level] + '</div><div class="pmref-vflag-h">' + esc(f.title) + '</div>' +
        (f.text ? '<div>' + esc(f.text) + '</div>' : '') + (f.action ? '<div class="pmref-vflag-a"><b>What to do:</b> ' + esc(f.action) + '</div>' : '') +
        '<div class="pmref-small pmref-muted">Team decision &middot; source: ' + f.src.map(function (x) { return x === 'Team matrix' ? x : self.bulletinRef(x); }).join(', ') + '</div></div>';
    }).join('');
  };
  App.prototype.vflagTag = function (P, v, team) {
    var L = this.vflags(P, v, team), lv = L.some(function (f) { return f.level === 'avoid'; }) ? 'avoid' : L.some(function (f) { return f.level === 'warn'; }) ? 'warn' : '';
    return lv === 'avoid' ? ' - DO NOT USE' : lv === 'warn' ? ' - warning' : '';
  };
  // --------------------------------------------------------------- upgrade planner
  // ---- Upgrade planner: will this jump need a calibration? Every bulletin between "from" and "to" is read, and each
  // calibration statement is judged against the version installed now (the unit jumps straight from "from" to "to").
  function verRank(t) {
    t = String(t).replace(/\s+/g, ' ').replace(/(\d{4})-\s*(\d{2})/, '$1-$2').trim();
    var m = /^(\d{4})-(\d{2})(?: SP(\d))?/.exec(t); if (m) return (+m[1] - 2000) / 100 + (+m[2]) / 10000 + (m[3] ? 0.00001 : 0);
    m = /^([A-I])(?: SP(\d))?$/.exec(t); if (m) return (m[1].charCodeAt(0) - 64) / 1000 + (m[2] ? 0.0001 : 0);
    m = /^(\d+)(?:\.(\d+))?/.exec(t); if (m) return +m[1] + (m[2] ? +m[2] / (m[2].length > 1 ? 100 : 10) : 0);
    return null;
  }
  App.prototype.calJudge = function (t, fromV, toV) {
    var T = String(t).replace(/\s+/g, ' ').replace(/(\d{4})-\s+(\d{2})/g, '$1-$2'), f = verRank(fromV);
    if (/after this adjustment|secure boot|BIOS|in case any CBCT|operating system|For example, from/i.test(T)) return /recommend/i.test(T) && /operating system/i.test(T) ? { k: 'note' } : null;
    if (!/calibrat/i.test(T)) return null;
    T = T.replace(/\s+\d+\s+(?:DEPENDENCIES|Installation and compatibility)[\s\S]*$/, '');
    var V = '((?:\\d{4}-\\d{2}(?: SP\\d)?)|(?:\\d+(?:\\.\\d+)*))', PK = '(?:Planmeca )?(?:Imaging |Viso )?(?:Software )?(?:Package )?';
    var lvl = /recommend|advised/i.test(T) && !/required|must|needs to be done|mandatory/i.test(T) ? 'rec' : 'req', neg = /not (?:mandatory|required)/i.test(T);
    var cmp = function (x) { var r = verRank(x); return r == null || f == null ? null : r; };
    var m;
    if ((m = new RegExp(PK + V + '\\s*or newer', 'i').exec(T))) { var x1 = cmp(m[1]); if (x1 == null) return { k: 'check' }; var ok = f >= x1; return neg ? (ok ? { k: 'skip' } : { k: 'need', l: 'req' }) : (ok ? { k: 'need', l: lvl } : { k: 'skip' }); }
    if ((m = new RegExp('older than ' + PK + V, 'i').exec(T))) { var x2 = cmp(m[1]); if (x2 == null) return { k: 'check' }; return f < x2 ? (neg ? { k: 'skip' } : { k: 'need', l: lvl }) : (neg ? { k: 'need', l: 'req' } : { k: 'skip' }); }
    if ((m = new RegExp(PK + V + '\\s*or older', 'i').exec(T))) { var x3 = cmp(m[1]); if (x3 == null) return { k: 'check' }; return f <= x3 ? (neg ? { k: 'skip' } : { k: 'need', l: lvl }) : (neg ? { k: 'need', l: 'req' } : { k: 'skip' }); }
    if (neg && (m = new RegExp('(?:when|if) updating from ' + PK + V + '((?:\\s*(?:,|or)\\s*(?:Viso Package |Imaging Package )?\\d+(?:\\.\\d+)*)*)', 'i').exec(T))) {
      var xs = [m[1]].concat((m[2] || '').match(/\d+(?:\.\d+)*/g) || []).map(cmp).filter(function (v) { return v != null; });
      if (!xs.length) return { k: 'check' };
      return f >= Math.min.apply(null, xs) ? { k: 'skip' } : { k: 'need', l: 'req', implied: true };
    }
    if (!neg && (m = new RegExp('updating from ' + PK + V + ' to ', 'i').exec(T))) { var x4 = cmp(m[1]); return x4 != null && f >= x4 ? { k: 'need', l: lvl } : { k: 'skip' }; }
    if (neg) return { k: 'skip' };
    if (/required|must|needs to be done|recommend|advised/i.test(T)) return { k: 'need', l: lvl };
    return null;
  };
  App.prototype.calPlan = function (order, pk, fromV, toV, unit, pre, link, mf) {
    // The target bulletin decides. "Not required when updating from X" sends us back to X's bulletin (and so on);
    // a bulletin with no calibration statement hands over to the one before it. Other statements on the way are shown for information.
    var self = this, rf = verRank(fromV), rt = verRank(toV);
    var vs = order.filter(function (v) { var r = verRank(v); return r != null && r > rf && r <= rt && pk[v] && !pk[v].sheet_only; }).sort(function (x, y) { return verRank(x) - verRank(y); });
    var clean = function (t) { return String(t).replace(/\s+\d+\s+(?:DEPENDENCIES|Installation and compatibility)[\s\S]*$/, '').replace(/\s+/g, ' ').trim(); };
    var stmts = function (v) {
      var seen = {}, out = [];
      (pk[v].calibration || []).forEach(function (t) {
        if (!textForUnit(t, unit) || (mf && !mf(t))) return;
        var key = clean(t).toLowerCase().slice(0, 120); if (seen[key]) return; seen[key] = 1;
        var j = self.calJudge(t, fromV, v); if (j) out.push({ v: v, t: clean(t), j: j });
      });
      return out;
    };
    var prevOf = function (v) { var i = vs.indexOf(v); return i > 0 ? vs[i - 1] : null; };
    var atOrBefore = function (X) { var rx = verRank(X), best = null; vs.forEach(function (v) { if (verRank(v) <= rx) best = v; }); return best; };
    var used = {};
    var judge = function (v, depth) {
      var R = { need: [], skip: [], check: [], notes: [], chain: [] }; if (depth > 12) return R; used[v] = 1;
      var S = stmts(v), real = S.filter(function (x) { return x.j.k !== 'note'; });
      R.notes = S.filter(function (x) { return x.j.k === 'note'; });
      if (!real.length) {
        var pv = prevOf(v);
        R.chain.push(pre + v + ' has no calibration statement' + (pv ? ', so ' + pre + pv + ' decides' : ''));
        if (pv) { var sub = judge(pv, depth + 1); ['need', 'skip', 'check', 'notes'].forEach(function (k) { R[k] = R[k].concat(sub[k]); }); R.chain = R.chain.concat(sub.chain); }
        return R;
      }
      real.forEach(function (x) {
        if (x.j.k === 'need' && x.j.implied) {
          var X = (/updating from (?:Planmeca )?(?:Imaging |Viso )?(?:Software )?(?:Package )?(\d+(?:\.\d+)*)/i.exec(x.t) || [])[1], Xv = X && atOrBefore(X);
          if (Xv && Xv !== v) {
            var sub = judge(Xv, depth + 1);
            R.chain.push(pre + v + ' skips calibration only when coming from ' + pre + X + (Xv !== X ? ' (closest bulletin in the app: ' + pre + Xv + ')' : ''));
            R.chain = R.chain.concat(sub.chain); R.skip = R.skip.concat(sub.skip); R.check = R.check.concat(sub.check); R.notes = R.notes.concat(sub.notes);
            if (sub.need.length) R.need = R.need.concat(sub.need); else R.skip.push({ v: v, t: x.t, j: { k: 'skip' } });
            return;
          }
          R.check.push({ v: v, t: x.t, j: { k: 'check' } }); R.chain.push(pre + v + ' skips calibration only when coming from ' + pre + X + ', which is not in the app'); return;
        }
        (x.j.k === 'need' ? R.need : x.j.k === 'skip' ? R.skip : R.check).push(x);
      });
      if (R.need.length && !R.chain.length) R.chain.push(pre + v + ' asks for calibration for a unit coming from ' + pre + fromV);
      return R;
    };
    var R = judge(toV, 0);
    var also = []; vs.forEach(function (v) { if (used[v]) return; stmts(v).forEach(function (x) { if (x.j.k === 'need') also.push(x); }); });
    var req = R.need.filter(function (x) { return x.j.l === 'req'; });
    var state = req.length ? 'no' : R.need.length || R.check.length ? 'partial' : 'yes';
    var head = req.length ? 'Calibrate after this update' : R.need.length ? 'Calibration recommended after this update' : R.check.length ? 'Check the calibration statements below' : 'No calibration required by the bulletins';
    var row = function (x, cls) { return '<li class="' + cls + '"><span class="pmref-vtag">' + esc(pre + x.v) + '</span> ' + esc(x.t) + ' <span class="pmref-src">' + link(x.v) + '</span></li>'; };
    return '<section class="pmref-calplan pmref-card pmref-st-' + state + '"><div class="pmref-card-h">Calibration for this update (' + esc(pre + fromV) + ' &rarr; ' + esc(pre + toV) + ')</div><div class="pmref-pill">' + esc(head) + '</div>' +
      (also.some(function (x) { return x.j.l === 'req'; }) && !req.length ? (function () { var a = also.filter(function (x) { return x.j.l === 'req'; }); return '<div class="pmref-glcall"><b>Bulletins on the way (' + esc(pre + a[0].v) + (a.length > 1 && a[a.length - 1].v !== a[0].v ? ' to ' + esc(pre + a[a.length - 1].v) : '') + ') required calibration for a unit coming from ' + esc(pre + fromV) + '.</b> Another reason to calibrate after this update.</div>'; })() : '') +
      (R.need.length ? '<ul class="pmref-glul">' + R.need.map(function (x) { return row(x, x.j.l === 'req' ? 'warn' : ''); }).join('') + '</ul>' : '') +
      (R.check.length ? '<div class="pmref-small" style="margin:6px 0 2px"><b>Check against the unit:</b></div><ul class="pmref-glul">' + R.check.map(function (x) { return row(x, ''); }).join('') + '</ul>' : '') +
      (R.chain.length ? '<div class="pmref-small pmref-muted" style="margin-top:4px">How the app got there: ' + esc(R.chain.join('; ')) + '.</div>' : '') +
      (R.notes.length ? '<div class="pmref-small pmref-muted" style="margin-top:4px">' + R.notes.map(function (x) { return esc(pre + x.v) + ': ' + esc(x.t); }).join(' ') + '</div>' : '') +
      (also.length ? '<details class="pmref-det"><summary>Other bulletins on the way that asked for calibration (' + also.length + ')</summary><div class="pmref-small pmref-muted">For background: the target bulletin\'s rule takes precedence for a direct update.</div><ul class="pmref-glul">' + also.map(function (x) { return row(x, ''); }).join('') + '</ul></details>' : '') +
      (R.skip.length ? '<details class="pmref-det"><summary>Statements that don\'t apply to this update (' + R.skip.length + ')</summary><ul class="pmref-glul">' + R.skip.map(function (x) { return row(x, 'ok'); }).join('') + '</ul></details>' : '') +
      '<div class="pmref-glfoot">Calibrate anyway if the last calibration is more than a year old. Statements naming one model or program (SmartPan, 3D, Dimax, G5 ...) apply only to that.</div></section>';
  };
  App.prototype.viewUpgrade = function () {
    var self = this, s = this.s, u = s.unit, sh = s.shared;
    if (this.idx[s.to] <= this.idx[s.from]) s.to = this.order[Math.min(this.idx[s.from] + 1, this.order.length - 1)];
    var opt = function (sel, minIdx) {
      return self.order.slice().reverse().filter(function (v) { return self.idx[v] >= (minIdx || 0); }).map(function (v) {
        return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(self.vlabel(v)) + '</option>';
      }).join('');
    };
    var A = this.pk[s.from], B = this.pk[s.to], ia = this.idx[s.from], ib = this.idx[s.to];
    var h = '<section class="pmref-upbar"><label class="pmref-field"><span>Currently installed</span><select class="pmref-from">' + opt(s.from) + '</select></label>' +
      '<span class="pmref-arrow">&rarr;</span><label class="pmref-field"><span>Target</span><select class="pmref-to">' + opt(s.to, ia + 1) + '</select></label>' +
      '<div class="pmref-small pmref-muted">Spans ' + (ib - ia) + ' release(s). Open the target: ' + this.vlink(s.to) + '</div></section>';

    if (B.team && (B.team.avoid || B.team.note)) h += '<section>' + this.teamBox(B.team) + '</section>';
    if (u !== 'romexis' && u !== 'prosensor' && u !== 'dixi') h += this.calPlan(this.order, this.pk, s.from, s.to, u, 'IP ', function (v) { return self.vlink(v); });
    var aI = A.issues.filter(function (id) { return matchUnit(self.iss[id].units, u, sh); });
    var bI = B.issues.filter(function (id) { return matchUnit(self.iss[id].units, u, sh); });
    var resolved = aI.filter(function (id) { return bI.indexOf(id) < 0; });
    var introduced = bI.filter(function (id) { return aI.indexOf(id) < 0; });
    var carried = aI.filter(function (id) { return bI.indexOf(id) >= 0; });

    // support changes
    var ms = this.d.milestones.filter(function (m) { return u === 'all' || matchUnit(m.units, u, false); }).map(function (m) {
      return { m: m, a: self.milestoneState(m, s.from), b: self.milestoneState(m, s.to) };
    }).filter(function (x) { return x.a.k !== x.b.k && x.b.k !== 'info'; });
    var unitChanges = ['promax', 'proone', 'prosensor', 'dixi'].filter(function (k) { return (u === 'all' || u === 'romexis' || u === k) && A.units[k][0] !== B.units[k][0]; });

    h += '<section><h3>Support changes you cross</h3>';
    if (!ms.length && !unitChanges.length) h += '<p class="pmref-muted">No support milestones change between these versions for this selection.</p>';
    h += unitChanges.map(function (k) {
      return '<div class="pmref-change-row pmref-ms-' + B.units[k][0] + '"><b>' + esc(UNIT_LABEL[k]) + ':</b> ' + esc(A.units[k][0]) + ' &rarr; ' + esc(B.units[k][0]) + '. ' + esc(B.units[k][1]) + '</div>';
    }).join('');
    h += ms.map(function (x) {
      return '<div class="pmref-change-row pmref-ms-' + x.b.k + '"><b>' + esc(x.m.topic) + ':</b> ' + esc(x.b.t) + '. ' + esc(x.m.text) + ' <span class="pmref-src">' + self.bulletinRef(x.m.src) + '</span></div>';
    }).join('');
    h += '<table class="pmref-kv pmref-cmp"><tr><th></th><th>' + esc(this.vlabel(s.from)) + '</th><th>' + esc(this.vlabel(s.to)) + '</th></tr>' +
      '<tr><th>Romexis</th><td>' + esc(A.romexis.join(', ')) + '</td><td>' + esc(B.romexis.join(', ')) + '</td></tr>' +
      '<tr><th>Windows</th><td>' + esc(A.windows.join(', ')) + '</td><td>' + esc(B.windows.join(', ')) + '</td></tr>' +
      '<tr><th>macOS</th><td>' + esc(A.macos.join(', ')) + '</td><td>' + esc(B.macos.join(', ')) + '</td></tr>' +
      Object.keys(A.components).map(function (k) {
        var diff = A.components[k] !== B.components[k];
        return '<tr' + (diff ? ' class="pmref-diff"' : '') + '><th>' + esc(k) + '</th><td>' + esc(A.components[k]) + '</td><td>' + esc(B.components[k]) + '</td></tr>';
      }).join('') + '</table></section>';

    var qB = this.d.qn.filter(function (q) { return q.affects.indexOf(s.to) >= 0 && matchUnit(q.units, u, sh); });
    var qFixed = this.d.qn.filter(function (q) { return q.affects.indexOf(s.from) >= 0 && q.fixed_in && self.idx[q.fixed_in] != null && self.idx[q.fixed_in] <= ib && matchUnit(q.units, u, sh); });
    h += '<section><h3>Quality notifications</h3>' +
      (qB.length ? qB.map(function (q) { return '<div class="pmref-qn"><span class="pmref-badge red">Affects target</span> ' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + '<div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div></div>'; }).join('') : '<p class="pmref-muted">None of the notifications in the dataset target ' + esc(this.vlabel(s.to)) + ' for this selection.</p>') +
      (qFixed.length ? qFixed.map(function (q) { return '<div class="pmref-qn ok"><span class="pmref-badge green">Resolved by upgrade</span> ' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + ' (fixed in ' + esc(self.vlabel(q.fixed_in)) + ')</div>'; }).join('') : '') + '</section>';

    var list = function (ids, cls) {
      return ids.map(function (id) { var i = self.iss[id]; return '<li class="' + cls + '">' + esc(i.title) + ' ' + self.chips(i.units) + '</li>'; }).join('');
    };
    h += '<section><h3>Known issues</h3><div class="pmref-3col">' +
      '<div><h4 class="ok">No longer listed (' + resolved.length + ')</h4><ul>' + list(resolved, 'ok') + '</ul></div>' +
      '<div><h4 class="bad">Newly listed (' + introduced.length + ')</h4><ul>' + list(introduced, 'bad') + '</ul></div>' +
      '<div><h4>Still listed (' + carried.length + ')</h4><ul>' + list(carried, '') + '</ul></div></div></section>';


    var fixes = [];
    for (var k = ia + 1; k <= ib; k++) {
      var pv = this.pk[this.order[k]];
      pv.changes.forEach(function (c) { if (c.kind === 'Fixed' && matchUnit(c.units, u, sh)) fixes.push({ v: pv.v, c: c }); });
    }
    h += '<details class="pmref-det"><summary>All fixes delivered between these versions (' + fixes.length + ')</summary><ul class="pmref-changes">' +
      fixes.map(function (f) { return '<li><span class="pmref-vtag">' + esc(self.vlabel(f.v)) + '</span><span class="pmref-comp">' + esc(f.c.component) + '</span> ' + esc(f.c.text) + '</li>'; }).join('') + '</ul></details>';
    return h;
  };

  // --------------------------------------------------------------- matrix
  App.prototype.viewMatrix = function () {
    var self = this, u = this.s.unit, sh = this.s.shared;
    var cols = [['Version', null], ['Date', null], ['DIDAPI', 'DIDAPI / DidapiKit']];
    if (u === 'all' || u === 'promax') cols.push(['ProMax SW', 'ProMax SW'], ['RecoPC SW', 'RecoPC SW']);
    if (u === 'all' || u === 'proone') cols.push(['ProOne SW', 'ProOne SW']);
    if (u === 'all' || u === 'prosensor') cols.push(['ProSensor USB', 'ProSensor USB box SW'], ['ProSensor Eth', 'ProSensor Ethernet box SW']);
    var showDixi = u === 'all' || u === 'dixi';
    var h = '<section><p class="pmref-muted">Newest first. Click a version to open it. Badge = quality notifications targeting that version.</p><div class="pmref-scroll"><table class="pmref-matrix"><tr>' +
      cols.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '<th>Romexis</th><th>Windows</th><th>macOS</th>' + (showDixi ? '<th>Dixi</th>' : '') + '<th>Known issues</th><th>Team note</th></tr>';
    this.order.slice().reverse().forEach(function (v) {
      var p = self.pk[v];
      var qn = self.d.qn.filter(function (q) { return q.affects.indexOf(v) >= 0 && matchUnit(q.units, u, sh); }).length;
      var ni = p.issues.filter(function (id) { return matchUnit(self.iss[id].units, u, sh); }).length;
      var fl = self.d.flags.filter(function (f) { return f.v.indexOf(v) >= 0; }).length;
      h += '<tr><td class="nowrap">' + self.vlink(v) + (qn ? ' <span class="pmref-badge red" title="Quality notifications">' + qn + '</span>' : '') + (fl ? ' <span class="pmref-badge amber" title="Source discrepancies">!</span>' : '') + '</td><td class="nowrap">' + esc(p.date) + '</td>' +
        cols.slice(2).map(function (c) { return '<td>' + esc(p.components[c[1]]) + '</td>'; }).join('') +
        '<td>' + esc(p.romexis.join(', ')) + '</td><td>' + esc(p.windows.join(', ')) + '</td><td>' + esc(p.macos.join(', ')) + '</td>' +
        (showDixi ? '<td class="pmref-ms-' + p.units.dixi[0] + '">' + esc({ yes: 'Yes', partial: 'Dixi 2/3', no: 'No' }[p.units.dixi[0]]) + '</td>' : '') +
        '<td class="num">' + ni + '</td><td class="pmref-small">' + (p.team ? (p.team.avoid ? '<span class="pmref-badge red">DO NOT USE</span> ' : '') + esc(p.team.note) : '') + '</td></tr>';
    });
    return h + '</table></div></section>';
  };

  // --------------------------------------------------------------- QN list
  App.prototype.viewQN = function () {
    var self = this, u = this.s.unit, sh = this.s.shared;
    var list = this.d.qn.filter(function (q) { return matchUnit(q.units, u, sh); });
    return '<section>' + list.map(function (q) {
      return '<div class="pmref-qn"><div class="pmref-qn-h">' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + ' ' + self.chips(q.units) + '</div>' +
        '<div>' + esc(q.summary) + '</div>' +
        '<div class="pmref-small"><b>Affects:</b> ' + (q.affects.length ? q.affects.map(function (v) { return self.pk[v] ? self.vlink(v) : esc(self.vlabel(v)) + '*'; }).join(', ') : 'not version-specific') + '</div>' +
        '<div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div>' +
        (q.fixed_in ? '<div class="pmref-fixline">Fixed in ' + (self.pk[q.fixed_in] ? self.vlink(q.fixed_in) : esc(self.vlabel(q.fixed_in)) + '*') + '</div>' : '<div class="pmref-fixline open">No fixed version stated</div>') + '</div>';
    }).join('') + '<p class="pmref-small pmref-muted">* No bulletin for that package version is in the dataset.</p></section>';
  };


  // --------------------------------------------------------------- Romexis
  App.prototype.rxlink = function (v) {
    var r = this.rk && this.rk[v];
    return r ? '<a href="#" class="pmref-vlink" data-rx="' + esc(v) + '">' + esc(r.label) + '</a>' : esc(v);
  };
  App.prototype.osOk = function (o) { return this.s.os === 'all' || !o || o === 'both' || o === this.s.os; };
  App.prototype.rxMilestone = function (m, v) {
    var iv = this.ridx[v], I = this.ridx, L = function (x) { return this.rk[x] ? this.rk[x].label : x; }.bind(this);
    if (m.last && I[m.last] != null) {
      if (iv > I[m.last]) return { k: 'no', t: 'Not supported (last was ' + L(m.last) + ')' };
      if (iv === I[m.last]) return { k: 'last', t: 'Last supporting release' };
      return { k: 'yes', t: 'Supported (ends after ' + L(m.last) + ')' };
    }
    if (m.range && I[m.range[0]] != null) return (iv >= I[m.range[0]] && iv <= I[m.range[1]]) ? { k: 'yes', t: 'Applies to this release' } : { k: 'info', t: '' };
    if (m.first_unsupported && I[m.first_unsupported] != null) return iv >= I[m.first_unsupported] ? { k: 'no', t: 'Not supported' } : { k: 'yes', t: 'Supported' };
    if (m.first_supported && I[m.first_supported] != null) return iv >= I[m.first_supported] ? { k: 'yes', t: 'Applies' } : { k: 'info', t: 'Not yet' };
    return { k: 'info', t: 'Note' };
  };
  App.prototype.viewRomexis = function () {
    var self = this, s = this.s, r = this.rk[s.rv], RX = this.rx, iv = this.ridx[s.rv];
    var latest = RX.order[RX.order.length - 1];
    var h = '<section class="pmref-hero"><div><h2>Romexis ' + esc(r.label) + '</h2><div class="pmref-meta">' +
      (r.label !== r.v ? 'Official version ' + esc(r.v) + ' &middot; ' : '') + esc(r.bulletin) + ' &middot; ' + esc(r.date || '') + '</div></div><div>' +
      this.docLink('Open bulletin ' + r.bulletin + ' (PDF)', r.pdf, r.media) + '</div></section>';
    var sec = RX.qn.filter(function (q) { return q.security && q.affects.indexOf(s.rv) >= 0; });
    sec.forEach(function (q) {
      h += '<div class="pmref-security"><div class="pmref-flags-h">Security: ' + esc(q.title) + '</div><div>' + esc(q.summary) + '</div><div class="pmref-small"><b>Action:</b> ' + esc(q.workaround) + '</div>' +
        '<div class="pmref-fixline">Fixed in ' + self.rxlink(q.fixed_in) + (r.windows.indexOf('11 Pro') < 0 || r.windows.indexOf('10 Pro') >= 0 ? ' &mdash; note: 7B6.5.2+ is Windows 11 only, so Windows 10 sites must move to Windows 11 to take the fix.' : '') + '</div> ' + self.docLink(q.id, q.pdf, q.media) + '</div>';
    });
    var flags = RX.flags.filter(function (f) { return f.v.indexOf(s.rv) >= 0; });
    if (flags.length) h += '<div class="pmref-flags"><div class="pmref-flags-h">Notes on this bulletin</div><ul>' + flags.map(function (f) { return '<li>' + esc(f.text) + '</li>'; }).join('') + '</ul></div>';

    if (s.os !== 'mac') h += this.teamRxOs(r.team_os);
    // glance
    var ipT = r.ip_tested.length ? r.ip_tested.map(function (v) { return self.vlink(v); }).join(', ') : '<span class="pmref-muted">none stated</span>';
    var ipL = r.ip_listing.length ? r.ip_listing.map(function (v) { return self.vlink(v); }).join(', ') : '<span class="pmref-muted">none in dataset</span>';
    var comps = Object.keys(r.components).filter(function (k) {
      if (s.os === 'win') return !/macOS/.test(k);
      if (s.os === 'mac') return !/SQL|Windows/.test(k);
      return true;
    }).map(function (k) { return '<tr><th>' + esc(k) + '</th><td>' + esc(r.components[k]) + '</td></tr>'; }).join('');
    var lib = null; (RX.libs || []).forEach(function (l) { if (l.date && r.date && l.date <= r.date) lib = l; });
    h += '<section><h3>At a glance</h3><div class="pmref-sgrid">' +
      '<div class="pmref-card pmref-wide"><div class="pmref-card-h">Imaging Packages</div>' +
      '<div class="pmref-small"><b>Tested with (this bulletin' + (r.ip_tested_raw && r.ip_tested_raw.length ? ': IP ' + esc(r.ip_tested_raw.join(', ')) : '') + ', expanded to the IP series):</b> ' + ipT + (r.tested_note ? ' <i>(' + esc(r.tested_note) + ')</i>' : '') + '</div>' +
      '<div class="pmref-small"><b>Imaging Package bulletins that list this Romexis:</b> ' + ipL + '</div>' +
      (r.tested_viso && r.tested_viso.length ? '<div class="pmref-small"><b>Viso package:</b> ' + esc(r.tested_viso.join(', ')) + '</div>' : '') + '</div>' +
      (s.os !== 'mac' ? '<div class="pmref-card"><div class="pmref-card-h">Windows</div><div class="pmref-small">' + esc(r.windows.join(', ') || 'see bulletin') + ' (64-bit)</div><div class="pmref-small pmref-muted">Windows Server: Romexis Server role only</div></div>' : '') +
      (s.os !== 'win' ? '<div class="pmref-card"><div class="pmref-card-h">macOS</div><div class="pmref-small">' + esc(r.macos.join(', ') || 'see bulletin') + '</div></div>' : '') +
      (lib ? '<div class="pmref-card"><div class="pmref-card-h">Implant Library at release</div><div class="pmref-small">Version ' + esc(lib.v) + ' (' + esc(lib.date) + ') ' + self.docLink(lib.bulletin, lib.pdf, lib.media) + '</div></div>' : '') +
      '</div><table class="pmref-kv">' + comps + '</table></section>';

    // before you install
    var qns = RX.qn.filter(function (q) { return !q.security && q.affects.indexOf(s.rv) >= 0 && self.osOk(q.os); });
    var ms = RX.milestones.filter(function (m) { return self.osOk(m.os); }).map(function (m) { return { m: m, st: self.rxMilestone(m, s.rv) }; }).filter(function (x) { return x.st.k !== 'info' || !(x.m.first_supported || x.m.range); });
    h += '<section><h3>Before you install</h3>';
    if (r.license.length) h += '<div class="pmref-lic"><b>Licensing:</b><ul>' + r.license.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    h += qns.length ? qns.map(function (q) {
      return '<div class="pmref-qn"><div class="pmref-qn-h"><span class="pmref-badge red">Quality notification</span> ' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + (q.site ? ' <span class="pmref-chip">Site uses: ' + esc(q.site) + '</span>' : '') + '</div>' +
        '<div>' + esc(q.summary) + '</div><div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div>' +
        '<div class="pmref-fixline">Fixed in ' + self.rxlink(q.fixed_in) + '</div></div>';
    }).join('') : '<p class="pmref-muted">No other quality notifications target this release' + (s.os !== 'all' ? ' for this OS' : '') + '.</p>';
    h += this.msTable(ms, r.label);
    h += '</section>';

    // known issues
    var ki = r.known.filter(function (k) { return self.osOk(k.os); });
    var areas = []; ki.forEach(function (k) { if (areas.indexOf(k.area) < 0) areas.push(k.area); });
    h += '<section><h3>Known issues in this release <span class="pmref-count">' + ki.length + '</span></h3>' +
      '<input class="pmref-search" type="search" placeholder="Filter issues, notes and changes on this page…">' +
      areas.map(function (a) {
        return '<h4>' + esc(a) + '</h4>' + ki.filter(function (k) { return k.area === a; }).map(function (k) {
          var res = k.gone_from ? '<span class="pmref-tag ok">Not listed from ' + self.rxlink(k.gone_from) + '</span>' : '<span class="pmref-tag open">Still listed in ' + esc(self.rk[latest].label) + '</span>';
          var since = k.first !== s.rv ? '<span class="pmref-tag">Listed since ' + self.rxlink(k.first) + '</span>' : '<span class="pmref-tag new">New in this release</span>';
          return '<div class="pmref-ki" data-search="' + esc(k.text.toLowerCase()) + '">' + (k.os !== 'both' ? '<span class="pmref-chip">' + (k.os === 'mac' ? 'macOS' : 'Windows') + '</span> ' : '') + self.bulletinRef(k.text) + '<div>' + since + ' ' + res + '</div></div>';
        }).join('');
      }).join('') + (ki.length ? '<p class="pmref-small pmref-muted">"Listed since / not listed from" match identical wording between bulletins; reworded issues start a new history.</p>' : '<p class="pmref-muted">None for this selection.</p>') + '</section>';

    h += this.laterFixes('rx', s.rv);
    var notes = r.notes.filter(function (n) { return self.osOk(n.os); });
    if (notes.length) h += '<details class="pmref-det"><summary>Important notes from the bulletin (' + notes.length + ')</summary><ul>' + notes.map(function (n) { return '<li data-search="' + esc(n.text.toLowerCase()) + '">' + esc(n.text) + '</li>'; }).join('') + '</ul></details>';
    var ch = r.changes.filter(function (c) { return self.osOk(c.os); });
    var groups = { Fixed: [], New: [], Change: [] };
    ch.forEach(function (c) { (groups[c.kind] || groups.Change).push(c); });
    h += '<details class="pmref-det"><summary>What changed in this release (' + ch.length + ')</summary>' + ['Fixed', 'New', 'Change'].map(function (k) {
      if (!groups[k].length) return '';
      return '<h4>' + k + ' (' + groups[k].length + ')</h4><ul class="pmref-changes">' + groups[k].map(function (c) {
        return '<li data-search="' + esc((c.component + ' ' + c.text).toLowerCase()) + '"><span class="pmref-comp">' + esc(c.component) + '</span> ' + self.bulletinRef(c.text) + '</li>';
      }).join('') + '</ul>';
    }).join('') + '</details>';
    if (r.compat_text) h += '<details class="pmref-det"><summary>Feature compatibility table (as printed in the bulletin)</summary><pre class="pmref-pre">' + esc(r.compat_text) + '</pre></details>';

    var vt = (r.viso_tested || []), vl = (r.viso_listing || []);
    if (this.vi && (vt.length || vl.length)) h += '<section><h3>Viso packages</h3><div class="pmref-small"><b>Tested with (this bulletin, expanded to the Viso series):</b> ' + (vt.length ? vt.map(function (v) { return self.visolink(v); }).join(', ') : '<span class="pmref-muted">none</span>') + '</div><div class="pmref-small"><b>Viso package bulletins that list this Romexis:</b> ' + (vl.length ? vl.map(function (v) { return self.visolink(v); }).join(', ') : '<span class="pmref-muted">none</span>') + '</div></section>';
    return h;
  };


  App.prototype.viewRxMatrix = function () {
    var self = this, s = this.s, RX = this.rx, h = '';
    // all releases table
    h += '<section><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Release</th><th>Date</th><th>Tested IP (as stated)</th>' + (s.os !== 'mac' ? '<th>Windows</th><th>SQL min</th><th>Java</th>' : '') + (s.os !== 'win' ? '<th>macOS</th>' : '') + '<th>QN</th></tr>' +
      RX.order.slice().reverse().map(function (v) {
        var x = self.rk[v], qn = RX.qn.filter(function (q) { return q.affects.indexOf(v) >= 0 && self.osOk(q.os); }).length;
        return '<tr' + (v === s.rv ? ' class="pmref-diff"' : '') + '><td class="nowrap">' + self.rxlink(v) + '</td><td class="nowrap">' + esc(x.date || '') + '</td><td>' + esc((x.ip_tested_raw || []).join(', ') || x.tested_note || '') + '</td>' +
          (s.os !== 'mac' ? '<td>' + esc(x.windows.join(', ')) + '</td><td>' + esc(x.components['MS SQL Server (minimum)'] || '') + '</td><td>' + esc(x.components['Java (Windows)'] || '') + '</td>' : '') +
          (s.os !== 'win' ? '<td>' + esc(x.macos.join(', ')) + '</td>' : '') + '<td class="num">' + (qn ? '<span class="pmref-badge red">' + qn + '</span>' : '') + '</td></tr>';
      }).join('') + '</table></div></section>';

    return h;
  };
  App.prototype.viewRxLibs = function () {
    var self = this, s = this.s, RX = this.rx, h = '';
    // implant libraries
    h += '<section><p class="pmref-muted">Implant libraries install on the Romexis server only. Newest first.</p>' +
      RX.libs.slice().reverse().map(function (l) {
        var lq = RX.qn.filter(function (q) { return q.lib === l.v; });
        var newc = l.changes.filter(function (c) { return c.kind === 'New'; }), upd = l.changes.filter(function (c) { return c.kind !== 'New'; });
        return '<div class="pmref-lib"><div class="pmref-qn-h">Implant Library ' + esc(l.v) + ' &middot; ' + esc(l.date || '') + ' &middot; ' + self.docLink(l.bulletin, l.pdf, l.media) + '</div>' +
          (l.compat ? '<div class="pmref-small"><b>Compatibility:</b> ' + esc(l.compat) + '</div>' : '') +
          lq.map(function (q) { return '<div class="pmref-qn"><span class="pmref-badge red">QN</span> ' + self.docLink(q.id, q.pdf, q.media) + ' ' + esc(q.title) + '<div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div></div>'; }).join('') +
          (newc.length ? '<div class="pmref-small"><b>New:</b> ' + newc.map(function (c) { return esc(c.text.replace(/ - .*/, '')); }).join(', ') + '</div>' : '') +
          (upd.length ? '<div class="pmref-small"><b>Updated:</b> ' + upd.map(function (c) { return esc(c.text); }).join('; ') + '</div>' : '') +
          (l.known.length ? '<div class="pmref-small"><b>Known issues:</b><ul>' + l.known.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul></div>' : '') + '</div>';
      }).join('') +
      RX.other.map(function (o) { return '<div class="pmref-lib"><div class="pmref-qn-h">' + esc(o.title) + ' &middot; ' + esc(o.date || '') + ' &middot; ' + self.docLink(o.bulletin, o.pdf, o.media) + '</div><div class="pmref-small">' + esc(o.manufacturers.length) + ' bracket entries listed in the bulletin.</div></div>'; }).join('') +
      '</section>';
    return h;
  };
  App.prototype.viewRxQN = function () {
    var self = this, RX = this.rx;
    return '<section>' + RX.qn.filter(function (q) { return self.osOk(q.os); }).map(function (q) {
      return '<div class="pmref-qn' + (q.security ? ' pmref-qn-sec' : '') + '"><div class="pmref-qn-h">' + (q.security ? '<span class="pmref-badge red">Security</span> ' : '') + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + (q.site ? ' <span class="pmref-chip">Site uses: ' + esc(q.site) + '</span>' : '') + (q.os !== 'both' ? ' <span class="pmref-chip">' + (q.os === 'mac' ? 'macOS' : 'Windows') + '</span>' : '') + '</div>' +
        '<div>' + esc(q.summary) + '</div>' +
        '<div class="pmref-small"><b>Affects:</b> ' + (q.affects.length ? (q.affects.length > 8 ? self.rxlink(q.affects[0]) + ' &hellip; ' + self.rxlink(q.affects[q.affects.length - 1]) + ' (' + q.affects.length + ' releases)' : q.affects.map(function (v) { return self.rxlink(v); }).join(', ')) : (q.lib ? 'Implant Library ' + esc(q.lib) : 'not version-specific')) + '</div>' +
        '<div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div>' +
        '<div class="pmref-fixline">Fixed in ' + self.rxlink(q.fixed_in) + '</div></div>';
    }).join('') + '</section>';
  };
  App.prototype.viewRxUpgrade = function () {
    var self = this, s = this.s, RX = this.rx, I = this.ridx;
    if (I[s.rto] <= I[s.rfrom]) s.rto = RX.order[Math.min(I[s.rfrom] + 1, RX.order.length - 1)];
    var A = this.rk[s.rfrom], B = this.rk[s.rto], ia = I[s.rfrom], ib = I[s.rto];
    var opt = function (sel, min) { return RX.order.slice().reverse().filter(function (v) { return I[v] >= (min || 0); }).map(function (v) { return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(self.rk[v].label) + '</option>'; }).join(''); };
    var h = '<section class="pmref-upbar"><label class="pmref-field"><span>Currently installed</span><select class="pmref-rfrom">' + opt(s.rfrom) + '</select></label><span class="pmref-arrow">&rarr;</span>' +
      '<label class="pmref-field"><span>Target</span><select class="pmref-rto">' + opt(s.rto, ia + 1) + '</select></label><div class="pmref-small pmref-muted">Spans ' + (ib - ia) + ' release(s). Open the target: ' + this.rxlink(s.rto) + '</div></section>';
    // licence + support changes
    var rows = RX.milestones.filter(function (m) { return self.osOk(m.os); }).map(function (m) { return { m: m, a: self.rxMilestone(m, s.rfrom), b: self.rxMilestone(m, s.rto) }; })
      .filter(function (x) { return x.a.k !== x.b.k && !(x.b.k === 'info' && x.m.range); });
    var licB = B.license.filter(function (x) { return /new licen|requires a licen/i.test(x); });
    h += '<section><h3>Licensing and support changes you cross</h3>' +
      (licB.length ? '<div class="pmref-lic"><b>Target bulletin licence notes:</b><ul>' + licB.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      (rows.length ? rows.map(function (x) { return '<div class="pmref-change-row pmref-ms-' + x.b.k + '"><b>' + esc(x.m.topic) + ':</b> ' + esc(x.b.t || x.a.t) + '. ' + esc(x.m.text) + ' <span class="pmref-src">' + self.bulletinRef(x.m.src) + '</span></div>'; }).join('') : '<p class="pmref-muted">No support milestones change between these releases for this selection.</p>') +
      '<table class="pmref-kv pmref-cmp"><tr><th></th><th>' + esc(A.label) + '</th><th>' + esc(B.label) + '</th></tr>' +
      (s.os !== 'mac' ? '<tr' + (A.windows.join() !== B.windows.join() ? ' class="pmref-diff"' : '') + '><th>Windows</th><td>' + esc(A.windows.join(', ')) + '</td><td>' + esc(B.windows.join(', ')) + '</td></tr>' : '') +
      (s.os !== 'win' ? '<tr' + (A.macos.join() !== B.macos.join() ? ' class="pmref-diff"' : '') + '><th>macOS</th><td>' + esc(A.macos.join(', ')) + '</td><td>' + esc(B.macos.join(', ')) + '</td></tr>' : '') +
      '<tr><th>Imaging Packages (tested)</th><td>' + A.ip_tested.map(function (v) { return self.vlink(v); }).join(', ') + '</td><td>' + B.ip_tested.map(function (v) { return self.vlink(v); }).join(', ') + '</td></tr>' +
      (this.vi ? '<tr><th>Viso packages (tested)</th><td>' + (A.viso_tested || []).map(function (v) { return self.visolink(v); }).join(', ') + '</td><td>' + (B.viso_tested || []).map(function (v) { return self.visolink(v); }).join(', ') + '</td></tr>' : '') +
      Object.keys(Object.assign({}, A.components, B.components)).map(function (k) { var d = A.components[k] !== B.components[k]; return '<tr' + (d ? ' class="pmref-diff"' : '') + '><th>' + esc(k) + '</th><td>' + esc(A.components[k] || '') + '</td><td>' + esc(B.components[k] || '') + '</td></tr>'; }).join('') +
      '</table></section>';
    var qB = RX.qn.filter(function (q) { return q.affects.indexOf(s.rto) >= 0 && self.osOk(q.os); });
    var qF = RX.qn.filter(function (q) { return q.affects.indexOf(s.rfrom) >= 0 && q.affects.indexOf(s.rto) < 0 && self.osOk(q.os); });
    h += '<section><h3>Quality notifications</h3>' +
      (qB.length ? qB.map(function (q) { return '<div class="pmref-qn"><span class="pmref-badge red">' + (q.security ? 'Security - affects target' : 'Affects target') + '</span> ' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + (q.site ? ' <span class="pmref-chip">Site uses: ' + esc(q.site) + '</span>' : '') + '<div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div></div>'; }).join('') : '<p class="pmref-muted">No notifications in the dataset target ' + esc(B.label) + '.</p>') +
      qF.map(function (q) { return '<div class="pmref-qn ok"><span class="pmref-badge green">Resolved by upgrade</span> ' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + '</div>'; }).join('') + '</section>';
    var ka = A.known.filter(function (k) { return self.osOk(k.os); }), kb = B.known.filter(function (k) { return self.osOk(k.os); });
    var kbk = kb.map(function (k) { return k.key; }), kak = ka.map(function (k) { return k.key; });
    var gone = ka.filter(function (k) { return kbk.indexOf(k.key) < 0; }), added = kb.filter(function (k) { return kak.indexOf(k.key) < 0; });
    var li = function (arr, cls) { return arr.map(function (k) { return '<li class="' + cls + '">' + (k.os !== 'both' ? '<span class="pmref-chip">' + (k.os === 'mac' ? 'macOS' : 'Windows') + '</span> ' : '') + esc(k.text.length > 220 ? k.text.slice(0, 220) + '…' : k.text) + '</li>'; }).join(''); };
    h += '<section><h3>Known issues</h3><div class="pmref-3col"><div><h4 class="ok">No longer listed (' + gone.length + ')</h4><ul>' + li(gone, 'ok') + '</ul></div><div><h4 class="bad">Newly listed (' + added.length + ')</h4><ul>' + li(added, 'bad') + '</ul></div></div>' +
      '<p class="pmref-small pmref-muted">Matched on identical wording; reworded issues appear in both columns.</p></section>';
    var fixes = [];
    for (var k = ia + 1; k <= ib; k++) { var rv = this.rk[RX.order[k]]; rv.changes.forEach(function (c) { if (c.kind === 'Fixed' && self.osOk(c.os)) fixes.push({ v: rv.label, c: c }); }); }
    h += '<details class="pmref-det"><summary>All fixes delivered between these releases (' + fixes.length + ')</summary><ul class="pmref-changes">' + fixes.map(function (f) { return '<li><span class="pmref-vtag">' + esc(f.v) + '</span><span class="pmref-comp">' + esc(f.c.component) + '</span> ' + esc(f.c.text) + '</li>'; }).join('') + '</ul></details>';
    return h;
  };



  App.prototype.teamDidapi = function (t) {
    if (!t) return '';
    return '<div class="pmref-small pmref-teamline"><b>Team DIDAPI chart' + (t.win_row ? ' (DIDAPI ' + esc(t.win_row) + ')' : '') + ':</b> ' +
      (t.windows.length ? 'Windows ' + esc(t.windows.join(', ')) : '') + (t.mac_row ? ' &middot; macOS ' + esc(t.mac.join(', ')) + (t.mac_row !== t.win_row ? ' (DIDAPI ' + esc(t.mac_row) + ')' : '') : '') +
      (t.notes.length ? '<div>' + esc(t.notes.join(' ')) + '</div>' : '') + '</div>';
  };
  App.prototype.teamRxOs = function (t) {
    if (!t) return '';
    return '<div class="pmref-team"><div class="pmref-team-h">Team OS chart <span class="pmref-small">(row ' + esc(t.row) + ' &middot; bulletin takes precedence)</span></div>' +
      '<div class="pmref-small"><b>Windows clients:</b> ' + esc(t.client.join(', ') || 'none') + '</div>' +
      '<div class="pmref-small"><b>Windows Server (Romexis Server):</b> ' + esc(t.server.join(', ') || 'none') + '</div>' +
      (t.java ? '<div class="pmref-small"><b>Java:</b> ' + esc(t.java) + '</div>' : '') + (t.note ? '<div class="pmref-team-note">' + esc(t.note) + '</div>' : '') + '</div>';
  };

  App.prototype.teamBox = function (t) {
    if (!t) return '';
    return '<div class="pmref-team"><div class="pmref-team-h">Team matrix' + (t.avoid ? ' <span class="pmref-badge red">DO NOT USE</span>' : '') + '</div>' +
      '<div class="pmref-small"><b>Suggested Romexis:</b> ' + esc(t.romexis) + '</div>' + (t.note ? '<div class="pmref-team-note">' + esc(t.note) + '</div>' : '') + '</div>';
  };

  // --------------------------------------------------------------- Viso
  App.prototype.vislabel = function (v) { return /^[A-I]/.test(v) ? 'Viso (' + v + ')' : 'Viso ' + v; };
  App.prototype.visolink = function (v) { return this.vk && this.vk[v] ? '<a href="#" class="pmref-vlink" data-viso="' + esc(v) + '">' + esc(this.vislabel(v)) + '</a>' : esc(v); };
  App.prototype.modelOk = function (u) { return this.s.model === 'all' || !u || u.indexOf('all') >= 0 || u.indexOf(this.s.model) >= 0; };
  App.prototype.visoMajor = function (v) { return /^[A-I]/.test(v) ? 9 : parseInt(v, 10); };
  App.prototype.visoMs = function (m, v) {
    var I = this.vidx, iv = I[v], L = this.vislabel.bind(this);
    if (m.last && I[m.last] != null) { if (iv > I[m.last]) return { k: 'no', t: 'Not supported (last was ' + L(m.last) + ')' }; if (iv === I[m.last]) return { k: 'last', t: 'Last supporting package' }; return { k: 'yes', t: 'Supported (ends after ' + L(m.last) + ')' }; }
    if (m.first_unsupported && I[m.first_unsupported] != null) return iv >= I[m.first_unsupported] ? { k: 'no', t: 'Not supported' } : { k: 'yes', t: 'Supported (ends at ' + L(m.first_unsupported) + ')' };
    if (m.first_supported && I[m.first_supported] != null) return iv >= I[m.first_supported] ? { k: 'yes', t: 'Applies' } : { k: 'info', t: 'Not yet' };
    return { k: 'info', t: 'Note' };
  };
  App.prototype.visoQnCard = function (q, badge) {
    return '<div class="pmref-qn"><div class="pmref-qn-h"><span class="pmref-badge red">' + esc(badge || 'Quality notification') + '</span> ' + this.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + '</div>' +
      '<div>' + esc(q.summary) + '</div><div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround) + '</div>' +
      (q.fixed_in ? '<div class="pmref-fixline">Fixed in ' + this.visolink(q.fixed_in) + '</div>' : '<div class="pmref-fixline open">No fixed version stated</div>') + '</div>';
  };

  // ---- "At a glance" update cards: downgrade restrictions and calibration after update
  // Follow "not required when updating from X" back through the packages until one that asked for calibration.
  App.prototype.calCascade = function (p, look) {
    var FROM = /not (?:required|mandatory)[^.]*?(?:when|if) updating from (?:Planmeca )?(?:Imaging|Viso) Package (\d+(?:\.\d+)?)(\s*(?:,|or|and)\s*\d)?/i;
    var ASK = /(?:recommended|required|must)[^.]*(?:(?:when|after) updating to|update to)|full [^.]*calibration is required/i;
    var chain = [p.v], cur = p, guard = 0;
    while (guard++ < 10) {
      var m = null; (cur.calibration || []).some(function (t) { m = FROM.exec(t); return m; });
      if (!m || m[2]) return null;
      var x = look[m[1]]; if (!x || chain.indexOf(x.v) >= 0) return null;
      chain.push(x.v);
      var cal = (x.calibration || []).filter(function (t) { return /calibrat/i.test(t); });
      if (cal.some(function (t) { return ASK.test(t) && !/not (required|mandatory)/i.test(t); })) return { base: x.v, chain: chain };
      cur = x;
    }
    return null;
  };
  App.prototype.glanceUpdate = function (p, unit, look, pre) {
    look = look || this.pk; pre = pre || 'Imaging Package ';
    var cas = this.calCascade(p, look);
    var keep = function (t) { return textForUnit(t, unit); };
    var clean = function (t) { t = String(t).replace(/(\.)\s+\d+\s+[A-Z][\s\S]*$/, '$1').replace(/\s+/g, ' ').trim(); return t.length > 260 ? t.slice(0, 257).replace(/\s\S*$/, '') + '…' : t; };
    var all = (p.notes || []).concat(p.calibration || [], (p.changes || []).map(function (c) { return c.text; })).filter(keep);
    var seen = {}, uniq = function (a) { return a.filter(function (x) { var k = x.toLowerCase().slice(0, 90); if (seen[k]) return false; seen[k] = 1; return true; }); };
    var dg = uniq(all.filter(function (t) { return /downgrad|will not work on older|not possible to downgrade/i.test(t) && !/tube-type/.test(t); }).map(clean));
    var cal = (p.calibration || []).filter(keep).filter(function (t) { return /calibrat/i.test(t) && !/secure boot|BIOS/i.test(t); }).map(clean);
    seen = {}; cal = uniq(cal);
    var notReq = cal.filter(function (t) { return /not (required|mandatory)/i.test(t); }), req = cal.filter(function (t) { return !/not (required|mandatory)/i.test(t) && /required|must/i.test(t); }),
      rec = cal.filter(function (t) { return notReq.indexOf(t) < 0 && req.indexOf(t) < 0; });
    var li = function (a, cls) { return a.map(function (t) { return '<li class="' + cls + '">' + esc(t) + '</li>'; }).join(''); };
    var dgCard = '<div class="pmref-card pmref-st-' + (dg.length ? 'no' : 'yes') + '"><div class="pmref-card-h">Downgrade</div><div class="pmref-pill">' + (dg.length ? 'Restricted' : 'No restriction stated') + '</div>' +
      (dg.length ? '<ul class="pmref-glul">' + li(dg, '') + '</ul><div class="pmref-small pmref-muted">Rolling back is not a troubleshooting option once this is installed on the affected hardware.</div>' : '<div class="pmref-small">The bulletin does not mention a downgrade limit.</div>') + '</div>';
    var calState = req.length || cas ? 'partial' : notReq.length ? 'yes' : 'info';
    var calCard = '<div class="pmref-card pmref-st-' + calState + '"><div class="pmref-card-h">Calibration after update</div><div class="pmref-pill">' +
      ((req.length && notReq.length) || cas ? 'Depends on the starting version' : req.length ? 'Required' : notReq.length ? (notReq.some(function (t) { return /from|if |prior/i.test(t); }) ? 'Not required from the versions listed' : 'Not required') : 'Not stated') + '</div>' +
      (cas ? '<div class="pmref-glcall"><b>Calibrate if the unit is coming from older than ' + esc(pre + cas.base) + ', or if the last calibration is more than a year old.</b>' +
          '<div class="pmref-small pmref-muted">Worked out by following the bulletins back: ' + esc(cas.chain.slice(0, -1).map(function (v, i) { return v + ' skips calibration only from ' + cas.chain[i + 1]; }).join('; ')) + '; ' + esc(cas.base) + ' asked for calibration when updating to it.</div></div>' : '') +
      (cal.length ? '<div class="pmref-glsub">From the bulletin</div><ul class="pmref-glul">' + li(notReq, 'ok') + li(req, 'warn') + li(rec, '') + '</ul>' : '<div class="pmref-small">The bulletin has no calibration statement.</div>') +
      '<div class="pmref-glfoot">Rule of thumb: calibrate if the last calibration is over a year old or when updating. A "not required when updating from X" line means smaller hops can skip it.</div></div>';
    return dgCard + calCard;
  };
  App.prototype.glanceSoftware = function (p, rxLabel) {
    var self = this;
    return '<div class="pmref-card pmref-wide"><div class="pmref-card-h">Workstation software</div>' +
      '<div class="pmref-small"><b>Romexis (listed in this bulletin):</b> ' + esc((p.romexis || []).join(', ') || 'none stated') + '</div>' +
      (p.rx_from_rx && p.rx_from_rx.length ? '<div class="pmref-small"><b>Romexis releases tested with this ' + rxLabel + ' series:</b> ' + p.rx_from_rx.map(function (v) { return self.rxlink(v); }).join(', ') + '</div>' : '') +
      '<div class="pmref-small"><b>Windows:</b> ' + esc((p.windows || []).join(', ') || 'not stated') + '</div><div class="pmref-small"><b>macOS:</b> ' + esc((p.macos || []).join(', ') || 'not stated') + '</div>' + this.teamDidapi(p.team_didapi) + '</div>';
  };
  App.prototype.viewViso = function () {
    var self = this, s = this.s, VI = this.vi, p = this.vk[s.vv], latest = VI.order[VI.order.length - 1];
    var h = '<section class="pmref-hero"><div><h2>' + esc(this.vislabel(p.v)) + '</h2><div class="pmref-meta">' + esc(p.bulletin) + ' &middot; ' + esc(p.date || '') + '</div></div><div>' + this.docLink('Open bulletin ' + p.bulletin + ' (PDF)', p.pdf, p.media) + '</div></section>';
    h += this.vflagBanner('viso', s.vv, p.team);
    var flags = VI.flags.filter(function (f) { return f.v.indexOf(s.vv) >= 0; });
    if (flags.length) h += '<div class="pmref-flags"><div class="pmref-flags-h">Source discrepancies / notes</div><ul>' + flags.map(function (f) { return '<li>' + esc(f.text) + '</li>'; }).join('') + '</ul></div>';
    h += this.teamBox(p.team);
    var comp = Object.keys(p.components).map(function (k) { return '<tr><th>' + esc(k) + '</th><td>' + esc(p.components[k]) + '</td></tr>'; }).join('');
    h += '<section><h3>At a glance</h3><h4>Update</h4><div class="pmref-sgrid pmref-gl2">' + this.glanceUpdate(p, undefined, this.vk, 'Viso Package ') + '</div><h4>Compatibility</h4><div class="pmref-sgrid pmref-gl2">' + this.glanceSoftware(p, 'Viso') +
      '<div class="pmref-card"><div class="pmref-card-h">RecoPC models</div><div class="pmref-small">' + esc(p.recopc_models || 'not stated') + '</div></div>' +
      '</div>' + (p.series_note ? '<div class="pmref-small pmref-muted" style="margin:-4px 0 10px">' + esc(p.series_note) + '</div>' : '') + '<table class="pmref-kv">' + comp + '</table></section>';
    var qns = VI.qn.filter(function (q) { return q.affects.indexOf(s.vv) >= 0 && self.modelOk(q.units); });
    var ms = VI.milestones.map(function (m) { return { m: m, st: self.visoMs(m, s.vv) }; });
    h += '<section><h3>Before you install</h3>' + (qns.length ? qns.map(function (q) { return self.visoQnCard(q); }).join('') : '<p class="pmref-muted">No quality notifications in the dataset target this package.</p>') +
      this.msTable(ms, this.vislabel(s.vv)) + '</section>';
    if (p.calibration.length) h += '<section><h3>Calibration when updating to this package</h3><ul>' + p.calibration.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></section>';
    var ki = p.known.filter(function (k) { return self.modelOk(k.units); });
    h += '<section><h3>Known issues in this package <span class="pmref-count">' + ki.length + '</span></h3><input class="pmref-search" type="search" placeholder="Filter issues, notes and changes on this page…">' +
      ki.map(function (k) {
        var since = k.first !== s.vv ? '<span class="pmref-tag">Listed since ' + self.visolink(k.first) + '</span>' : '<span class="pmref-tag new">New in this package</span>';
        var res = k.gone_from ? '<span class="pmref-tag ok">Not listed from ' + self.visolink(k.gone_from) + '</span>' : '<span class="pmref-tag open">Still listed in ' + esc(self.vislabel(latest)) + '</span>';
        return '<div class="pmref-ki" data-search="' + esc(k.text.toLowerCase()) + '">' + (k.units[0] !== 'all' ? k.units.map(function (u) { return '<span class="pmref-chip">' + esc(u) + '</span>'; }).join('') + ' ' : '') + self.bulletinRef(k.text) + '<div>' + since + ' ' + res + '</div></div>';
      }).join('') + (ki.length ? '' : '<p class="pmref-muted">No known issues listed' + (s.model !== 'all' ? ' for this model' : '') + '.</p>') + '</section>';
    h += this.laterFixes('viso', s.vv);
    if (p.notes.length) h += '<details class="pmref-det"><summary>Important notes from the bulletin (' + p.notes.length + ')</summary><ul>' + p.notes.map(function (n) { return '<li data-search="' + esc(n.toLowerCase()) + '">' + self.bulletinRef(n) + '</li>'; }).join('') + '</ul></details>';
    var ch = p.changes.filter(function (c) { return self.modelOk(c.units); }), g = { Fixed: [], New: [], Change: [] };
    ch.forEach(function (c) { (g[c.kind] || g.Change).push(c); });
    h += '<details class="pmref-det" open><summary>What changed in this package (' + ch.length + ')</summary>' + ['Fixed', 'New', 'Change'].map(function (k) {
      return g[k].length ? '<h4>' + k + ' (' + g[k].length + ')</h4><ul class="pmref-changes">' + g[k].map(function (c) { return '<li data-search="' + esc((c.component + ' ' + c.text).toLowerCase()) + '"><span class="pmref-comp">' + esc(c.component) + '</span> ' + self.bulletinRef(c.text) + '</li>'; }).join('') + '</ul>' : '';
    }).join('') + '</details>';
    return h;
  };
  App.prototype.viewVisoUpgrade = function () {
    var self = this, s = this.s, VI = this.vi, I = this.vidx;
    if (I[s.vto] <= I[s.vfrom]) s.vto = VI.order[Math.min(I[s.vfrom] + 1, VI.order.length - 1)];
    var A = this.vk[s.vfrom], B = this.vk[s.vto], ia = I[s.vfrom], ib = I[s.vto];
    var opt = function (sel, min) { return VI.order.slice().reverse().filter(function (v) { return I[v] >= (min || 0); }).map(function (v) { return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(self.vislabel(v)) + '</option>'; }).join(''); };
    var h = '<section class="pmref-upbar"><label class="pmref-field"><span>Currently installed</span><select class="pmref-vfrom">' + opt(s.vfrom) + '</select></label><span class="pmref-arrow">&rarr;</span>' +
      '<label class="pmref-field"><span>Target</span><select class="pmref-vto">' + opt(s.vto, ia + 1) + '</select></label><div class="pmref-small pmref-muted">Spans ' + (ib - ia) + ' package(s). Open the target: ' + this.visolink(s.vto) + '</div></section>';
    var gm = /^G\d$/.test(s.model) ? s.model : '';
    h += this.calPlan(VI.order, this.vk, s.vfrom, s.vto, 'all', 'Viso ', function (v) { return self.visolink(v); }, function (t) { var g = String(t).match(/\bG\d\b/g); return !gm || !g || g.indexOf(gm) >= 0; });
    // step-size rule
    var path = [], cur = s.vfrom, guard = 0;
    while (this.visoMajor(s.vto) - this.visoMajor(cur) > 3 && guard++ < 20) {
      var lim = this.visoMajor(cur) + 3, cand = null;
      VI.order.forEach(function (v) { if (I[v] > I[cur] && I[v] < ib && self.visoMajor(v) <= lim && !(self.vk[v].team && self.vk[v].team.avoid)) cand = v; });
      if (!cand) break; path.push(cand); cur = cand;
    }
    h += '<section><h3>Upgrade path</h3>' + (path.length ? '<div class="pmref-change-row pmref-ms-last"><b>Step the upgrade:</b> ' + [s.vfrom].concat(path, [s.vto]).map(function (v) { return self.visolink(v); }).join(' &rarr; ') +
      '<div class="pmref-small">Viso 21.3 and 22 bulletins recommend no more than three major versions per step (e.g. 16 &rarr; 19 &rarr; 22). Intermediate steps chosen from packages in this dataset.</div></div>' : '<div class="pmref-change-row pmref-ms-yes">Direct upgrade is within the three-major-version step recommendation.</div>') +
      (I[s.vto] >= I['21.3'] ? '<div class="pmref-change-row pmref-ms-no"><b>Viso v2 hardware:</b> after installing ' + esc(this.vislabel(s.vto)) + ' on a Viso v2, downgrading to an earlier package is not possible.</div>' : '') +
      (A.v === '12' || A.v === '12.1' || I[s.vfrom] < I['13'] ? (I[s.vto] >= I['13'] && I[s.vto] <= I['14'] ? '<div class="pmref-change-row pmref-ms-last"><b>IS-070A:</b> going to 13/14, update to Viso 12 first and then directly to 14 to avoid the RecoPC NVIDIA update loop.</div>' : '') : '') + '</section>';
    var avoidStep = path.filter(function (v) { return self.vk[v].team && self.vk[v].team.avoid; });
    if (B.team && (B.team.avoid || B.team.note)) h += '<section>' + this.teamBox(B.team) + '</section>';
    if (avoidStep.length) h += '<div class="pmref-flags">Suggested step ' + avoidStep.map(function (v) { return esc(self.vislabel(v)); }).join(', ') + ' is marked DO NOT USE in the team matrix - pick a neighbouring package.</div>';
    var rows = VI.milestones.map(function (m) { return { m: m, a: self.visoMs(m, s.vfrom), b: self.visoMs(m, s.vto) }; }).filter(function (x) { return x.a.k !== x.b.k; });
    h += '<section><h3>Support changes you cross</h3>' + (rows.length ? rows.map(function (x) { return '<div class="pmref-change-row pmref-ms-' + x.b.k + '"><b>' + esc(x.m.topic) + ':</b> ' + esc(x.b.t) + '. ' + esc(x.m.text) + ' <span class="pmref-src">' + self.bulletinRef(x.m.src) + '</span></div>'; }).join('') : '<p class="pmref-muted">No support milestones change between these packages.</p>') +
      '<table class="pmref-kv pmref-cmp"><tr><th></th><th>' + esc(this.vislabel(s.vfrom)) + '</th><th>' + esc(this.vislabel(s.vto)) + '</th></tr>' +
      '<tr><th>Romexis (listed)</th><td>' + esc(A.romexis.join(', ')) + '</td><td>' + esc(B.romexis.join(', ')) + '</td></tr>' +
      '<tr><th>Windows</th><td>' + esc(A.windows.join(', ')) + '</td><td>' + esc(B.windows.join(', ')) + '</td></tr><tr><th>macOS</th><td>' + esc(A.macos.join(', ')) + '</td><td>' + esc(B.macos.join(', ')) + '</td></tr>' +
      '<tr><th>RecoPC models</th><td>' + esc(A.recopc_models || '') + '</td><td>' + esc(B.recopc_models || '') + '</td></tr>' +
      Object.keys(Object.assign({}, A.components, B.components)).map(function (k) { var d = A.components[k] !== B.components[k]; return '<tr' + (d ? ' class="pmref-diff"' : '') + '><th>' + esc(k) + '</th><td>' + esc(A.components[k] || '') + '</td><td>' + esc(B.components[k] || '') + '</td></tr>'; }).join('') + '</table></section>';
    var qB = VI.qn.filter(function (q) { return q.affects.indexOf(s.vto) >= 0 && self.modelOk(q.units); });
    var qF = VI.qn.filter(function (q) { return q.affects.indexOf(s.vfrom) >= 0 && q.affects.indexOf(s.vto) < 0 && self.modelOk(q.units); });
    h += '<section><h3>Quality notifications</h3>' + (qB.length ? qB.map(function (q) { return self.visoQnCard(q, 'Affects target'); }).join('') : '<p class="pmref-muted">None target ' + esc(this.vislabel(s.vto)) + '.</p>') +
      qF.map(function (q) { return '<div class="pmref-qn ok"><span class="pmref-badge green">Resolved by upgrade</span> ' + self.docLink(q.id, q.pdf, q.media) + ' &mdash; ' + esc(q.title) + '</div>'; }).join('') + '</section>';
    var ka = A.known.filter(function (k) { return self.modelOk(k.units); }), kb = B.known.filter(function (k) { return self.modelOk(k.units); });
    var kbk = kb.map(function (k) { return k.key; }), kak = ka.map(function (k) { return k.key; });
    var li = function (arr, cls) { return arr.map(function (k) { return '<li class="' + cls + '">' + esc(k.text.length > 220 ? k.text.slice(0, 220) + '…' : k.text) + '</li>'; }).join(''); };
    h += '<section><h3>Known issues</h3><div class="pmref-3col"><div><h4 class="ok">No longer listed</h4><ul>' + li(ka.filter(function (k) { return kbk.indexOf(k.key) < 0; }), 'ok') + '</ul></div><div><h4 class="bad">Newly listed</h4><ul>' + li(kb.filter(function (k) { return kak.indexOf(k.key) < 0; }), 'bad') + '</ul></div></div></section>';
    var fixes = [];
    for (var k = ia + 1; k <= ib; k++) { var pv = this.vk[VI.order[k]]; pv.changes.forEach(function (c) { if (c.kind === 'Fixed' && self.modelOk(c.units)) fixes.push({ v: pv.v, c: c }); }); }
    h += '<details class="pmref-det"><summary>All fixes delivered between these packages (' + fixes.length + ')</summary><ul class="pmref-changes">' + fixes.map(function (f) { return '<li><span class="pmref-vtag">' + esc(self.vislabel(f.v)) + '</span><span class="pmref-comp">' + esc(f.c.component) + '</span> ' + esc(f.c.text) + '</li>'; }).join('') + '</ul></details>';
    return h;
  };
  App.prototype.viewVisoMatrix = function () {
    var self = this, VI = this.vi;
    return '<section><p class="pmref-muted">Newest first. Click a package to open it.</p><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Package</th><th>Date</th><th>DidapiKit</th><th>Viso SW</th><th>RecoPC SW</th><th>3D / ProCeph sensor</th><th>Romexis</th><th>Windows</th><th>macOS</th><th>Known issues</th><th>Team note</th></tr>' +
      VI.order.slice().reverse().map(function (v) {
        var p = self.vk[v], qn = VI.qn.filter(function (q) { return q.affects.indexOf(v) >= 0 && self.modelOk(q.units); }).length, fl = VI.flags.filter(function (f) { return f.v.indexOf(v) >= 0; }).length;
        return '<tr><td class="nowrap">' + self.visolink(v) + (qn ? ' <span class="pmref-badge red">' + qn + '</span>' : '') + (fl ? ' <span class="pmref-badge amber">!</span>' : '') + '</td><td class="nowrap">' + esc(p.date || '') + '</td><td>' + esc(p.components['DIDAPI / DidapiKit'] || '') + '</td><td>' + esc(p.components['Viso SW'] || '') + '</td><td>' + esc(p.components['RecoPC SW'] || '') + '</td><td>' + esc(p.components['3D / ProCeph sensor SW'] || '') + '</td><td>' + esc(p.romexis.join(', ')) + '</td><td>' + esc(p.windows.join(', ')) + '</td><td>' + esc(p.macos.join(', ')) + '</td><td class="num">' + p.known.filter(function (k) { return self.modelOk(k.units); }).length + '</td></tr>';
      }).join('') + '</table></div></section>';
  };
  App.prototype.viewVisoQN = function () {
    var self = this;
    return '<section>' + this.vi.qn.filter(function (q) { return self.modelOk(q.units); }).map(function (q) {
      return self.visoQnCard(q).replace('</div><div class="pmref-small"><b>Workaround', '</div><div class="pmref-small"><b>Affects:</b> ' + q.affects.map(function (v) { return self.visolink(v); }).join(', ') + '</div><div class="pmref-small"><b>Workaround');
    }).join('') + '</section>';
  };

  // --------------------------------------------------------------- hardware (PX-098P / PX-142A / Viso VS-001F, VS-009B, VS-004)
  App.prototype.serialBox = function (kind, ph) {
    var F = (this.d.hardware || {}).find_it || [];
    var how = F.length ? '<details class="pmref-howto"><summary><b>How to identify the hardware</b> (for customers and sales reps)</summary>' + F.map(function (f) { return '<div class="pmref-change-row"><b>' + esc(f[0]) + ':</b> ' + esc(f[1]) + ' <span class="pmref-src">' + esc(f[2]) + '</span></div>'; }).join('') + '</details>' : '';
    return how + '<div class="pmref-serial"><label class="pmref-field"><span>Check a serial number (include the letters)</span><input type="text" class="pmref-serial-in" data-kind="' + kind + '" placeholder="' + esc(ph) + '" value="' + esc(this.s.hwq || '') + '" autocomplete="off" spellcheck="false"></label><div class="pmref-serial-out">' + this.serialResult(kind, this.s.hwq || '') + '</div></div>';
  };
  App.prototype.serialResult = function (kind, q) {
    var self = this, x = String(q || '').toUpperCase().replace(/[\s\-]/g, ''), out = [];
    if (!x) return '<div class="pmref-small pmref-muted">Type the <b>whole</b> serial number, <b>including the letters at the start</b> (for example NTPV6072629, VXS1725856, PROV1749415, TDVP12345GG). The letters identify the product and its hardware version; the digits alone are not enough. Works for X-ray units, 3D / ProFace / ProCeph / Dimax / intraoral sensors, tube heads and ProTouch screens.</div>';
    var row = function (k, t) { out.push('<div class="pmref-change-row' + (k ? ' pmref-ms-' + k : '') + '">' + t + '</div>'); };
    if (!/^[A-Z]/.test(x)) return '<div class="pmref-change-row pmref-ms-last"><b>Include the letters.</b> Serial numbers start with letters that identify the product (NTP = ProMax 3D Mid, VXS = Viso G7, PRO = ProOne, DS = ProSensor, PT = ProTouch, ...). The digits on their own can match several products, so ask for the complete serial as printed on the label.</div>';
    (this.vi && this.vi.hardware ? this.vi.hardware.serials : []).forEach(function (r) {
      if (!new RegExp(r.pat).test(x)) return;
      var t = '<b>' + esc(r.what) + '</b>';
      if (r.min) t += ' &mdash; needs ' + self.visolink(r.min) + ' or newer';
      if (r.num) {
        var m = x.match(/\d+/), n = m ? parseInt(m[0], 10) : 0;
        var hits = r.num.filter(function (th, i) { return i > 0 && n >= th[0]; });
        if (!hits.length) hits = [r.num[0]];
        if (r.num.length > 2 && /parts \(Cat6A/.test(r.num[2][1]) && hits.length > 1) hits = [hits[hits.length - 1]];
        if (/^S(VS|WB)\d+H$/.test(x)) hits = [[0, 'Suffix H = grabber PCB version H (G-057C) - needs Viso 14 or newer.']];
        else if (/^S(VS|WB)\d+G$/.test(x)) hits = [[0, 'Suffix G = grabber PCB version G (G-057C, Cat6A cameras).']];
        t += hits.map(function (th) { return '<div class="pmref-small">' + esc(th[1]) + '</div>'; }).join('');
        if (/^V(XS|MS)\d/.test(x) && n < r.num[2][0]) t += '<div class="pmref-small pmref-muted">Built before the Canon tube change-over: Superior tube unless it was replaced (tube serial THT... = Canon, needs Viso 10.1+).</div>';
      }
      if (r.note) t += '<div class="pmref-small">' + esc(r.note) + '</div>';
      row(r.min ? 'last' : '', t);
    });
    var num = function () { var m = x.match(/\d+/); return m ? parseInt(m[0], 10) : -1; };
    var V = function (t) { return '<span class="pmref-small"> &mdash; ' + t + '</span>'; };
    // ---- X-ray units (G-057C)
    var vNote = /^(RPX|TPX|TPM|NTS|NTP|MXM)V/.test(x) ? '<div class="pmref-small">"V" after the prefix = redesigned parts for IEC 60601-1 ed. 3.1 (PX-131 power supply).</div>' : '';
    if (/^RPXV?\d/.test(x)) row('', '<b>ProMax 2D</b>' + V('deliveries from March 2001') + vNote);
    if (/^TPXV?\d/.test(x)) row('', '<b>ProMax 3D s' + (num() >= 7210001 ? ' (relaunched)' : ' or 3D Classic') + '</b>' + vNote);
    if (/^NTSV?\d/.test(x)) row('', '<b>ProMax 3D Plus</b>' + V('Oct 2013 model') + vNote);
    if (/^NTPV?\d/.test(x)) row('', '<b>ProMax 3D Mid' + (num() >= 7210001 ? ' or relaunched 3D Plus (serial &ge; 7210001)' : '') + '</b>' + vNote);
    if (/^TPMV?\d/.test(x)) row('', '<b>ProMax 3D Max</b>' + V('needs a CentOS RecoPC; last tested package IP 18.5 (team policy)') + vNote);
    if (/^MXMV?\d/.test(x)) row('', '<b>ProMax 3D Maximity</b>' + V('limited-market model') + vNote);
    if (/^PROV?\d/.test(x)) row('', '<b>ProOne</b>' + (/^PROV/.test(x) ? V('"V" = redesigned power supply, Oct 2017 (PO-024)') : ''));
    if (/^IPX\d/.test(x)) row('', '<b>Planmeca ProX</b> (intraoral X-ray)');
    if (/^(REC|XEC|RCC|XC)\d/.test(x)) row('last', '<b>Planmeca Proline</b>' + V('not supported from IP 18 (PO-090); last package 17.x'));
    // ---- 3D / ProFace / ProCeph sensors (G-057C version table)
    var sm = x.match(/^(TDSP|TDSC|TDVP|TDMP|TFSP|TFSC|TFDP|TFPP|TFMP|PPCS|TDS|TDX|TDV|TDM|TFS|TFD|TFM|FDM|MDM)(\d+)(G|GB|GG|HH)?$/);
    if (sm) {
      var pre = sm[1], suf = sm[3] || '', ver = { G: 4, GB: 5, GG: 6, HH: 7 }[suf];
      var NAME = { TDS: '3D s', TDSP: '3D s', TDSC: '3D s', TDX: '3D (first gen)', TDV: '3D / old 3D Mid', TDVP: '3D Classic / 3D s / 3D Plus', TDMP: '3D Mid / 3D Plus', TDM: '3D Max / Maximity', TFS: 'ProFace 3D s', TFSP: 'ProFace 3D s', TFSC: 'ProFace 3D s', TFD: 'ProFace 3D', TFDP: 'ProFace 3D Classic / 3D s', TFPP: 'ProFace 3D Plus', TFM: 'ProFace 3D Mid', TFMP: 'ProFace 3D Mid / 3D Plus', FDM: 'ProFace 3D Max', MDM: 'ProFace 3D Maximity', PPCS: 'ProCeph' };
      if (!ver && !suf) ver = pre === 'TDX' ? '1' : (pre === 'TDMP' || pre === 'TFMP') ? '3' : pre === 'TDVP' ? '2 (3D Classic) or 3 (3D Plus)' : (pre === 'FDM' || pre === 'MDM' || pre === 'PPCS') ? '' : '2';
      row(suf ? '' : 'last', '<b>' + esc(NAME[pre]) + ' sensor' + (ver ? ', version ' + ver : '') + '</b>' +
        (suf === 'HH' ? '<div class="pmref-small">v7: needs ' + this.vlink('18.4') + ' or newer.</div>' : '') +
        (suf ? '<div class="pmref-small">Letter suffix: not affected by IS-080. TD...G(B) sensors need ProMax SW 3.7.3.R or newer.</div>' : '') +
        (!suf && pre !== 'TDM' && pre !== 'FDM' && pre !== 'MDM' && pre !== 'PPCS' ? '<div class="pmref-small">No letter after the serial = sensor version 1-3: do not use ' + this.vlink('20') + ' (IS-080) - use 19 or 21+.</div>' : '') +
        (pre === 'TDS' ? '<div class="pmref-small">First-generation 3D s (PX-133): flat field calibration fails with RecoPC / sensor SW of the Romexis 4.3.0 - 4.4.3 era; use 4.5.0 or newer.</div>' : '') +
        (/^(TD|TF)..[PC]/.test(pre) || /^...[PC]/.test(pre) ? '<div class="pmref-small">P-series sensor: meets the Endo mode / Braces protocol requirement (PX-142A).</div>' : '') +
        (pre === 'PPCS' ? '<div class="pmref-small">ProCeph requires CPU PCB version H or newer.</div>' : '') +
        ((suf === 'GB') && /^(TDVP|TDMP|TFDP|TFMP)$/.test(pre) ? '<div class="pmref-small">TDVP/TDMP/TFDP/TFMP ...GB also ship in relaunched 3D s / 3D Plus (from Dec 2018); the larger active area needs the upgrade licence.</div>' : ''));
    }
    // ---- Dimax (2D) sensors
    if (/^RDX\d/.test(x)) row(num() >= 309911 ? 'last' : 'last', '<b>ProMax ' + (num() >= 309911 ? 'Dimax3' : 'Dimax2') + ' sensor</b><div class="pmref-small">' + (num() >= 309911 ? 'Last package for Dimax3 is ' + this.vlink('17.1') + ' (PX-155). Retrofit kit FE001243 (Dimax4).' : 'Dimax2 - long unsupported; retrofit to Dimax4 (FE001243).') + '</div>');
    if (/^RDD\d/.test(x)) row('', '<b>ProMax Dimax4 sensor</b>' + V('from April 2011'));
    if (/^RD\d/.test(x)) row('last', '<b>Proline Dimax2/3 sensor</b>' + V('Proline not supported from IP 18'));
    if (/^PD[XD]\d/.test(x)) row('', '<b>ProOne Dimax4 sensor</b>' + V('needs ProOne SW 1.7 or newer'));
    // ---- intraoral sensors
    if (/^DSH/.test(x)) row('', '<b>ProSensor HD</b>');
    else if (/^DSR/.test(x)) row('', '<b>ProSensor HD (refurbished)</b>');
    else if (/^DS\d/.test(x)) {
      var d = num(), six = String(d).length === 6;
      if (six && d >= 137000 && d <= 170777) row('', '<b>ProSensor</b>' + V('DS137... to DS170777'));
      else if (six && d > 170777 && d < 180000) row('last', '<b>Dixi or ProSensor - check the label</b><div class="pmref-small">G-057C says only DS137... to DS170777 are ProSensors, but the ProX parts manual refers to ProSensors from DS171107. Read the sensor label: Dixi sensors are unsupported from IP 20 (' + this.vlink('19') + ' is the last package).</div>');
      else if (six) row('last', '<b>Planmeca Dixi sensor</b><div class="pmref-small">Only DS137... to DS170777 are ProSensors. All Dixi sensors are unsupported from IP 20 - ' + this.vlink('19') + ' is the last package.</div>');
      else row('', '<b>ProSensor or Dixi</b><div class="pmref-small">ProSensor serials run DS137... to DS170777; any other DS... is a Dixi (unsupported from IP 20).</div>');
    }
    // ---- tube heads
    if (/^RPP/.test(x)) row('', '<b>ProMax 2D tube head (fixed)</b>');
    if (/^TPP/.test(x)) row('', '<b>ProMax 3D & 2D tube head (fixed)</b>');
    if (/^KPP/.test(x)) row(num() >= 19020001 ? 'last' : '', '<b>ProMax 3D & 2D tube head (fixed or rotating)</b>' + (num() >= 19020001 ? '<div class="pmref-small">S/N KPP19020001 or later: IS-023 false bad pixels in 3D flat field with Device Tool before IP 2019-01.</div>' : ''));
    if (/^TH[STC]/.test(x)) row('', '<b>120 kV tube head - ' + ({ S: 'Superior', T: 'Canon', C: 'CEI (Viso)' })[x.charAt(2)] + '</b>' +
      (x.charAt(2) === 'T' ? '<div class="pmref-small">Viso: needs ' + this.visolink('10.1') + ' or newer (VS-004); About menu shows D_059SBR; uses the 0.2 mm Cu filter with an extra Device Tool flat field step.</div>' : '') +
      (x.charAt(2) === 'S' ? '<div class="pmref-small">Viso: replaced by the Canon tube as a spare (10037858); see IS-053 for ProCeph E317 on Viso 11.x.</div>' : '') +
      (x.charAt(2) !== 'C' ? '<div class="pmref-small">ProMax: 3D Plus / Mid / Max only; not a retrofit option (factory minimum PSU2 A4, MCM B5, CAM G1, collimator M001).</div>' : ''));
    if (/^PTH/.test(x)) row('', '<b>ProOne tube head</b>');
    if (/^ITPX/.test(x)) row('', '<b>ProX tube head</b>');
    else if (/^ITHA?\d/.test(x)) row('', '<b>Planmeca Intra tube head</b>');
    if (/^RTH/.test(x)) row('', '<b>Proline tube head</b>' + V(num() >= 47597 ? 'new electrical connectors (RTH047597+)' : 'old connectors (before RTH047597) - see P-089'));
    // ---- ProTouch (G-068: last digit = version)
    var pt = x.match(/^PT\d+V(\d)$/);
    if (pt) {
      var pv = +pt[1], PT = this.d.hardware && this.d.hardware.protouch, rowPT = PT && PT[pv - 1];
      row(pv === 1 ? 'last' : '', '<b>ProTouch ' + pv + (pv === 6 ? ' (Viso: Touch screen 6)' : '') + '</b>' + (rowPT ? '<div class="pmref-small">ProMax SW ' + esc(rowPT.sw) + '. Part ' + esc(rowPT.part) + '. ' + esc(rowPT.note) + '</div>' : '') +
        (pv === 6 ? '<div class="pmref-small">Needs ' + this.vlink('22') + ' (ProMax) or ' + this.visolink('19') + ' (Viso). Spare V6 on 3.9.16 may fail to update to IP 23 / 23.1 / 24.1 - install IP 22 ProMax SW first (PX-165A).</div>' : ''));
    }
    this.serialGeneration(x, row);
    return out.length ? out.join('') : '<div class="pmref-small pmref-muted">No rule in the bulletins matches this serial. Check that the letters are included and typed as printed.</div>';
  };
  // hardware generation from serial cut-overs, approximate build dates, likely factory ProTouch
  App.prototype.serialGeneration = function (x, row) {
    var self = this, H = this.d.hardware; if (!H || !H.serial_rules) return;
    var m = x.match(/^([A-Z]+?)(V?)(\d+)([A-Z]*)$/); if (!m) return;
    var letters = m[1] + m[2], n = parseInt(m[3], 10);
    var VBASE = ['RPX', 'TPX', 'NTP', 'TPM', 'NTS', 'MXM', 'PRO'];
    var base = letters, isV = false;
    if (/V$/.test(letters) && VBASE.indexOf(letters.slice(0, -1)) >= 0) { base = letters.slice(0, -1); isV = true; }
    var lines = [];
    H.serial_rules.forEach(function (r) {
      if (r.pre.indexOf(base) < 0 && r.pre.indexOf(letters) < 0) return;
      if (r.skip_nonv && !isV) return;
      if (r.max && n > r.max) return;
      var hit;
      if (r.op === 'any') hit = r.v === null || (r.v === 'v' ? isV : !isV);
      else if (r.v === 'v' && !isV) hit = r.op === 'le' || r.op === 'lt';
      else if (r.v === 'nonv' && isV) hit = r.op === 'ge' || r.op === 'gt';
      else if (r.op === 'range') hit = n >= r.n && n <= r.n2;
      else hit = r.op === 'ge' ? n >= r.n : r.op === 'gt' ? n > r.n : r.op === 'le' ? n <= r.n : n < r.n;
      var t = hit ? r.yes : r.no;
      if (t) lines.push('<li>' + esc(t) + ' <span class="pmref-src">' + esc(r.src) + '</span></li>');
    });
    if (lines.length) row('', '<b>Hardware generation</b> (from serial cut-overs in the parts manuals)<ul class="pmref-ul">' + lines.join('') + '</ul>');
    // approximate build date
    var A = (H.serial_dates || {})[letters], built = null;
    if (A) {
      var lo = null, hi = null;
      A.forEach(function (a) { if (a[0] <= n) lo = a; else if (!hi) hi = a; });
      if (lo || hi) {
        built = { from: lo ? lo[1] : null, to: hi ? hi[1] : null };
        row('', '<b>Approximate build date:</b> ' + (lo && hi ? 'between ' + esc(lo[1]) + ' and ' + esc(hi[1]) : lo ? 'after ' + esc(lo[1]) : 'before ' + esc(hi[1])) +
          '<div class="pmref-small pmref-muted">Placed between serials with known dates: ' + (lo ? esc(lo[2]) : '') + (lo && hi ? '; ' : '') + (hi ? esc(hi[2]) : '') + '.</div>');
      }
    }
    // likely factory interface
    var PTG = this.ptBySerial(letters, n, ((this.tcRecords(letters, n) || {}).built || {}).date || '');
    if (PTG) row(PTG.v1 ? 'last' : '', '<b>User interface at delivery:</b> ' + (PTG.v1 ? '<span class="pmref-tag warn">&#9888; could be ProTouch 1</span> ' : '') + esc(PTG.label) + '<div class="pmref-small">' + esc(PTG.note) + '</div>' +
      '<div class="pmref-small pmref-muted">Retrofits since delivery only go newer. The sure way is the type label on the back of the ProTouch (serial ends in V + version). Table: Hardware &rsaquo; Rules &amp; serials &rsaquo; ProTouch by serial.</div>');
    if (['VXS', 'VMS', 'VXSG', 'VMSG', 'VXSZ'].indexOf(letters) >= 0) {
      row('', '<b>Touch screen:</b> Touch screen 6 (ProTouch 6.0) has shipped on Viso since March 2025 and needs Viso 19 or newer; units built earlier have the previous touch screen unless replaced. <span class="pmref-src">G-068</span>');
    }
  };
  App.prototype.ptTable = function () {   // ProTouch by serial, per ProMax series (PX-131, PX-139, PX-153, G-068 + our serial ranges)
    var self = this, PS = (this.d.hardware || {}).protouch_serial; if (!PS) return '';
    var S = [['ProMax 2D', 'RPX'], ['ProMax 3D s / Classic', 'TPX'], ['ProMax 3D Plus (2013 model)', 'NTS'], ['ProMax 3D Mid, relaunched 3D Plus', 'NTP'], ['ProMax 3D Max', 'TPM']];
    var rows = S.map(function (x) {
      var b = x[1], first = PS.pt4_first[b], w = self.ptWindow6(b);
      return '<tr><td class="nowrap"><b>' + esc(x[0]) + '</b><div class="pmref-small pmref-muted">' + b + '&hellip; / ' + b + 'V&hellip;</div></td>' +
        '<td><span class="pmref-tag warn">&#9888;</span> Colour GUI or ProTouch 1&ndash;3' + (/^(TPX|NTP|NTS)$/.test(b) ? '<div class="pmref-small">except ' + b + PS.relaunch[0] + ' and up (relaunched, Dec 2018 on): ProTouch 4 or newer</div>' : '') + '</td>' +
        '<td>' + (first ? 'ProTouch 2 or 3' : 'ProTouch 2 or newer') + '</td>' +
        '<td>' + (first ? 'ProTouch 4 or newer from <b>' + b + 'V' + first + '</b>' : '<span class="pmref-muted">not listed in PX-139</span>') + '</td>' +
        '<td>' + (w ? 'between <b>' + b + 'V' + w.from + '</b> and <b>' + b + 'V' + w.to + '</b>' : '<span class="pmref-muted">no records</span>') + '</td></tr>';
    }).join('');
    return '<section><h3 data-fold="ptserial">ProTouch by serial</h3>' +
      '<div class="pmref-small">What the unit had <b>when it left the factory</b>. The question that matters: could it be ProTouch 1 or the Colour GUI? Neither is supported from Imaging Package 18 (' + self.bulletinRef('PX-153') + ').</div>' +
      '<div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Series</th><th>No V in the serial<div class="pmref-small">built before the V (PX-131)</div></th><th>V serial, below the ProTouch 4 serial<div class="pmref-small">from 19 Sep 2016 (PX-131)</div></th><th>From the first ProTouch 4.0 unit<div class="pmref-small">from 14 Sep 2017 (PX-139)</div></th><th>ProTouch 6 likely from<div class="pmref-small">from Mar 2025 (G-068); window from our serial ranges</div></th></tr>' + rows + '</table></div>' +
      '<ul class="pmref-ul pmref-small"><li><b>V = not ProTouch 1.</b> ProTouch 1 was delivered Aug 2013 to Jun 2015 (' + self.bulletinRef('PX-153') + '); the V (new power supply) is on factory units from 19 Sep 2016 (' + self.bulletinRef('PX-131') + ', EU first, later elsewhere: a 3D Classic without V, ' + PS.nonv_late[0] + ', is still named in May 2017, ' + self.bulletinRef('IS-006A') + ').</li>' +
      '<li><b>ProTouch 4 serials:</b> the first units with ProTouch 4.0 (' + self.bulletinRef('PX-139') + '). When ProTouch 5 replaced 4 is not in our bulletins.</li>' +
      '<li><b>ProTouch 6 window:</b> between the last serial range in our records built before Mar 2025 and the first built from Mar 2025 (' + self.bulletinRef('G-068') + ' gives the date only). Units near the change can still have ProTouch 5.</li>' +
      '<li><b>On site</b> (' + self.bulletinRef('PX-153') + '): the Colour GUI looks completely different; ProTouch 1 has small speaker holes near the middle of the back cover, later versions larger holes at the side; ProTouch 3 and newer have a type label whose serial ends in the version (PT311365V6 = ProTouch 6). Retrofits only ever go newer.</li></ul></section>';
  };
  App.prototype.bindSerial = function () {
    var self = this;
    Array.prototype.forEach.call(this.root.querySelectorAll('.pmref-serial-in'), function (inp) {
      inp.oninput = function () { self.s.hwq = inp.value; inp.parentNode.parentNode.querySelector('.pmref-serial-out').innerHTML = self.serialResult(inp.getAttribute('data-kind'), inp.value); self.bind(); };
    });
  };
  App.prototype.viewHardware = function () {
    var self = this, H = this.d.hardware, s = this.s;
    if (!H) return '<p class="pmref-muted">No hardware data.</p>';
    var sec = s.hwsec || 'features', SECS = [['features', 'Feature requirements'], ['boards', 'Boards & configuration'], ['releases', 'ProMax SW history'], ['rules', 'Rules & serials']];
    var h = '<div class="pmref-segs pmref-hwnav">' + SECS.map(function (x) { return '<button type="button" class="pmref-seg' + (x[0] === sec ? ' on' : '') + '" data-hwsec="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (sec === 'features') {
      h += '<section><h3>Imaging feature requirements</h3><p class="pmref-small pmref-muted">' + esc(H.feature_note) + ' Source: ' + this.bulletinRef('PX-142A') + '.</p><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Feature</th><th>Romexis</th><th>RecoPC</th><th>RecoPC SW</th><th>ProMax models</th><th>ProMax SW</th><th>ProTouch</th><th>Other</th></tr>' +
        H.features.map(function (f) { return '<tr><td class="nowrap"><b>' + esc(f.f) + '</b></td><td>' + esc(f.rx) + '</td><td>' + esc(f.reco) + '</td><td>' + esc(f.recosw) + '</td><td>' + esc(f.promax) + '</td><td>' + esc(f.sw) + '</td><td class="' + (f.pt ? 'pmref-c-last' : 'pmref-c-yes') + '">' + (f.pt ? 'Required' : 'Colour GUI OK') + '</td><td>' + esc(f.other) + '</td></tr>'; }).join('') + '</table></div></section>';
    } else if (sec === 'boards') {
      var M = H.models, cell = function (v, i) { return esc(Array.isArray(v) ? v[i] : v); };
      h += '<section><h3>PCB revisions supported (IP 20 - 22 tables)</h3><p class="pmref-small pmref-muted">Same ranges for every package from IP 20 to 22 in ' + this.bulletinRef('PX-098P') + ' (03.03.2025). Newer packages are not in PX-098P yet.</p><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>PCB</th><th>PCB code</th><th>Spare part</th>' + M.map(function (m) { return '<th>' + esc(m.replace('ProMax ', '')) + '</th>'; }).join('') + '<th>Notes</th></tr>' +
        H.pcbs.map(function (p) { return '<tr><td class="nowrap"><b>' + esc(p.pcb) + '</b></td><td class="nowrap">' + esc(p.code) + '</td><td>' + esc(p.spare) + '</td>' + M.map(function (m, i) { return '<td class="nowrap">' + cell(p.rev, i) + '</td>'; }).join('') + '<td class="pmref-small">' + esc(p.note) + '</td></tr>'; }).join('') + '</table></div></section>';
      h += '<section><h3>Configuration by model (IP 22)</h3><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Item</th>' + M.map(function (m) { return '<th>' + esc(m.replace('ProMax ', '')) + '</th>'; }).join('') + '<th>Notes</th></tr>' +
        H.config.map(function (c) { return '<tr><td class="nowrap"><b>' + esc(c.item) + '</b></td>' + c.vals.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '<td class="pmref-small">' + esc(c.note) + '</td></tr>'; }).join('') + '</table></div>' +
        '<div class="pmref-team"><b>US / team policy overrides the RecoPC row:</b> Dell T3600 ended with IP 21.1 and the whole T5810 line ended with IP 22 &mdash; see the Reconstruction PCs tab.</div></section>';
      if (H.protouch) h += '<section><h3>ProTouch versions (G-068)</h3><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Assembly</th><th>Part</th><th>Needs ProMax SW</th><th>Notes</th></tr>' + H.protouch.map(function (p) { return '<tr><td class="nowrap"><b>' + esc(p.v) + '</b></td><td>' + esc(p.part) + '</td><td>' + esc(p.sw) + '</td><td class="pmref-small">' + esc(p.note) + '</td></tr>'; }).join('') + '</table></div><div class="pmref-small pmref-muted">The ProTouch serial number ends in V + version (e.g. PT311365V6). ProTouch 1 has small speaker holes near the middle of the back cover (PX-153).</div></section>';
    } else if (sec === 'releases') {
      h += '<section><h3>ProMax software history</h3><p class="pmref-small pmref-muted">Selected tested ProMax software versions and the Romexis version current at release (' + this.bulletinRef('PX-098P') + '). "Packages" are matched from the Imaging Package bulletins by ProMax SW version.</p><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Released</th><th>ProMax SW</th><th>User interface</th><th>Romexis at release</th><th>Imaging Package</th><th>Notes</th></tr>' +
        H.releases.slice().reverse().map(function (r) {
          var ip = r.ip ? r.ip.split(/\s*&\s*/).map(function (v) { return self.pk[v] ? self.vlink(v) : esc(v); }).join(' &amp; ') : (r.ip_calc ? r.ip_calc.split(', ').map(function (v) { return self.vlink(v); }).join(', ') : '');
          return '<tr><td class="nowrap">' + esc(r.date) + '</td><td class="nowrap"><b>' + esc(r.sw) + '</b></td><td class="nowrap">' + esc(r.gui) + '</td><td>' + esc(r.rx) + '</td><td>' + ip + '</td><td class="pmref-small">' + esc(r.note) + '</td></tr>'; }).join('') + '</table></div></section>';
    } else {
      h += '<section><h3>Serial number check</h3>' + this.serialBox('pm', 'e.g. TDVP12345GG, RDX312000, DS150000, PT311365V6') + '</section>';
      h += this.ptTable();
      // grouped by part of the unit; groups and rules alphabetical
      var abcH = function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); }, grpH = [];
      H.rules.forEach(function (r) { if (grpH.indexOf(r.group) < 0) grpH.push(r.group); }); grpH.sort(abcH);
      h += '<section><h3>Hardware rules</h3>' + grpH.map(function (g) {
        return '<h4 class="pmref-hwgroup">' + esc(g) + '</h4>' + H.rules.filter(function (r) { return r.group === g; }).sort(function (a, b) { return abcH(a.topic, b.topic); }).map(function (r) { return '<div class="pmref-change-row"><b>' + esc(r.topic) + ':</b> ' + esc(r.text) + ' <span class="pmref-src">' + self.bulletinRef(r.src) + '</span></div>'; }).join('');
      }).join('') + '</section>';
      h += '<section><h3>Source discrepancies</h3>' + H.flags.map(function (f) { return '<div class="pmref-flag">' + esc(f) + '</div>'; }).join('') + '</section>';
    }
    return h;
  };
  App.prototype.viewVisoHardware = function () {
    var self = this, H = this.vi.hardware;
    if (!H) return '<p class="pmref-muted">No hardware data.</p>';
    var h = '<section><h3>Serial number check</h3>' + this.serialBox('viso', 'e.g. VMSG..., VXS1725700, SWB175100G, THT...') + '</section>';
    h += '<section><h3>Hardware versions</h3><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Version</th><th>From</th><th>Serials</th><th>Min. package</th><th>What changed</th></tr>' +
      H.versions.map(function (v) { return '<tr><td class="nowrap"><b>' + esc(v.name) + '</b></td><td class="nowrap">' + esc(v.when) + '</td><td>' + esc(v.serial) + '</td><td class="nowrap">' + (v.min ? self.visolink(v.min) : '') + '</td><td class="pmref-small">' + esc(v.text) + '</td></tr>'; }).join('') + '</table></div></section>';
    h += '<section><h3>Sensor head spare parts</h3><div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Part</th><th>Code</th></tr>' + H.parts.map(function (p) { return '<tr><td>' + esc(p[0]) + '</td><td class="nowrap">' + esc(p[1]) + '</td></tr>'; }).join('') + '</table></div>' +
      H.notes.map(function (n) { return '<div class="pmref-small">' + esc(n) + '</div>'; }).join('') + '<div class="pmref-small pmref-muted">Sources: ' + this.bulletinRef('VS-001F, VS-009B, VS-004') + '. Give the sensor serial number when ordering sensor head parts.</div></section>';
    return h;
  };

  // --------------------------------------------------------------- issue history (all products)
  App.prototype.viewHistory = function () {
    var self = this, s = this.s, P = s.prod, list = (this.d.history || {})[P] || [];
    var link = P === 'pm' ? function (v) { return self.vlink(v); } : P === 'viso' ? function (v) { return self.visolink(v); } : function (v) { return self.rxlink(v); };
    var lab = P === 'pm' ? function (v) { return self.vlabel(v); } : P === 'viso' ? function (v) { return self.vislabel(v); } : function (v) { return self.rk[v] ? self.rk[v].label : v; };
    var ok = function (x) {
      if (P === 'pm') return matchUnit(x.units, s.unit, s.shared);
      if (P === 'viso') return self.modelOk(x.units);
      var o = Array.isArray(x.os) ? x.os[0] : x.os; return self.osOk(o);
    };
    var rows = list.filter(ok), fixes = rows.filter(function (x) { return x.kind === 'fix'; }); rows = rows.filter(function (x) { return x.kind !== 'fix'; });
    var isOpen = function (x) { return x.status === 'open' || x.status === 'conflict'; };
    var card = function (x) {
      var st = x.status === 'fixed' ? '<span class="pmref-tag ok">' + (x.fix ? 'Fixed in ' + link(x.fix) : 'Fixed') + '</span>'
        : x.status === 'dropped' ? '<span class="pmref-tag ok" title="No explicit fix statement - the issue simply stops being listed">Not listed from ' + link(x.fix) + '</span>'
        : x.status === 'conflict' ? '<span class="pmref-tag new">Fix claimed in ' + link(x.fix) + ', still listed</span>'
        : '<span class="pmref-tag open">Open</span>';
      var src = x.kind === 'fix' ? '<span class="pmref-tag">Fix note only &middot; ' + self.bulletinRef(x.src) + '</span>' : x.kind === 'qn' ? '<span class="pmref-tag new">Quality notification &middot; ' + self.bulletinRef(x.src) + '</span>' : '<span class="pmref-tag">Known issue &middot; ' + self.bulletinRef(x.src) + '</span>';
      var when = x.date ? (x.date_src === 'qn' ? 'Reported ' + esc(x.date) : x.date_src === 'fix' ? 'Fix released ' + esc(x.date) : 'First listed ' + esc(x.date)) : '';
      var aff = x.kind === 'fix' ? self.fixStart(P, x) : x.found ? (x.kind === 'qn' ? 'Affects ' : 'Listed in ') + link(x.found) + (x.last && x.last !== x.found ? ' &ndash; ' + link(x.last) : '') + (x.first_in_dataset ? ' <span class="pmref-muted">(already listed in the oldest bulletin here)</span>' : '') : '';
      var also = x.listed ? ' &middot; also a bulletin known issue ' + link(x.listed[0]) + (x.listed[1] !== x.listed[0] ? ' &ndash; ' + link(x.listed[1]) : '') : '';
      var txt = (x.title + ' ' + x.detail + ' ' + x.workaround + ' ' + x.src + ' ' + lab(x.found || '') + ' ' + (x.fix ? lab(x.fix) : '')).toLowerCase();
      return '<div class="pmref-qn pmref-hist' + (isOpen(x) ? ' is-open' : '') + '" data-text="' + esc(txt) + '"><div class="pmref-small">' + src + ' ' + st + ' <span class="pmref-muted">' + when + '</span></div>' +
        '<div class="pmref-qn-h">' + esc(x.title) + '</div>' +
        (x.detail ? '<div class="pmref-small">' + esc(x.detail) + '</div>' : '') +
        (x.workaround ? '<div class="pmref-small"><b>Workaround:</b> ' + esc(x.workaround) + '</div>' : '') +
        (x.fix_text ? '<div class="pmref-small"><b>Fix:</b> ' + esc(x.fix_text) + '</div>' : '') +
        '<div class="pmref-small pmref-muted">' + aff + also + '</div></div>';
    };
    var open = rows.filter(isOpen), closed = rows.filter(function (x) { return !isOpen(x); });
    var h = '<section><div class="pmref-hist-bar"><input type="search" class="pmref-hist-q" placeholder="Filter issues (text, bulletin, version)" value="' + esc(s.histq || '') + '"><span class="pmref-small pmref-muted">Newest first by the date the issue was first reported (quality notification date) or first listed (bulletin date). &ldquo;Not listed from&rdquo; means the issue disappears from the known-issue list without an explicit fix statement.</span></div>';
    h += '<h3>Open issues <span class="pmref-count">' + open.length + '</span></h3>' + (open.length ? open.map(card).join('') : '<p class="pmref-muted">None for this filter.</p>');
    h += '<details class="pmref-hist-closed"' + (s.histOpen ? ' open' : '') + '><summary><b>Resolved or no longer listed</b> <span class="pmref-count">' + closed.length + '</span></summary>' + closed.map(card).join('') + '</details>' +
      (fixes.length ? '<details class="pmref-hist-closed pmref-hist-fixes"><summary><b>Fixed without an earlier notice</b> <span class="pmref-count">' + fixes.length + '</span> <span class="pmref-small pmref-muted">bugs that first appear in a bulletin as already fixed; start usually not stated</span></summary>' + fixes.map(card).join('') + '</details>' : '') + '</section>';
    return h;
  };
  App.prototype.bindHistory = function () {
    var self = this, q = this.root.querySelector('.pmref-hist-q'), det = this.root.querySelector('.pmref-hist-closed');
    if (!q) return;
    var apply = function () {
      var t = (q.value || '').toLowerCase().trim(); self.s.histq = q.value;
      Array.prototype.forEach.call(self.root.querySelectorAll('.pmref-hist'), function (el) { el.style.display = !t || el.getAttribute('data-text').indexOf(t) >= 0 ? '' : 'none'; });
      if (t) Array.prototype.forEach.call(self.root.querySelectorAll('.pmref-hist-closed'), function (d) { d.open = true; });
    };
    q.oninput = apply; if (det) det.ontoggle = function () { self.s.histOpen = det.open; };
    apply();
  };

  // --------------------------------------------------------------- unit hardware (ProOne / ProSensor / ProX)
  App.prototype.viewUnitHardware = function () {
    var self = this, s = this.s, u = s.u, H = this.d.hardware || {}, notes = (H.unit_notes || {})[u] || [];
    var h = '<section><h3>Serial number check</h3>' + this.serialBox('pm', { proone: 'e.g. PROV1234567, PDX123456, PTH...', prosensor: 'e.g. DS150000, DSH..., DS200000', prox: 'e.g. IPX..., ITPX...' }[u] || '') + '</section>';
    notes = notes.slice().sort(function (a, b) { return a[0].localeCompare(b[0], undefined, { numeric: true, sensitivity: 'base' }); });
    if (notes.length) h += '<section><h3>Hardware notes</h3>' + notes.map(function (n) { return '<div class="pmref-change-row"><b>' + esc(n[0]) + ':</b> ' + esc(n[1]) + ' <span class="pmref-src">' + self.bulletinRef(n[2]) + '</span></div>'; }).join('') + '</section>';
    var ms = this.d.milestones.filter(function (m) { return matchUnit(m.units, s.unit, false); });
    if (ms.length) h += '<section><h3>Support milestones</h3>' + ms.map(function (m) { return '<div class="pmref-change-row"><b>' + esc(m.topic) + ':</b> ' + esc(m.text) + ' <span class="pmref-src">' + self.bulletinRef(m.src) + '</span></div>'; }).join('') + '</section>';
    if (u === 'prox') {
      var rows = [];
      this.order.forEach(function (v) { var p = self.pk[v]; (p.changes || []).forEach(function (c) { if ((c.units || []).indexOf('prox') >= 0) rows.push([v, c]); }); });
      h += '<section><h3>ProX-related changes in Imaging Packages</h3>' + (rows.length ? rows.reverse().map(function (r) { return '<div class="pmref-change-row"><span class="pmref-tag">' + esc(r[1].kind) + '</span> ' + self.vlink(r[0]) + ' &mdash; ' + esc(r[1].text) + '</div>'; }).join('') : '<p class="pmref-muted">None found.</p>') + '</section>';
    }
    return h;
  };

  // --------------------------------------------------------------- spare parts (from the Part Trap manuals)
  App.prototype.viewParts = function () {
    var self = this, s = this.s, P = (this.d.parts || {})[s.u];
    if (!P) return '<p class="pmref-muted">No spare parts manual in the dataset for this unit.</p>';
    var rows = P.rows, byPn = {}, pmm = s.u === 'promax' ? this.htModel() : '';
    var PMAP = { '2d_s2': /\b2D\b/, '2d_s3': /\b2D\b/, '3dc': /3D (Classic|s)\b|ProMax 3D(?! Max)/, '3dpm': /3D (Plus|Mid)\b|ProMax 3D(?! Max)/, '3dmax': /3D Max|Maximity|ProMax 3D(?! Max)/ };
    if (pmm) rows = rows.filter(function (r) { var m = r.models || ''; return !m || m === 'not stated' || PMAP[pmm].test(m); });
    var tcm = s.u === 'promax' ? this.tcModel(this.tcParse()) : '';   // the exact model from the unit bar
    if (tcm) { var tok = tcm.replace(/^ProMax /, '').replace(/^2D S[23]$/, '2D'); rows = rows.filter(function (r) { var m = r.models || ''; if (!m || m === 'not stated') return true; var L = m.split(', '); return L.indexOf(tok) >= 0 || (/^3D/.test(tok) && (L.indexOf('ProMax 3D') >= 0 || L.indexOf('ProMax 3D / Viso') >= 0)); }); }
    rows.forEach(function (r) { byPn[r.pn] = r; });
    if (s.partkit && byPn[s.partkit]) return this.viewKit(P, byPn, byPn[s.partkit]);
    s.partkit = null;
    var cats = [], areas = [], models = {};
    rows.forEach(function (r) {
      if (r.top && cats.indexOf(r.category) < 0) cats.push(r.category);
      (r.areas || []).forEach(function (a) { if (areas.indexOf(a) < 0) areas.push(a); });
      (r.models || '').split(', ').forEach(function (m) { if (m && m !== 'not stated') models[m] = 1; });
    });
    var opt = function (list, cur, all) { return '<option value="">' + all + '</option>' + list.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); };
    var nTop = rows.filter(function (r) { return r.top; }).length, nKits = rows.filter(function (r) { return r.contains && r.contains.length; }).length;
    var h = '<section><div class="pmref-small pmref-muted">' + (!P.pdf ? esc(P.source) + '. Recertified (refurbished) numbers are listed next to each PC: use them where possible.</div>' : '') + (P.pdf ? esc(P.source) + '. ' + nTop + ' parts and kits in the list (' + nKits + ' kits; their contents open from the kit). Only parts confirmed in our item list are listed, plus parts from our item list that are not in the parts manual (tagged). Fasteners are left out for now. Refurbished part numbers are in the second column: use them where possible. Click a page link to open the manual with the part number highlighted. To confirm a number, check the manual page before ordering.</div>' : '') +
      '<div class="pmref-team pmref-partpolicy"><div class="pmref-team-h">Parts policy</div>' +
        '<div><b>Equipment under warranty:</b> recommend the refurbished part number wherever one is listed (Refurbished part number column). Tube heads: never recommend a refurbished tube head (none are listed).</div>' +
        (s.u === 'reco' ? '<div style="margin-top:4px"><b>Reco PC and Imaging PC hardware failures:</b> the office contacts Dell support first. Check the warranty with the PC\'s service tag (label on the case): [[Dell warranty]]. Recommend part numbers only after that.</div>' : '') + '</div>' +
      (tcm ? '<div class="pmref-small pmref-tcnote">Showing the parts listed for <b>' + esc(tcm) + '</b> (from the unit bar at the top), plus parts the manual lists for every model. Change the Model there to see others.</div>' : '') +
      '<div class="pmref-parts-bar"><input type="search" class="pmref-parts-q" placeholder="Search part number, name or location" value="' + esc(s.partq || '') + '">' +
      '<select class="pmref-parts-cat">' + opt(cats, s.partcat, 'All part types') + '</select>' +
      '<select class="pmref-parts-area">' + opt(areas, s.partarea, 'All areas of the unit') + '</select>' +
      (Object.keys(models).length && s.u !== 'promax' ? '<select class="pmref-parts-model">' + opt(Object.keys(models).sort(), s.partmodel, 'All models') + '</select>' : '') +
      '<label class="pmref-check"><input type="checkbox" class="pmref-parts-nip"' + (s.partnip ? ' checked' : '') + '> include "not in production"</label></div>';
    var order = cats.slice(); rows.forEach(function (r) { if (order.indexOf(r.category) < 0) order.push(r.category); });
    h += '<div class="pmref-parts-index"><div class="pmref-small pmref-muted">Pick a part type, choose an area of the unit, or search.</div><div class="pmref-refcards">' + order.map(function (c) {
      var n = rows.filter(function (r) { return r.category === c && r.top; }).length; if (!n) return '';
      return '<a href="#" class="pmref-refcard pmref-partcard" data-cat="' + esc(c) + '"><b>' + esc(c) + '</b> <span class="pmref-count">' + n + '</span></a>';
    }).join('') + '</div></div><div class="pmref-parts-clear" hidden><a href="#" class="pmref-parts-all">&larr; All part types</a></div>';
    order.forEach(function (c) {
      var rs = rows.filter(function (r) { return r.category === c; });
      if (!rs.length) return;
      h += '<details class="pmref-parts-cat-block" open data-cat="' + esc(c) + '"><summary><b>' + esc(c) + '</b> <span class="pmref-count"></span></summary><div class="pmref-scroll"><table class="pmref-matrix pmref-parts"><colgroup><col style="width:14%"><col style="width:14%"><col style="width:34%"><col style="width:24%"><col style="width:14%"></colgroup><tr><th>Part number</th><th>Refurbished part number</th><th>Name</th><th>Where in the unit</th><th>Model</th></tr>' +
        rs.map(function (r) { return self.partRow(P, byPn, r, true); }).join('') + '</table></div></details>';
    });
    return h + '</section>';
  };
  App.prototype.partRow = function (P, byPn, r, filterable, ctxKit) {
    var self = this, UL = { promax: 'ProMax', viso: 'Viso', proone: 'ProOne', prox: 'ProX' };
    var txt = (r.pn + ' ' + r.name + ' ' + (r.mname || '') + ' ' + (r.serial || '') + ' ' + r.location + ' ' + (r.notes || '') + ' ' + (r.refurbs || []).map(function (x) { return x.pn + ' refurb'; }).join(' ') + ' ' + (r.kit_of || []).map(function (k) { return k + ' ' + (byPn[k] ? byPn[k].name : ''); }).join(' ')).toLowerCase();
    var notes = [];
    if (r.programmed && r.programmed.length) notes.push('Programmed: ' + r.programmed.map(function (x) { return esc(x.pn); }).join(', '));
    if (r.serial) notes.push('<span class="pmref-serial">Serial: ' + esc(r.serial) + '</span> <span class="pmref-muted">(G-057C)</span>');
    if (r.mname) notes.push('<span class="pmref-muted">Parts manual name: ' + esc(r.mname) + '</span>');
    if (r.contains && r.contains.length) notes.push('<a href="#" class="pmref-kitlink" data-kit="' + esc(r.pn) + '">Kit &middot; ' + r.contains.length + ' parts &rsaquo;</a>');
    (r.kit_of || []).forEach(function (k) { if (byPn[k] && k !== ctxKit) notes.push('Part of <a href="#" class="pmref-kitlink" data-kit="' + esc(k) + '">' + esc(k) + ' ' + esc(byPn[k].name) + '</a>'); });
    if (r.refurb_of) notes.push('Refurbished exchange for ' + esc(r.refurb_of));
    if (r.notes) notes.push(esc(r.notes));
    if (r.also && r.also.length) notes.push('Also in the ' + esc(r.also.map(function (x) { return UL[x] || x; }).join(', ')) + ' parts list');
    if (r.status !== 'Current') notes.push('Not in production chapter');
    var where = r.location.split(' | ').map(function (loc) {
      var m = loc.match(/^(.*)\(p\. (\d+)\)$/);
      if (!m || !P.pdf) return esc(loc);
      var bx = (P.hl && P.hl[r.pn] || {})[m[2]], u = self.pdfUrl(P.pdf, P.media, +m[2], null, bx, r.pn);
      return esc(m[1]) + (u ? '<a class="pmref-doc" href="' + esc(u) + '" target="_blank" rel="noopener">p. ' + m[2] + '</a>' : '(p. ' + m[2] + ')');
    }).join('<br>');
    var attrs = filterable ? ' data-text="' + esc(txt) + '" data-models="' + esc(r.models) + '" data-areas="' + esc((r.areas || []).join('|')) + '" data-nip="' + (r.status !== 'Current' ? 1 : 0) + '" data-top="' + (r.top ? 1 : 0) + '"' : '';
    var where2 = r.src === 'erp' ? '<span class="pmref-muted">' + (r.areas && r.areas.length ? esc(r.areas.join(', ')) + '<br>' : '') + 'Not in the parts manual</span>' : where;
    var refurb = (r.refurbs || []).map(function (x) { return '<b class="pmref-refurb" title="' + esc(x.name) + '">' + esc(x.pn) + '</b>'; }).join('<br>');
    return '<tr class="pmref-part' + (r.status !== 'Current' ? ' nip' : '') + (r.contains && r.contains.length ? ' kit' : '') + '"' + attrs + '>' +
      '<td><b>' + esc(r.pn) + '</b>' + (r.src === 'erp' ? ' <span class="pmref-tag" title="In our item list but not in the Planmeca parts manual">not in parts manual</span>' : '') + '</td>' +
      '<td>' + refurb + '</td>' +
      '<td>' + esc(r.name) + (notes.length ? '<div class="pmref-small pmref-muted">' + notes.join('. ') + '</div>' : '') + '</td>' +
      '<td class="pmref-small">' + where2 + '</td>' +
      '<td class="pmref-small">' + esc(r.models === 'not stated' ? '' : r.models) + '</td></tr>';
  };
  App.prototype.viewKit = function (P, byPn, k) {
    var self = this;
    var parts = (k.contains || []).map(function (pn) { return byPn[pn]; }).filter(Boolean);
    parts.sort(function (a, b) { return (b.contains && b.contains.length ? 1 : 0) - (a.contains && a.contains.length ? 1 : 0) || (a.fastener ? 1 : 0) - (b.fastener ? 1 : 0) || a.name.localeCompare(b.name); });
    var trail = (k.kit_of || []).filter(function (x) { return byPn[x]; }).map(function (x) { return '<a href="#" class="pmref-kitlink" data-kit="' + esc(x) + '">' + esc(x) + ' ' + esc(byPn[x].name) + '</a>'; });
    return '<section><div class="pmref-small"><a href="#" class="pmref-kitlink" data-kit="">&lsaquo; Back to all parts</a>' + (trail.length ? ' &middot; inside ' + trail.join(', ') : '') + '</div>' +
      '<h3 style="margin-top:10px">Kit ' + esc(k.pn) + ' &mdash; ' + esc(k.name) + '</h3>' +
      '<div class="pmref-small pmref-muted">' + parts.length + ' parts drawn inside this kit\'s dashed outline in the manual. Each part also has its own number for ordering separately.</div>' +
      '<div class="pmref-scroll"><table class="pmref-matrix pmref-parts"><colgroup><col style="width:14%"><col style="width:14%"><col style="width:34%"><col style="width:24%"><col style="width:14%"></colgroup><tr><th>Part number</th><th>Refurbished part number</th><th>Name</th><th>Where in the unit</th><th>Model</th></tr>' +
      self.partRow(P, byPn, k, false).replace('<tr class="pmref-part', '<tr class="pmref-part pmref-kithead') +
      parts.map(function (r) { return self.partRow(P, byPn, r, false, k.pn); }).join('') + '</table></div></section>';
  };
  App.prototype.bindParts = function () {
    var self = this, r = this.root;
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-kitlink'), function (a) {
      a.onclick = function (e) { e.preventDefault(); self.s.partkit = a.getAttribute('data-kit') || null; self.render(); self.root.scrollIntoView({ behavior: 'smooth' }); };
    });
    var q = r.querySelector('.pmref-parts-q');
    if (!q) return;
    var cat = r.querySelector('.pmref-parts-cat'), area = r.querySelector('.pmref-parts-area'), mod = r.querySelector('.pmref-parts-model'), nip = r.querySelector('.pmref-parts-nip');
    var apply = function () {
      var t = (q.value || '').toLowerCase().trim(), c = cat.value, ar = area.value, m = mod ? mod.value : '', n = nip.checked;
      self.s.partq = q.value; self.s.partcat = c; self.s.partarea = ar; self.s.partmodel = m; self.s.partnip = n;
      Array.prototype.forEach.call(r.querySelectorAll('.pmref-parts-cat-block'), function (b) {
        var vis = 0, show = !c || b.getAttribute('data-cat') === c;
        Array.prototype.forEach.call(b.querySelectorAll('.pmref-part'), function (tr) {
          var md = tr.getAttribute('data-models');
          var ok = show && (t ? tr.getAttribute('data-text').indexOf(t) >= 0 : tr.getAttribute('data-top') === '1') &&
            (!ar || ('|' + tr.getAttribute('data-areas') + '|').indexOf('|' + ar + '|') >= 0) &&
            (!m || md === 'not stated' || (', ' + md + ',').indexOf(', ' + m + ',') >= 0) && (n || tr.getAttribute('data-nip') === '0');
          tr.style.display = ok ? '' : 'none'; if (ok) vis++;
        });
        b.style.display = vis ? '' : 'none';
        var cnt = b.querySelector('.pmref-count'); if (cnt) cnt.textContent = vis;
      });
    };
    q.oninput = apply; cat.onchange = apply; area.onchange = apply; if (mod) mod.onchange = apply; nip.onchange = apply;
    var idx = r.querySelector('.pmref-parts-index'), clr = r.querySelector('.pmref-parts-clear'), apply0 = apply;
    apply = function () {   // nothing picked: show the part-type index instead of every table
      apply0(); var idle = !q.value.trim() && !cat.value && !area.value;
      if (idx) idx.hidden = !idle; if (clr) clr.hidden = idle;
      if (idle) Array.prototype.forEach.call(r.querySelectorAll('.pmref-parts-cat-block'), function (b) { b.style.display = 'none'; });
    };
    q.oninput = apply; cat.onchange = apply; area.onchange = apply; if (mod) mod.onchange = apply; nip.onchange = apply;
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-partcard'), function (a) { a.onclick = function (e) { e.preventDefault(); cat.value = a.getAttribute('data-cat'); apply(); }; });
    var all = r.querySelector('.pmref-parts-all'); if (all) all.onclick = function (e) { e.preventDefault(); q.value = ''; cat.value = ''; area.value = ''; apply(); };
    apply();
  };



  // --------------------------------------------------------------- How To (small linked pages)
  var WHERE = { pc: ['On the workstation', 'pmref-w-dt'], unit: ['On the unit', 'pmref-w-unit'], dt: ['Device Tool', 'pmref-w-dt'], mech: ['Mechanical', 'pmref-w-mech'], check: ['Check exposure', 'pmref-w-check'] };
  var KIND = { user: 'End-user steps', adj: 'Adjustments', setting: 'Settings & quick tasks', maint: 'Maintenance checks', install: 'Install steps', cover: 'Removing covers', replace: 'Replacing parts' };
  var AREAKIND = { adj: 1, cover: 1, replace: 1, user: 1 };
  App.prototype.htModel = function () { var M = (this.d.howto.models || {})[this.s.u]; if (!M) return ''; var m = (this.s.htmodel || {})[this.s.u]; return m && m !== 'all' ? m : ''; };
  App.prototype.htOk = function (only) { var m = this.htModel(); return !only || !m || only.indexOf(m) >= 0; };
  App.prototype.htModelName = function (k) { var M = (this.d.howto.models || {})[this.s.u] || [], r = k; M.forEach(function (x) { if (x[0] === k) r = x[1]; }); return r; };
  var SRCTAG = { manual: ['Manual', 'Named in the manual step'], spec: ['Screw spec', 'Follows from the screw standard'], parts: ['Parts drawing', 'From the parts drawing; verify'], team: ['Team', 'Team field knowledge'] };
  App.prototype.htFlat = function (P) {
    // stages flattened to numbered entries: {page, t, n, group}
    var out = [], n = 0, self = this, occ = {};
    var key = function (pg) { occ[pg] = (occ[pg] || 0) + 1; return pg + '#' + occ[pg]; };
    P.stages.forEach(function (st) {
      if (typeof st === 'string') out.push({ page: st, n: ++n, key: key(st) });
      else if (st.group) st.pages.forEach(function (pg, i) { out.push({ page: pg, n: ++n, group: st.group, gi: i, key: key(pg) }); });
      else if (st.page) { var k = key(st.page); if (self.htOk(st.only)) out.push({ page: st.page, t: st.t, n: ++n, key: k, only: st.only }); }
    });
    return out;
  };
  App.prototype.htProc = function (id) { var r = null; (this.d.howto.procs[this.s.u] || []).forEach(function (p) { if (p.id === id) r = p; }); return r; };
  App.prototype.viewHowTo = function () {
    var self = this, s = this.s, H = this.d.howto, PG = H.pages, UCAT = { 'For the office': 1, 'Quality checks': 1, 'Cleaning & care': 1, 'Romexis quick reference': 1 };
    var umode = s.tab === 'enduser', list = (H.procs[s.u] || []).filter(function (p) { return !!UCAT[p.cat] === umode; });
    if (s.htKey !== s.u + s.tab) { s.htKey = s.u + s.tab; s.htp = ''; s.htpg = ''; s.htctx = null; s.hts = []; }
    var link = function (dk, p, label) { return self.refLink(dk, p, label || ('p' + p)); };
    var docLabel = function (dk) { var D = self.d.ref.docs[dk]; return D ? D.label : dk; };
    var wtag = function (x) { var w = WHERE[x.where] || [x.where, '']; return '<span class="pmref-wtag ' + w[1] + '">' + esc(w[0]) + '</span>' + (x.team ? ' <span class="pmref-wtag pmref-w-team">Team: do first</span>' : ''); };
    var ptitle = function (x) { return (AREAKIND[x.kind] && x.area ? x.area + ': ' : '') + x.title; };
    var pglink = function (id, ctx, label) { var x = PG[id]; if (!x) return esc(id); return '<a href="#" class="pmref-htnav" data-pg="' + id + '"' + (ctx ? ' data-ctx="' + ctx + '"' : '') + '>' + esc(label || ptitle(x)) + '</a>'; };
    var Mdl = (H.models || {})[s.u], model = this.htModel();
    var modelSel = function (lead) {
      if (!Mdl) return '';
      return '<div class="pmref-htmodel"><label><b>' + esc(lead) + '</b> <select class="pmref-htmodel-sel">' + Mdl.map(function (m) { return '<option value="' + m[0] + '"' + ((model || 'all') === m[0] ? ' selected' : '') + '>' + esc(m[1]) + '</option>'; }).join('') + '</select></label>' +
        '<span class="pmref-small pmref-muted"> Shows only the procedures, stages, fail steps, covers and parts for that model. Remembered on this computer.</span></div>';
    };
    var onlyTag = function (only) { return only && !model ? ' <span class="pmref-wtag pmref-w-model">' + esc(only.map(function (k) { return self.htModelName(k).replace(/^ProMax /, ''); }).join(' / ')) + ' only</span>' : ''; };
    var proclink = function (id, label, at) { var p = self.htProc(id); return p ? '<a href="#" class="pmref-htnav" data-proc="' + id + '"' + (at ? ' data-at="' + at + '"' : '') + '>' + esc(label || p.title) + '</a>' : ''; };
    var crumbs = function (parts) {
      return '<div class="pmref-htcrumb">' + (s.hts && s.hts.length ? '<button type="button" class="pmref-foldall pmref-htback">&larr; Back</button>' : '') +
        '<a href="#" class="pmref-htnav" data-home="1">' + (umode ? 'End user' : 'How To') + '</a>' + parts.map(function (x) { return ' <span class="pmref-muted">&rsaquo;</span> ' + x; }).join('') + '</div>';
    };
    var extraTools = function (pages) {
      var named = [], der = [];
      pages.forEach(function (x) {
        (x.xtools || []).forEach(function (t) { if (named.indexOf(t) < 0) named.push(t); });
        (x.derived || []).forEach(function (d) { if (named.indexOf(d[1]) < 0 && !der.some(function (e) { return e[1] === d[1]; })) der.push(d); });
      });
      if (!named.length && !der.length) return '';
      return '<div><h4>Named in the steps</h4><ul class="pmref-htlist">' + named.map(function (t) { return '<li><b>' + esc(t.charAt(0).toUpperCase() + t.slice(1)) + '</b> <span class="pmref-srctag pmref-st-manual">Manual</span></li>'; }).join('') +
        der.map(function (d) { return '<li><b>' + esc(d[1]) + '</b> <span class="pmref-srctag pmref-st-spec" title="Follows from the screw standard">Screw spec</span><div class="pmref-small pmref-muted">For ' + esc(d[0]) + ' screws</div></li>'; }).join('') + '</ul></div>';
    };
    var toolList = function (ids, pages) {
      var groups = []; ids.forEach(function (k) { var t = H.tools[k]; if (t && groups.indexOf(t[0]) < 0) groups.push(t[0]); });
      return '<div class="pmref-httools">' + groups.map(function (g) {
        return '<div><h4>' + esc(g) + '</h4><ul class="pmref-htlist">' + ids.filter(function (k) { return H.tools[k] && H.tools[k][0] === g; }).map(function (k) {
          var t = H.tools[k], tag = SRCTAG[t[3]] || [t[3], ''];
          return '<li><b>' + esc(t[1]) + '</b>' + (t[2] ? ' <code>' + esc(t[2]) + '</code>' : '') + ' <span class="pmref-srctag pmref-st-' + t[3] + '" title="' + esc(tag[1]) + '">' + esc(tag[0]) + '</span> ' + (t[5] ? link(t[4], t[5]) : '') +
            (t[6] ? '<div class="pmref-small pmref-muted">' + esc(t[6]) + '</div>' : '') + '</li>';
        }).join('') + '</ul></div>';
      }).join('') + (pages ? extraTools(pages) : '') + '</div>';
    };
    // In-text references use the manual's printed page numbers; links need the PDF page. Each manual's
    // footer map (data: docs[dk].poff + exceptions in .pmap) converts them. The quoted section name is passed
    // to the viewer, which highlights it; if that section is also a page in the app, a second link opens it.
    var normT = function (t) { return (t || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').replace(/[\s.:]+$/, '').trim(); };
    var byTitle = self._htByTitle;
    if (!byTitle) { byTitle = self._htByTitle = {}; Object.keys(PG).forEach(function (id) { var k = PG[id].d + '|' + normT(PG[id].title); if (!byTitle[k]) byTitle[k] = id; }); }
    var pdfPage = function (dk, n) { var D = self.d.ref.docs[dk] || {}; return (D.pmap && D.pmap[n]) || n + (D.poff || 0); };
    var FIG = /\b(?:the )?(?:figures?|diagrams?|illustrations?)(?: shown)?(?: below| above| on the page)?/gi;
    var linkify = function (t, x) {
      if (!x || !x.d) return esc(t).replace(/\{\{[^}]*\}\}/g, '');
      var seg = function (u) { return x.guide ? esc(u) : esc(u).replace(FIG, function (m) { return link(x.d, x.p, m); }); };  // guide pages show the figures themselves
      var out = '', last = 0, m, re = /\{\{(fig|pdf|eref|pg|proc|sec)(?::([^|}]*))?(?:\|([^}]*))?\}\}|\bpages? (\d+)\b/g;
      while ((m = re.exec(t))) {
        out += seg(t.slice(last, m.index)); last = m.index + m[0].length;
        if (m[1] === 'fig') { out += link(x.d, x.p, 'the figure on the manual page (p' + x.p + ')'); continue; }
        if (m[1] === 'pdf') { out += link(x.d, +m[2], m[3] || ('p' + m[2])); continue; }
        if (m[1] === 'proc') { out += proclink(m[2], m[3]) || esc(m[3] || ''); continue; }
        if (m[1] === 'sec') { out += '<a href="#" class="pmref-caljump" data-sec="' + esc(m[2]) + '">' + esc(m[3] || '') + '</a>'; continue; }
        if (m[1] === 'pg') { out += PG[m[2]] && m[2] !== x.id ? (inProc[m[2]] ? stageLink(m[2], m[3]) : pglink(m[2], null, m[3])) : esc(m[3] || ''); continue; }
        if (m[1] === 'eref') { out += '<a href="#" class="pmref-goeref" data-title="' + esc(m[2]) + '">' + esc(m[3] || m[2]) + '</a>'; continue; }
        var pre = t.slice(Math.max(0, m.index - 160), m.index), q = (pre.match(/["“]([^"“”]{3,110})["”][^"“”]{0,40}$/) || [])[1] || '';
        out += self.refLink(x.d, pdfPage(x.d, +m[4]), m[0], q);
        var tid = q && byTitle[x.d + '|' + normT(q)];
        if (tid && tid !== x.id) out += ' <span class="pmref-small">(' + (inProc[tid] ? stageLink(tid, 'steps in the app') : pglink(tid, null, 'steps in the app')) + ')</span>';
      }
      return out + seg(t.slice(last));
    };
    var noteHtml = function (n, x) {
      if (!n) return '';
      var PV = 'Preset values: see the End user reference tab.', pv = n.indexOf(PV) >= 0;
      n = n.replace(PV, '').trim();
      var parts = n ? n.split(/\s+(?=(?:Note|Warning|Caution|NOTE|WARNING|CAUTION):)/) : [];
      if (parts.length === 1 && n.length > 450) { var ss = n.split(/(?<=[.!?])\s+(?=[A-Z])/); parts = [ss.slice(0, 2).join(' ')].concat(ss.length > 2 ? [ss.slice(2).join(' ')] : []); }
      var fmt = function (t) { var m = t.match(/^(Note|Warning|Caution|NOTE|WARNING|CAUTION):\s*([\s\S]*)$/); return '<div class="pmref-htnote1">' + (m ? '<b>' + m[1].charAt(0) + m[1].slice(1).toLowerCase() + ':</b> ' + linkify(m[2], x) : linkify(t, x)) + '</div>'; };
      var L = parts.map(fmt), keep = n.length < 450 ? L.length : 2;
      return '<div class="pmref-small pmref-muted pmref-htnote">' + L.slice(0, keep).join('') +
        (pv ? '<div class="pmref-htnote1"><b>Preset values:</b> <a href="#" class="pmref-goeref" data-title="">End user reference tab</a></div>' : '') +
        (L.length > keep ? '<details><summary>More from the manual (' + (L.length - keep) + ')</summary>' + L.slice(keep).join('') + '</details>' : '') + '</div>';
    };
    var stepList = function (steps, x) {
      var h = '<ol class="pmref-htsteps">', open = false, inSub = false;
      steps.forEach(function (st) {
        if (st === '\u0000') { if (inSub) h += '</ol>'; if (open) h += '</li>'; h += '</ol><div class="pmref-htsep"></div><ol class="pmref-htsteps">'; open = inSub = false; return; }
        if (st.charAt(0) === '\t') { if (!open) { h += '<li>'; open = true; } if (!inSub) { h += '<ol type="a" class="pmref-htsubs">'; inSub = true; } h += '<li>' + linkify(st.slice(1), x) + '</li>'; return; }
        if (inSub) { h += '</ol>'; inSub = false; } if (open) h += '</li>';
        h += '<li>' + linkify(st, x); open = true;
      });
      if (inSub) h += '</ol>'; if (open) h += '</li>';
      return h + '</ol>';
    };
    // QA guides: the values the report must show to pass, filtered by the model chosen at the top
    var passBox = function (P) {
      var Q = P.pass; if (!Q) return '';
      var gs = Q.groups.filter(function (g) { return self.htOk(g.only); });
      return '<div class="pmref-pass"><div class="pmref-pass-h">To pass the QA, the report must show these values</div>' +
        '<div class="pmref-pass-team"><b>Check every value:</b> ' + esc(Q.team) + '</div>' +
        gs.map(function (g) {
          return (gs.length > 1 || Q.groups.length > 1 ? '<h4>' + esc(g.label) + '</h4>' : '<h4>' + esc(g.label) + '</h4>') +
            '<table class="pmref-kv pmref-passtbl"><tr><th>Material</th><th>Measurement</th><th>Must be</th></tr>' + g.rows.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td class="pmref-passval">' + esc(r[2]) + '</td></tr>'; }).join('') + '</table>' +
            (g.note ? '<div class="pmref-small">' + esc(g.note) + '</div>' : '') + (g.src ? '<div class="pmref-small pmref-muted">Source: ' + link(g.src[0], g.src[1], docLabel(g.src[0]) + ', p' + g.src[1]) + '</div>' : '');
        }).join('') + (Q.note ? '<div class="pmref-small">' + esc(Q.note) + '</div>' : '') +
        (Q.src ? '<div class="pmref-small pmref-muted">Source: ' + link(Q.src[0], Q.src[1], docLabel(Q.src[0]) + ', p' + Q.src[1]) + '</div>' : '') + '</div>';
    };
    // ---------------- guide style (claude/guide-style.md): the complete manual section, with figures and page tags
    var TAGOF = function (dk) {
      if (/^bul_/.test(dk)) return dk.slice(4);   // bulletins cited by topic guides: "IS-113 p.7"
      if (dk === 'tg') return 'TG'; if (dk === 'dt' || /^dt/.test(dk)) return 'DT'; if (/^um_|_um$/.test(dk)) return 'UM';
      if (/_in\d?$/.test(dk)) return 'IM'; if (/^(pm|vi)_r/.test(dk)) return 'KIT'; if (dk === 'pm_qa') return 'QA'; if (dk === 'isu' || dk === 'didapi') return 'SW'; return 'TM';
    };
    var printedOf = function (dk, pdfpg) {
      var D = self.d.ref.docs[dk] || {}, hit = null;
      Object.keys(D.pmap || {}).forEach(function (k) { if (+D.pmap[k] === +pdfpg) hit = +k; });
      return hit || pdfpg - (D.poff || 0);
    };
    var ptag = function (dk, pdfpg) { return pdfpg ? ' <span class="pmref-ptag">' + link(dk, pdfpg, TAGOF(dk) + ' p.' + printedOf(dk, pdfpg)) + '</span>' : ''; };
    var figUrl = function (n) { return (window.PMREF_FIGS && window.PMREF_FIGS[n]) || (self.opts.figBase || 'figs/') + encodeURIComponent(n); };
    var figsHtml = function (fs) {
      if (!fs || !fs.length) return '';
      return '<div class="pmref-gfigs' + (fs.length > 1 ? ' pmref-gfigs-n' : '') + '">' + fs.map(function (f) {
        return '<figure><img loading="lazy" src="' + esc(figUrl(f[0])) + '" alt="' + esc(f[1] || 'Figure from the manual') + '">' + (f[1] ? '<figcaption>' + esc(f[1]) + '</figcaption>' : '') + '</figure>';
      }).join('') + '</div>';
    };
    var LVL = /^(IMPORTANT|NOTE|CAUTION|WARNING|DANGER)\b:?\s*/;
    var inl = function (t, x) {
      var m = t.match(LVL); if (!m) return linkify(t, x);
      var l = m[1].charAt(0) + m[1].slice(1).toLowerCase();
      return '<b class="pmref-glvl pmref-glvl-' + l.toLowerCase() + '">' + l + ':</b> ' + linkify(t.slice(m[0].length), x);
    };
    var RADBOX = '<div class="pmref-grad"><div class="pmref-grad-h">Radiation protection</div><ul>' +
      '<li>Press the exposure button from a protected area, and never stand in the path of the beam.</li>' +
      '<li>Use a barrier whenever you can. Without one, stand at least 2 m (about 6.5 ft) from the tube head and out of the path of the primary beam (<a href="https://www.fda.gov/media/84818/download" target="_blank" rel="noopener" class="pmref-ext">ADA / FDA, Dental Radiographic Examinations, 2012</a>, "Operator protection").</li>' +
      '<li><b>Follow your state\'s rules.</b> Some states require you to leave the room during exposures; others allow distance or a barrier. Your state radiation control program has the rules (<a href="https://www.crcpd.org" target="_blank" rel="noopener" class="pmref-ext">CRCPD state directory</a>).</li>' +
      '<li><span class="pmref-wtag pmref-w-team">Team practice (Nov 2026)</span> Stand at least 6.5 ft (2 m) from the unit, or behind the tube head, a wall or other shielding, every time you expose. Why: radiation falls off with the square of the distance (inverse square law), and the tube head sends the beam in one direction only, towards the sensor.</li></ul></div>';
    var EXPO = /exposure button|press(?:ing)? the exposure|take an exposure/i;
    var needsRad = function (x) { return !!(x.guide && x.guide.rad) || EXPO.test((x.steps || []).join(' ') + ' ' + (x.ok || '')); };
    var needsData = function (x) { return self.isDataTopic(x.unit, x.title, (x.steps || []).join(' ') + ' ' + (x.note || '')); };
    var BANNER = '<div class="pmref-gbanner"><b>AUTHORIZED SERVICE ONLY:</b> Only an authorized Planmeca distributor or certified technician is authorized to remove covers and perform service on this equipment. Any unauthorized personnel servicing, opening, or modifying this equipment risk voiding the product warranty and may result in denial of support on future technical service calls without an authorized technician present.</div>';
    var showBanner = !umode && s.u !== 'rx';
    var appliesTo = function (only) {
      var U = { promax: 'ProMax', proone: 'ProOne', prosensor: 'ProSensor', prox: 'ProX', viso: 'Viso', reco: 'Reconstruction PC' }[s.u] || '';
      return only && only.length && Mdl ? only.map(function (k) { return self.htModelName(k); }).join(', ') : 'All ' + U + ' models';
    };
    var guideHtml = function (x) {
      var G = x.guide, dk = x.d, h = '', n = 0, open = false;
      var close = function () { if (open) { h += '</ol>'; open = false; } };
      var openOl = function () { if (!open) { h += '<ol class="pmref-gsteps"' + (n ? ' start="' + (n + 1) + '"' : '') + '>'; open = true; } };
      G.blocks.forEach(function (b) {
        if (b.k === 'h') { close(); n = 0; if (b.t) h += '<h5 class="pmref-gsub">' + esc(b.t) + '</h5>'; return; }
        if (b.k === 's') {
          openOl(); n++;
          h += '<li>' + inl(b.t, x) + ptag(dk, b.pg) + figsHtml(b.figs);
          if (b.subs) {
            var bl = b.subs.every(function (q) { return q[1]; });
            h += (bl ? '<ul>' : '<ol type="a">') + b.subs.map(function (q) { return '<li>' + inl(q[0], x) + '</li>'; }).join('') + (bl ? '</ul>' : '</ol>');
          }
          if (b.more || b.notes) h += '<ul>' + (b.more || []).map(function (t) { return '<li>' + inl(t, x) + '</li>'; }).join('') +
            (b.notes || []).map(function (q) { return '<li class="pmref-gnote1 pmref-gnote-' + q[0].toLowerCase() + '"><b>' + esc(q[0]) + ':</b> ' + linkify(q[1], x) + '</li>'; }).join('') + '</ul>';
          h += '</li>'; return;
        }
        close();
        if (b.k === 'n') { var red = /Caution|Warning|Danger/.test(b.l); h += '<div class="pmref-gnote ' + (red ? 'pmref-gnote-red' : 'pmref-gnote-blue') + '"><b>' + esc(b.l) + ':</b> ' + linkify(b.t, x) + ptag(dk, b.pg) + '</div>'; return; }
        if (b.k === 'p') { h += '<p class="pmref-gpara">' + (b.labels ? '<i class="pmref-small">Figure labels: ' + esc(b.labels) + '</i> ' : '') + (b.t ? inl(b.t, x) : '') + ptag(dk, b.pg) + '</p>'; return; }
        if (b.k === 'f') { h += figsHtml([[b.f, b.cap]]); }
      });
      close();
      var subs = G.blocks.filter(function (b) { return b.k === 'h' && b.t; });
      if (subs.length >= 3) { var si = 0; h = h.replace(/<h5 class="pmref-gsub">/g, function () { return '<h5 class="pmref-gsub" id="pmref-gs-' + x.id + '-' + (si++) + '">'; });
        h = '<div class="pmref-otp"><b>On this page:</b> ' + subs.map(function (b, i) { return '<a href="#" class="pmref-otpl" data-to="pmref-gs-' + x.id + '-' + i + '">' + esc(b.t) + '</a>'; }).join(' &middot; ') + '</div>' + h; }
      return '<h4 class="pmref-gh">Steps</h4><div class="pmref-gsrc">Section ' + esc(G.num) + ' of the ' + esc(docLabel(dk)) + ', complete.' + (G.shared ? ' This manual section also holds another guide in the app.' : '') + '</div>' + h;
    };
    // ---------------- hand-written calibration guides (howto.cals, from the wiki's cal_content.py)
    var CALX = { d: 'dt', p: 1, guide: 1, id: '' };
    var calText = function (t) { return linkify(t || '', CALX).replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>').replace(/\\\\/g, '<br>'); };
    var tagsOf = function (L) { return (L || []).map(function (q) { return ptag(q[0], q[1]); }).join(''); };
    var calSteps = function (L) { return '<ol class="pmref-gsteps">' + L.map(function (st) { return '<li>' + calText(st[0]) + tagsOf(st[2]) + figsHtml(st[1]) + '</li>'; }).join('') + '</ol>'; };
    var calBody = function (C, P, F, done) {
      var h = '<section><h3 data-fold="calneed">You\'ll need</h3><ul class="pmref-htlist">' + C.need.map(function (q) { return '<li>' + calText(q[0]) + tagsOf(q[1]) + '</li>'; }).join('') + '</ul>' +
        (C.before.length ? '<h4>Before you start</h4><ul class="pmref-htlist">' + C.before.map(function (q) { return '<li>' + calText(q[0]) + tagsOf(q[1]) + '</li>'; }).join('') + '</ul>' : '') + '</section>';
      if (C.rad) h += RADBOX;
      h += '<section><h3 data-fold="calsecs">Sections</h3><ol class="pmref-htrows pmref-httoc">' + C.sections.map(function (c, i) {
        return '<li class="pmref-htrow' + (done['cal-' + c.id] ? ' done' : '') + '" data-key="cal-' + c.id + '"><span class="pmref-htnum">' + (i + 1) + '</span><span class="pmref-httitle"><a href="#" class="pmref-caljump" data-sec="' + c.id + '">' + esc(c.title.replace(/^\d+\.\s*/, '')) + '</a>' + (c.only ? ' <span class="pmref-wtag pmref-w-model">' + esc(c.only) + ' only</span>' : '') + '</span></li>';
      }).join('') + '</ol><div class="pmref-small pmref-muted">Written from the manuals and bulletins, with their figures; each step links to its source page. Tick a section when it is done: it folds away. Ticks are saved on this computer.</div></section>';
      C.sections.forEach(function (c, i) {
        var k = 'cal-' + c.id, dn = !!done[k];
        h += '<section class="pmref-htstage' + (dn ? ' pmref-htdone' : '') + '" id="pmref-cal-' + c.id + '" data-n="' + (i + 1) + '"><h3 data-fold="st-' + k + '"' + (dn ? ' data-dflt="shut"' : '') + '><label class="pmref-htck" title="Mark this section done"><input type="checkbox" class="pmref-htdone1" data-inline="1" data-key="' + k + '"' + (dn ? ' checked' : '') + '></label>' +
          '<span class="pmref-htnum">' + (i + 1) + '</span>' + esc(c.title.replace(/^\d+\.\s*/, '')) + '</h3>' +
          (c.only ? '<div class="pmref-small"><i>Only for: ' + esc(c.only) + '</i></div>' : '') +
          (c.team ? '<div class="pmref-team pmref-teamnote"><div class="pmref-team-h">Team practice</div>Our team runs this check as part of the calibration; the steps come from the technical manual.</div>' : '') +
          calSteps(c.steps) +
          (c.ok ? '<div class="pmref-htok"><b>Pass:</b> ' + calText(c.ok[0]) + tagsOf(c.ok[1]) + figsHtml(c.ok[2]) + '</div>' : '') +
          (c.fail_intro ? '<h5 class="pmref-gsub">' + esc(c.fail_intro[0]) + tagsOf(c.fail_intro[2]) + '</h5>' + figsHtml(c.fail_intro[1]) + calSteps(c.fail_steps || []) : '') +
          (c.fail ? '<div class="pmref-htfail"><b>If it fails:</b><ul>' + c.fail.map(function (q) { return '<li>' + calText(q[0]) + tagsOf(q[1]) + '</li>'; }).join('') + '</ul></div>' : '') + '</section>';
      });
      if (C.final_fail) h += '<section><h3 data-fold="calff">If the calibration fails</h3><ul class="pmref-htlist">' + C.final_fail.map(function (q) { return '<li>' + calText(q[0]) + tagsOf(q[1]) + '</li>'; }).join('') + '</ul></section>';
      if (C.after) h += '<div class="pmref-htok">' + calText(C.after) + '</div>';
      if (C.notes_extra) h += '<div class="pmref-small pmref-muted"><i>' + esc(C.notes_extra) + '</i></div>';
      var docs = []; C.sections.forEach(function (c) { (c.steps || []).concat(c.fail_steps || []).forEach(function (st) { (st[2] || []).forEach(function (q) { if (docs.indexOf(q[0]) < 0) docs.push(q[0]); }); }); });
      h += '<section><h3 data-fold="calstages" data-dflt="shut">Stage pages in the app</h3><ol class="pmref-htlist">' + F.map(function (e, i) { return '<li>' + pglink(e.page, P.id + '|' + i, e.t || PG[e.page].title) + '</li>'; }).join('') + '</ol>' +
        '<div class="pmref-small pmref-muted">Each stage also has its own page with the complete manual section.</div></section>';
      h += '<div class="pmref-small pmref-muted" style="margin-top:8px">Sources: ' + docs.map(function (d) { return link(d, 1, docLabel(d)); }).join(' &middot; ') + '<div><i>Written from the manuals above, with their figures; each step links to its page.</i></div></div>';
      return h;
    };
    // ---------------- stage body (shared by the single page and the one-page procedure)
    // o.go(id) -> link for a fail target; o.tools: show the per-page "You'll need" box
    var stageBody = function (x, o) {
      var go = o.go || function (g) { return pglink(g); };
      return (AREAKIND[x.kind] && x.area ? '<div class="pmref-small pmref-muted">Area of the unit: <b>' + esc(x.area) + '</b></div>' : '') +
        (x.kind === 'replace' && x.partname ? '<div class="pmref-htpart"><b>Instructions for replacing ' + esc(x.partname) + '</b>' + ((x.parts || []).length ? ' (' + x.parts.map(function (q) { return '<a href="#" class="pmref-htpartlink" data-pn="' + q.pn + '" title="' + esc(q.name) + '">' + q.pn + '</a>'; }).join(', ') + ')' +
          (x.parts.some(function (q) { return q.refurbs && q.refurbs.length; }) ? '<div class="pmref-refurb"><b>Use refurbished where possible:</b> ' + x.parts.filter(function (q) { return q.refurbs && q.refurbs.length; }).map(function (q) { return q.refurbs.map(function (p) { return '<a href="#" class="pmref-htpartlink" data-pn="' + p + '">' + p + '</a>'; }).join(', ') + ' (for ' + esc(q.pn) + ')'; }).join('; ') + '</div>' : '') +
          '<div class="pmref-small pmref-muted">' + x.parts.map(function (q) { return esc(q.pn + ' ' + q.name); }).join(' &middot; ') + '. Matched from the spare parts manual by name: confirm on the Spare parts tab before ordering.</div>' : '<div class="pmref-small pmref-muted">No spare part matched by name; search the Spare parts tab.</div>') + '</div>' : '') +
        (o.tools ? '<div class="pmref-httop"><div class="pmref-gapplies"><b>Applies to:</b> ' + esc(appliesTo(x.only)) + '</div>' + ((x.tools.length || (x.xtools || []).length || (x.derived || []).length) ? '<b>You\'ll need</b>' + toolList(x.tools, [x]) : '') + '</div>' : '') +
        (o.rad && needsRad(x) ? RADBOX : '') +
        (o.rad && needsData(x) ? self.dataBox() : '') +
        (x.auto && !o.noAuto && !x.guide ? '<div class="pmref-small pmref-muted">Steps as written in the manual (taken from its text; the figures with the callout numbers are on the linked page).</div>' : '') +
        (x.guide ? guideHtml(x) + '<details class="pmref-gshort"><summary>Short version (reference app summary)</summary>' + stepList(x.steps, x) + '</details>' : stepList(x.steps, x)) +
        (x.tables || []).map(function (T) {
          var n = T.cols.length;
          return '<h4 style="margin:12px 0 4px">' + esc(T.t) + '</h4><table class="pmref-kv pmref-reftbl"><tr>' + T.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '<th>Page</th></tr>' +
            T.rows.map(function (r) { return '<tr>' + r.slice(0, n).map(function (c, j) { return '<td>' + (j === 0 ? '<b>' + esc(c) + '</b>' : esc(c)) + '</td>'; }).join('') + '<td>' + (r[n] ? link(T.d, r[n]) : '') + '</td></tr>'; }).join('') + '</table>' +
            (T.note ? '<div class="pmref-small pmref-muted">' + esc(T.note) + '</div>' : '');
        }).join('') +
        (x.guide && (x.ok || x.fail.length) ? '<h4 class="pmref-gh">Quick check</h4><div class="pmref-gsrc">Summary from the reference app.</div>' : '') +
        (x.ok ? '<div class="pmref-htok"><b>Pass:</b> ' + esc(x.ok) + ptag(x.d, x.p) + '</div>' : '') +
        (x.fail.length ? '<div class="pmref-htfail"><b>If it fails:</b><ul>' + x.fail.filter(function (f) { return self.htOk(f.only); }).map(function (f) { return '<li>' + esc(f.t) + onlyTag(f.only) + (f.go.length ? '<div class="pmref-htgos">' + f.go.map(go).join(' &middot; ') + '</div>' : '') + '</li>'; }).join('') + '</ul></div>' : '') +
        noteHtml(x.note, x) +
        ((x.refs || []).length ? '<div class="pmref-small" style="margin-top:6px">See also: ' + x.refs.map(function (r) { return r.id ? pglink(r.id) : link(x.d, r.p, r.t + ', p' + r.p); }).join(' &middot; ') + '</div>' : '') +
        '<div class="pmref-small pmref-muted" style="margin-top:8px">Source: ' + link(x.d, x.p, docLabel(x.d) + ', p' + x.p) +
        ((x.alt || []).length ? ' &middot; Also: ' + x.alt.map(function (a) { return link(a[0], a[1], a[2] + (/p\d/.test(a[2]) ? '' : ', p' + a[1])); }).join(' ') : '') +
        (x.guide ? '<div><i>Steps, notes and figures are the complete manual section, in the manual\'s order; each step links to its page.</i></div>' : '') + '</div>';
    };
    // service procedures that contain a page (first one wins): page id -> {p, n}
    var inProc = {};
    if (!umode) list.forEach(function (Pr) { self.htFlat(Pr).forEach(function (e) { if (!inProc[e.page]) inProc[e.page] = { p: Pr, n: e.n }; }); });
    var stageLink = function (id, label) { var w = inProc[id]; return w ? '<a href="#" class="pmref-htnav" data-proc="' + w.p.id + '" data-jump="' + id + '">' + esc(label || ptitle(PG[id])) + '</a>' : pglink(id, null, label); };
    // ---------------- a single page
    if (s.htpg && PG[s.htpg]) {
      var x = PG[s.htpg], ctx = s.htctx && this.htProc(s.htctx.p) ? s.htctx : null, P = ctx && this.htProc(ctx.p), F = P ? this.htFlat(P) : [], cur = ctx ? F[ctx.i] : null;
      if (cur && cur.page !== x.id) { ctx = null; P = null; cur = null; }
      var done = P ? (this.htdone[P.id] || {}) : {};
      var ck = cur ? cur.key : '';
      var h = crumbs((P ? [proclink(P.id)] : []).concat([esc(cur && cur.t ? cur.t : x.title)]));
      var nav = '';
      if (P) {
        var prev = F[ctx.i - 1], next = F[ctx.i + 1];
        nav = '<div class="pmref-htpager">' + (prev ? '<a href="#" class="pmref-htnav pmref-htbtn" data-pg="' + prev.page + '" data-ctx="' + P.id + '|' + (ctx.i - 1) + '">&larr; ' + prev.n + '. ' + esc(prev.t || PG[prev.page].title) + '</a>' : '<span></span>') +
          '<label class="pmref-htdonebox"><input type="checkbox" class="pmref-htdone1" data-key="' + ck + '"' + (done[ck] ? ' checked' : '') + '> Stage ' + cur.n + ' of ' + F.length + ' done</label>' +
          (next ? '<a href="#" class="pmref-htnav pmref-htbtn" data-pg="' + next.page + '" data-ctx="' + P.id + '|' + (ctx.i + 1) + '">' + next.n + '. ' + esc(next.t || PG[next.page].title) + ' &rarr;</a>' : proclink(P.id, 'Back to the stage list') ) + '</div>';
      }
      h += nav;
      var FILLER = /walks a technician through|shows a technician how/;
      h += (showBanner ? BANNER : '') + '<section class="pmref-htstage' + (x.team ? ' pmref-htteam' : '') + '"><h3 data-fold="pg-' + x.id + '">' + (cur ? '<span class="pmref-htnum">' + cur.n + '</span>' : '') + esc(cur && cur.t ? cur.t : x.title) + ' ' + wtag(x) + '</h3>' +
        (x.purpose && !cur && !FILLER.test(x.purpose) ? '<div class="pmref-purpose">' + esc(x.purpose) + '</div>' : '') +
        (cur && cur.group ? '<div class="pmref-small pmref-muted">Part of: ' + esc(cur.group) + '</div>' : '') +
        stageBody(x, { tools: true, rad: true, go: function (g) { var gi = -1; F.forEach(function (e, i) { if (e.page === g && gi < 0) gi = i; }); return gi >= 0 ? pglink(g, P.id + '|' + gi) : stageLink(g); } }) + '</section>';
      // used by
      var used = [];
      list.forEach(function (Pr) { self.htFlat(Pr).forEach(function (e, i) { if (e.page === x.id) used.push('<a href="#" class="pmref-htnav" data-proc="' + Pr.id + '" data-jump="' + x.id + '">' + esc(Pr.title + ' (stage ' + e.n + ')') + '</a>'); }); });
      Object.keys(PG).forEach(function (k) { PG[k].fail.forEach(function (f) { if (f.go.indexOf(x.id) >= 0 && used.indexOf(k) < 0) used.push(pglink(k)); }); });
      var seen = {}; used = used.filter(function (u) { if (seen[u]) return false; seen[u] = 1; return true; });
      if (used.length) h += '<section><h3 data-fold="usedby">Part of</h3><ul class="pmref-htlist">' + used.map(function (u) { return '<li>' + u + '</li>'; }).join('') + '</ul></section>';
      h += nav;
      return h;
    }
    // ---------------- a procedure (stage list)
    var P2 = s.htp && this.htProc(s.htp);
    var strip = function (t) { return t.replace(/\s*\((2D|3D|scanning ceph|ProCeph)[^)]*\)\s*$/, ''); };
    if (P2 && umode) {
      // end-user guide: every step on one page, each stage foldable
      var Fu = this.htFlat(P2), E = ((self.d.ref.eunits || {})[s.u] || []).filter(function (x) { return x.proc === P2.id; });
      var hu = crumbs([esc(P2.title)]) + '<section><h3 data-fold="proc-' + P2.id + '">' + esc(P2.title) + '</h3>' + (P2.purpose ? '<div class="pmref-purpose">' + esc(P2.purpose) + '</div>' : '') + passBox(P2) + '<div class="pmref-small">' + esc(P2.applies) + '</div>' +
        (E.length ? '<div class="pmref-small" style="margin-top:8px"><b>Image sizes and kV / mA:</b> ' + E.map(function (x) { return '<a href="#" class="pmref-goeref" data-title="' + esc(x.t) + '">' + esc(x.t.replace(/^(Programs|kV \/ mAs? \(3D\)|kV \/ mA): /, '')) + '</a>'; }).join(' &middot; ') + '</div>' : '') +
        '<div class="pmref-htprog"><span>' + Fu.length + ' steps</span> <button type="button" class="pmref-foldall pmref-htprint">Print</button></div>' +
        '<ol class="pmref-small pmref-eutoc">' + Fu.map(function (e) { return '<li><a href="#" class="pmref-eujump" data-pg="' + e.page + '">' + esc(strip(PG[e.page].title)) + '</a></li>'; }).join('') + '</ol></section>';
      Fu.forEach(function (e) {
        var x = PG[e.page];
        hu += '<section class="pmref-htstage" id="eu-' + x.id + '" data-page="' + x.id + '"><h3 data-fold="eu-' + x.id + '"><span class="pmref-htnum">' + e.n + '</span>' + esc(strip(x.title)) + '</h3>' +
          stepList(x.steps, x) + (x.ok ? '<div class="pmref-htok"><b>Result:</b> ' + esc(x.ok) + '</div>' : '') +
          noteHtml(x.note, x) +
          '<div class="pmref-small pmref-muted" style="margin-top:6px">Source: ' + link(x.d, x.p, docLabel(x.d) + ', p' + x.p) + '</div></section>';
      });
      return hu;
    }
    if (P2) {
      // service procedure: every stage on one page, each foldable and tickable; done stages start folded
      var F2 = this.htFlat(P2), d2 = this.htdone[P2.id] || {}, nD = F2.filter(function (e) { return d2[e.key]; }).length, tools = [];
      var CAL = (H.cals || {})[P2.id], nTot = CAL ? CAL.sections.length : F2.length;
      if (CAL) nD = CAL.sections.filter(function (c) { return d2['cal-' + c.id]; }).length;
      F2.forEach(function (e) { (PG[e.page].tools || []).forEach(function (k) { if (tools.indexOf(k) < 0) tools.push(k); }); });
      var firstN = {}; F2.forEach(function (e) { if (!firstN[e.page]) firstN[e.page] = e.n; });
      var jump = function (id, label) { return '<a href="#" class="pmref-eujump" data-pg="' + id + '">' + firstN[id] + '. ' + esc(label || PG[id].title) + '</a>'; };
      var goIn = function (g) { return firstN[g] ? jump(g, ptitle(PG[g])) : stageLink(g); };
      var E2 = ((self.d.ref.eunits || {})[s.u] || []).filter(function (x) { return x.proc === P2.id; });
      // a "(...)" suffix every stage title shares (e.g. "(2D to 3D retrofit)") says nothing on this page: drop it
      // the most common suffix, when at least half of the stages share it
      var sfxN = {}; F2.forEach(function (e) { var m = (e.t || PG[e.page].title).match(/\s*\([^()]+\)\s*$/); if (m) sfxN[m[0]] = (sfxN[m[0]] || 0) + 1; });
      var sfx = ''; Object.keys(sfxN).forEach(function (k) { if (sfxN[k] * 2 >= F2.length && (!sfx || sfxN[k] > sfxN[sfx])) sfx = k; });
      var st2 = function (t) { return sfx && F2.length > 1 && t.slice(-sfx.length) === sfx ? t.slice(0, -sfx.length) : t; };
      var anyAuto = F2.some(function (e) { return PG[e.page].auto; });
      // sub-articles (howto_structure.py): "Part of" the main procedure; the main procedure lists its sub-articles
      var PAR = P2.parent && self.htProc(P2.parent);
      var KIDS = (H.procs[s.u] || []).filter(function (p) { return p.parent === P2.id && self.htOk(p.models); });
      var h2 = crumbs(PAR ? [proclink(PAR.id), esc(P2.title)] : [esc(P2.title)]) + (showBanner ? BANNER : '');
      h2 += '<section><h3 data-fold="proc-' + P2.id + '">' + esc(P2.title) + '</h3>' +
        (PAR ? '<div class="pmref-small pmref-htpartof"><b>Part of:</b> ' + proclink(PAR.id) + '. This page covers one part of that task; the main article has the full sequence.</div>' : '') +
        (CAL ? '<div class="pmref-purpose">' + calText(CAL.intro) + '</div>' : P2.purpose ? '<div class="pmref-purpose">' + esc(P2.purpose) + '</div>' : '') + passBox(P2) + '<div class="pmref-small">' + (CAL ? '<b>Applies to:</b> ' + calText(CAL.applies) : esc(P2.applies)) + '</div>' +
        (KIDS.length ? '<div class="pmref-small pmref-htkids" style="margin-top:6px"><b>Sub-articles:</b> ' + KIDS.map(function (k) { return proclink(k.id); }).join(' &middot; ') + '</div>' : '') +
        '<div class="pmref-team" style="margin:10px 0 0"><div class="pmref-team-h">Order</div>' + esc(P2.why) + '</div>' +
        (P2.team ? '<div class="pmref-team pmref-teamnote" style="margin:8px 0 0"><div class="pmref-team-h">Team note</div>' + esc(P2.team) + '</div>' : '') +
        (E2.length ? '<div class="pmref-small" style="margin-top:8px"><b>Image sizes and kV / mA:</b> ' + E2.map(function (x) { return '<a href="#" class="pmref-goeref" data-title="' + esc(x.t) + '">' + esc(x.t.replace(/^(Programs|kV \/ mAs? \(3D\)|kV \/ mA): /, '')) + '</a>'; }).join(' &middot; ') + '</div>' : '') +
        '<div class="pmref-htprog"><span><b class="pmref-htcount">' + nD + '</b> of ' + nTot + (CAL ? ' sections' : ' stages') + ' done</span> <button type="button" class="pmref-foldall pmref-htreset">Clear ticks</button> <button type="button" class="pmref-foldall pmref-htprint">Print</button></div></section>';
      if (CAL) return h2 + calBody(CAL, P2, F2, d2);
      h2 += '<section><h3 data-fold="proctools">You\'ll need</h3>' + toolList(tools, F2.map(function (e) { return PG[e.page]; })) + '<div class="pmref-small pmref-muted">Tags: Manual = named in the step; Screw spec = worked out from the screw standard; Parts drawing = worked out from the parts manual, verify. Adjustment pages list any extra tools they need.</div></section>';
      if (F2.some(function (e) { return needsRad(PG[e.page]); })) h2 += RADBOX;
      if (F2.some(function (e) { return needsData(PG[e.page]); })) h2 += self.dataBox();
      // jump list and stage sections, in stage order (groups and links to other procedures kept)
      var toc = '', body = '', idx = 0;
      var tocRow = function (e) { var pg = PG[e.page]; return '<li class="pmref-htrow' + (d2[e.key] ? ' done' : '') + '" data-key="' + e.key + '"><span class="pmref-htnum">' + e.n + '</span><span class="pmref-httitle"><a href="#" class="pmref-eujump" data-n="' + e.n + '">' + esc(st2(e.t || pg.title)) + '</a> ' + wtag(pg) + onlyTag(e.only) + '</span></li>'; };
      var stageSec = function (e) {
        var x = PG[e.page], dn = !!d2[e.key];
        return '<section class="pmref-htstage' + (x.team ? ' pmref-htteam' : '') + (dn ? ' pmref-htdone' : '') + '" data-page="' + e.page + '" data-n="' + e.n + '">' +
          '<h3 data-fold="st-' + e.key + '"' + (dn ? ' data-dflt="shut"' : '') + '><label class="pmref-htck" title="Mark this stage done"><input type="checkbox" class="pmref-htdone1" data-inline="1" data-key="' + e.key + '"' + (dn ? ' checked' : '') + '></label>' +
          '<span class="pmref-htnum">' + e.n + '</span>' + esc(st2(e.t || x.title)) + ' ' + wtag(x) + onlyTag(e.only) + '</h3>' +
          stageBody(x, { go: goIn, noAuto: true }) + '</section>';
      };
      P2.stages.forEach(function (st) {
        if (typeof st === 'string' || st.page) { if (F2[idx] && F2[idx].page === (st.page || st)) { toc += tocRow(F2[idx]); body += stageSec(F2[idx]); idx++; } }
        else if (st.group) {
          toc += '<li class="pmref-htgroup"><div class="pmref-htgroup-h">' + esc(st.group) + '</div><ol class="pmref-htrows">';
          body += '<div class="pmref-htgroup-h pmref-htgroupbar">' + esc(st.group) + '</div>';
          st.pages.forEach(function () { toc += tocRow(F2[idx]); body += stageSec(F2[idx]); idx++; });
          toc += '</ol></li>';
        } else if (st.proc) {
          var T = self.htProc(st.proc);
          var jl = T ? esc(st.t) + ': <a href="#" class="pmref-htnav" data-proc="' + T.id + '" data-jump="' + st.at + '">' + esc(T.title) + ', from ' + esc(PG[st.at] ? PG[st.at].title : 'the start') + '</a>' : esc(st.t);
          toc += '<li class="pmref-htrow pmref-htjump"><span class="pmref-htnum">&rarr;</span><span class="pmref-httitle">' + jl + '</span></li>';
          body += '<div class="pmref-htjumpbox"><span class="pmref-htnum">&rarr;</span> ' + jl + '</div>';
        }
      });
      h2 += '<section><h3 data-fold="stages">Stages</h3><ol class="pmref-htrows pmref-httoc">' + toc + '</ol><div class="pmref-small pmref-muted">Every stage is below on this page. Tick a stage when it is done: it folds away. Ticks are saved on this computer.' + (anyAuto ? ' Steps are as written in the manual; the figures with the callout numbers are on each stage\'s source page.' : '') + '</div></section>';
      h2 += body;
      h2 += '<section><h3 data-fold="notes">Field notes</h3><div class="pmref-small pmref-muted">Team tips, kept separate from Planmeca\'s instructions. Send notes to the app owner and they will be added here.</div></section>';
      return h2;
    }
    // ---------------- index
    var abc = function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); };
    var vis = list.filter(function (p) { return !p.models || !model || p.models.indexOf(model) >= 0; });
    // sub-articles (p.parent, howto_structure.py): listed on their main procedure's card, not as cards of their own
    var visId = {}; vis.forEach(function (p) { visId[p.id] = p; });
    var kids = {}; vis.forEach(function (p) { if (p.parent && visId[p.parent]) (kids[p.parent] = kids[p.parent] || []).push(p); });
    vis = vis.filter(function (p) { return !(p.parent && visId[p.parent]); });
    var GRS = ((H.grps || {})[s.u]) || {};
    var cats = []; vis.forEach(function (p) { if (cats.indexOf(p.cat) < 0) cats.push(p.cat); });
    var CORDER = ['Romexis quick reference', 'For the office', 'Quality checks', 'Cleaning & care', 'Calibrations', 'Installation', 'Retrofits & upgrades', 'Maintenance', 'Updates & resets', 'Software & network', 'Troubleshooting', 'Service mode', 'Reconstruction PC'];
    cats.sort(function (a, b) { var i = CORDER.indexOf(a), j = CORDER.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || abc(a, b); });
    var ptext = function (p) { return (p.title + ' ' + (p.applies || '') + ' ' + (p.purpose || '') + ' ' + self.htFlat(p).map(function (e) { return (e.t || '') + ' ' + PG[e.page].title; }).join(' ')).toLowerCase(); };
    var card = function (p) {
      var F3 = self.htFlat(p), d3 = self.htdone[p.id] || {}, n3 = F3.filter(function (e) { return d3[e.key]; }).length, K = kids[p.id] || [];
      var ctext = esc(ptext(p) + K.map(function (k) { return ' ' + ptext(k); }).join(''));   // a search for a sub-article finds its main card
      if (umode) return '<div class="pmref-card pmref-htcard" data-text="' + ctext + '"><div class="pmref-card-h">' + proclink(p.id, p.short) + '</div><div class="pmref-small pmref-muted">' + F3.length + (F3.length === 1 ? ' step' : ' steps') + '</div></div>';
      return '<div class="pmref-card pmref-htcard" data-text="' + ctext + '"><div class="pmref-card-h">' + proclink(p.id) + '</div><div class="pmref-small">' + esc(p.applies) + '</div><div class="pmref-small pmref-muted">' + F3.length + (F3.length === 1 ? ' stage' : ' stages') + (n3 ? ' &middot; ' + n3 + ' done' : '') + '</div>' +
        (K.length ? '<div class="pmref-small pmref-htkids"><span class="pmref-muted">Sub-articles:</span> ' + K.map(function (k) { return proclink(k.id); }).join(' &middot; ') + '</div>' : '') + '</div>';
    };
    var secs = cats.map(function (c) {
      // tasks in a category: split into groups (e.g. 2D / 3D / scanning ceph / ProCeph) when there is more than one; groups and tasks alphabetical,
      // or in the set order of howto_structure.GROUPS for that category
      var inCat = vis.filter(function (p) { return p.cat === c; }).sort(function (a, b) { return abc(a.short || a.title, b.short || b.title); });
      var GL = GRS[c], body;
      if (GL) {
        var gOf = {}, pos = {}, n = 0; GL.forEach(function (g) { g[1].forEach(function (id) { gOf[id] = g[0]; pos[id] = n++; }); });
        var order = GL.map(function (g) { return g[0]; }).concat(['Other']);
        body = order.map(function (g) {
          var L = inCat.filter(function (p) { return (gOf[p.id] || 'Other') === g; }).sort(function (a, b) { return (pos[a.id] === undefined ? 1e9 : pos[a.id]) - (pos[b.id] === undefined ? 1e9 : pos[b.id]); });
          return L.length ? '<div class="pmref-htgrp"><h4 class="pmref-hwgroup">' + esc(g) + '</h4><div class="pmref-sgrid">' + L.map(card).join('') + '</div></div>' : '';
        }).join('');
      } else {
        var grps = []; inCat.forEach(function (p) { if (grps.indexOf(p.grp || '') < 0) grps.push(p.grp || ''); }); grps.sort(abc);
        body = grps.length > 1 ? grps.map(function (g) { return '<div class="pmref-htgrp"><h4 class="pmref-hwgroup">' + esc(g || 'Other') + '</h4><div class="pmref-sgrid">' + inCat.filter(function (p) { return (p.grp || '') === g; }).map(card).join('') + '</div></div>'; }).join('')
          : '<div class="pmref-sgrid">' + inCat.map(card).join('') + '</div>';
      }
      return '<section class="pmref-htcat" data-chip="' + esc(c) + '"><h3 data-fold="cat-' + c + '">' + esc(c) + '</h3>' + body + (c === 'Calibrations' ? '<div class="pmref-small pmref-muted">Calibrations follow the Device Tool run. When a check fails, its page links to the adjustment for that area, including pages in the other manuals.</div>' : '') + '</section>';
    });
    var item = function (id) { var x = PG[id]; if (umode) return '<li class="pmref-htitem" data-text="' + esc((x.title + ' ' + (x.ctx || '')).toLowerCase()) + '">' + (function () { var P = list.filter(function (p) { return p.stages.indexOf(id) >= 0; })[0]; return P ? '<a href="#" class="pmref-htnav" data-proc="' + P.id + '" data-jump="' + id + '">' + esc(strip(x.title)) + (x.ctx ? ' (' + esc(x.ctx) + ')' : '') + '</a>' : pglink(id); })() + '</li>';
      var w = inProc[id];  // a stage of a procedure: listed only while searching, opens the procedure at that stage
      return '<li class="pmref-htitem' + (w ? ' pmref-htinproc' : '') + '"' + (w ? ' style="display:none"' : '') + ' data-text="' + esc((x.area + ' ' + x.title + ' ' + (x.partname || '') + ' ' + (x.parts || []).map(function (q) { return q.pn + ' ' + q.name; }).join(' ')).toLowerCase()) + '">' + (w ? stageLink(id, x.title) + ' <span class="pmref-small pmref-muted">(stage ' + w.n + ' of ' + esc(w.p.title) + ')</span>' : pglink(id, null, x.title)) + ' ' + wtag(x) +
      (x.kind === 'replace' && (x.parts || []).length ? ' <span class="pmref-small">' + x.parts.map(function (q) { return '<code>' + q.pn + '</code>'; }).join(' ') + '</span>' : '') + '<div class="pmref-small pmref-muted">' + esc(x.summary || '') + '</div></li>'; };
    var chips = cats.map(function (c) { return [c, c, vis.filter(function (p) { return p.cat === c; }).length]; });
    var kinds = umode ? ['user'] : ['adj', 'cover', 'replace', 'install', 'maint', 'setting'];
    var pagesecs = kinds.map(function (k) {
      var ids = Object.keys(PG).filter(function (id) { return PG[id].kind === k && PG[id].unit === s.u && self.htOk(PG[id].only); });
      if (!ids.length) return '';
      var body;
      if (AREAKIND[k]) {
        var areas = []; ids.forEach(function (id) { var a = PG[id].area || 'Other'; if (areas.indexOf(a) < 0) areas.push(a); }); areas.sort(abc);
        body = areas.map(function (a) {
          var sub = ids.filter(function (id) { return (PG[id].area || 'Other') === a; }).sort(function (x, y) { return abc(PG[x].title, PG[y].title); });
          return '<div class="pmref-htarea"><h4>' + esc(a) + ' <span class="pmref-count">' + sub.filter(function (id) { return !inProc[id]; }).length + '</span></h4><ul class="pmref-htlist pmref-htcols">' + sub.map(item).join('') + '</ul></div>';
        }).join('');
      } else body = '<ul class="pmref-htlist pmref-htcols">' + ids.sort(function (x, y) { return abc(PG[x].title, PG[y].title); }).map(item).join('') + '</ul>';
      if (umode) return '<section class="pmref-htkind pmref-eusearch" style="display:none"><h3 data-fold="eusearch">Matching steps</h3><ul class="pmref-htlist pmref-htcols">' + ids.sort(function (x, y) { return abc(PG[x].title, PG[y].title); }).map(item).join('') + '</ul></section>';
      var nStand = ids.filter(function (id) { return !inProc[id]; }).length;
      chips.push(['k:' + k, KIND[k], nStand]);
      return '<section class="pmref-htkind" data-chip="k:' + k + '"' + (nStand ? '' : ' style="display:none"') + '><h3 data-fold="kind-' + k + '">' + KIND[k] + (AREAKIND[k] ? ' <span class="pmref-muted pmref-small">by area of the unit</span>' : '') + ' <span class="pmref-count">' + nStand + '</span></h3>' + body + '</section>';
    }).join('');
    var hasSym = !umode && ((this.d.symptoms || {})[s.u] || []).length;
    return (hasSym ? '<div class="pmref-symcall"><b>Something not working?</b> Start from what you see: <a href="#" class="pmref-gosym">By symptom &rarr;</a></div>' : '') +
      '<section><div class="pmref-small pmref-muted">' + (umode ? 'Pick a task: all of its steps open on one page, as written in the user\'s manual. Or search for a single step.' : 'Pick a procedure: all of its stages open on one page, in order, with tick boxes. Adjustments, covers and replacements are listed below by area of the unit; search also finds the stages inside procedures.') + '</div>' +
      '<div class="pmref-parts-bar"><label class="pmref-field" style="flex:1"><span>Filter this list</span><input type="search" class="pmref-htq" aria-label="Filter the list on this page" placeholder="' + (umode ? 'a step, e.g. chin rest, patient size, bite block' : 'an adjustment, cover or part: name, area or part number') + '" value="' + esc(s.htq || '') + '"></label></div>' +
      '<div class="pmref-small pmref-muted">Filters this page only. To search everything (codes, parts, manuals, other tabs), use the search box at the top (press /).</div><div class="pmref-small pmref-htqcount" aria-live="polite"></div>' + (s.u === 'promax' ? '' : modelSel('Your unit:')) + '</section>' +
      (function () {   // browse one category at a time; search still looks through all of them
        chips = chips.filter(function (c) { return c[2]; });
        if (!chips.some(function (c) { return c[0] === s.htchip; })) s.htchip = chips.length ? chips[0][0] : '';
        return chips.length > 1 ? '<div class="pmref-htchips" role="tablist" aria-label="Browse">' + chips.map(function (c) { return '<button type="button" class="pmref-htchip' + (c[0] === s.htchip ? ' on' : '') + '" data-chip="' + esc(c[0]) + '">' + esc(c[1]) + ' <span class="pmref-count">' + c[2] + '</span></button>'; }).join('') + '</div>' : '';
      })() + secs.join('') + pagesecs;
  };
  App.prototype.bindHowTo = function () {
    var self = this, r = this.root, s = this.s;
    // history entries remember the scroll position, so Back returns to the same stage
    var go = function (st) { s.hts = (s.hts || []).concat([{ p: s.htp, pg: s.htpg, c: s.htctx, y: window.pageYOffset || document.documentElement.scrollTop || 0 }]).slice(-30); Object.assign(s, st); self.render(); self.root.scrollIntoView({ behavior: 'auto' }); };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-htnav'), function (a) {
      a.onclick = function (e) {
        e.preventDefault();
        if (a.getAttribute('data-home')) return go({ htp: '', htpg: '', htctx: null });
        if (a.getAttribute('data-proc')) {
          var jp = a.getAttribute('data-jump'), pid = a.getAttribute('data-proc'), PP = self.htProc(pid);
          // a hand-written calibration guide has sections, not stage pages: a jump to a stage opens that stage's own page
          if (jp && PP && (self.d.howto.cals || {})[pid]) { var ji = -1; self.htFlat(PP).forEach(function (e, i) { if (e.page === jp && ji < 0) ji = i; }); if (ji >= 0) return go({ htp: pid, htpg: jp, htctx: { p: pid, i: ji } }); }
          s.eujump = jp || null; return go({ htp: pid, htpg: '', htctx: null });
        }
        var c = a.getAttribute('data-ctx'), pg = a.getAttribute('data-pg');
        if (c) { var q = c.split('|'); return go({ htp: q[0], htpg: pg, htctx: { p: q[0], i: +q[1] } }); }
        go({ htpg: pg, htctx: null });
      };
    });
    var bk = r.querySelector('.pmref-htback'); if (bk) bk.onclick = function () { var t = (s.hts || []).pop(); if (!t) return; s.htp = t.p; s.htpg = t.pg; s.htctx = t.c; self.render(); if (t.y != null) setTimeout(function () { window.scrollTo(0, t.y); }, 0); };
    var save = function () { try { localStorage.setItem('pmref-htdone', JSON.stringify(self.htdone)); } catch (e) { /* no storage */ } };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-htdone1'), function (cb) {
      cb.onchange = function () {
        var p = s.htctx && s.htpg ? s.htctx.p : s.htp; var m = self.htdone[p] = self.htdone[p] || {}; var k = cb.getAttribute('data-key'); if (cb.checked) m[k] = 1; else delete m[k]; save();
        if (!cb.getAttribute('data-inline')) return self.render();
        var sec = cb.closest('section'); sec.classList.toggle('pmref-htdone', cb.checked); sec.classList.toggle('pmref-shut', cb.checked);
        self.shut[s.u + '|' + s.tab + '|' + s.htp + '|st-' + k] = cb.checked ? 1 : 0; self.saveShut();
        var li = r.querySelector('.pmref-httoc li[data-key="' + k + '"]'); if (li) li.classList.toggle('done', cb.checked);
        var c = r.querySelector('.pmref-htcount'); if (c) c.textContent = Object.keys(m).length;
        if (cb.checked) { var nx = sec.nextElementSibling; while (nx && !(nx.matches('section.pmref-htstage') && !nx.classList.contains('pmref-htdone'))) nx = nx.nextElementSibling; if (nx && nx.getBoundingClientRect().top < 0) nx.scrollIntoView({ behavior: 'smooth' }); }
      };
    });
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-goeref'), function (a) {
      a.onclick = function (e) { e.preventDefault(); s.tab = 'eref'; s.erefFocus = a.getAttribute('data-title'); self.render(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-caljump'), function (a) {
      a.onclick = function (e) { e.preventDefault(); var el = r.querySelector('#pmref-cal-' + a.getAttribute('data-sec')); if (el) { el.classList.remove('pmref-shut'); el.scrollIntoView({ behavior: 'smooth' }); } };
    });
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-eujump'), function (a) {
      a.onclick = function (e) { e.preventDefault(); var n = a.getAttribute('data-n'), el = r.querySelector(n ? 'section[data-n="' + n + '"]' : 'section[data-page="' + a.getAttribute('data-pg') + '"]'); if (el) { el.classList.remove('pmref-shut'); el.scrollIntoView({ behavior: 'smooth' }); } };
    });
    if (s.eujump) { var ej = r.querySelector('section[data-page="' + s.eujump + '"]'); s.eujump = null; if (ej) { ej.classList.remove('pmref-shut'); setTimeout(function () { ej.scrollIntoView(); }, 0); } }
        var rs = r.querySelector('.pmref-htreset'); if (rs) rs.onclick = function () { delete self.htdone[s.htp]; var pre = s.u + '|' + s.tab + '|' + s.htp + '|st-'; Object.keys(self.shut).forEach(function (k) { if (k.indexOf(pre) === 0) delete self.shut[k]; }); self.saveShut(); save(); self.render(); };
    var pr = r.querySelector('.pmref-htprint'); if (pr) pr.onclick = function () { Array.prototype.forEach.call(r.querySelectorAll('section.pmref-shut'), function (x) { x.classList.remove('pmref-shut'); }); Array.prototype.forEach.call(r.querySelectorAll('details'), function (d) { d.open = true; }); window.print(); self.render(); };
    var ms = r.querySelector('.pmref-htmodel-sel');
    if (ms) ms.onchange = function () { s.htmodel = s.htmodel || {}; s.htmodel[s.u] = ms.value; try { localStorage.setItem('pmref-htmodel', JSON.stringify(s.htmodel)); } catch (e) { /* no storage */ } self.render(); };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-htpartlink'), function (a) {
      a.onclick = function (e) { e.preventDefault(); s.tab = 'parts'; s.partq = a.getAttribute('data-pn'); s.partcat = ''; s.partarea = ''; s.partmodel = ''; s.partnip = true; self.render(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-otpl'), function (a) { a.onclick = function (e) { e.preventDefault(); var el = document.getElementById(a.getAttribute('data-to')); if (el) { var sec = el.closest('section'); if (sec) sec.classList.remove('pmref-shut'); el.scrollIntoView({ behavior: 'smooth' }); } }; });
    var q = r.querySelector('.pmref-htq');
    if (q) {
      var apply = function () {
        var t = (q.value || '').toLowerCase().trim(); s.htq = q.value;
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htitem'), function (li) { var d = li.getAttribute('data-text'), hit = t.split(/\s+/).filter(Boolean).every(function (w) { return s.tab === 'enduser' ? (' ' + d).indexOf(' ' + w) >= 0 : d.indexOf(w) >= 0; }); li.style.display = (li.classList.contains('pmref-htinproc') ? t && hit : !t || hit) ? '' : 'none'; });
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htarea'), function (d) {
          var vis = d.querySelectorAll('.pmref-htitem:not([style*="none"])').length; d.style.display = vis ? '' : 'none';
          var c = d.querySelector('h4 .pmref-count'); if (c) { if (!c.hasAttribute('data-n')) c.setAttribute('data-n', c.textContent); c.textContent = t ? vis : c.getAttribute('data-n'); }
        });
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-eusearch'), function (sec) { sec.style.display = t ? '' : 'none'; sec.classList.remove('pmref-shut'); });
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htkind:not(.pmref-eusearch)'), function (sec) {
          var vis = sec.querySelectorAll('.pmref-htitem:not([style*="none"])').length; sec.style.display = vis ? '' : 'none';
          var c = sec.querySelector('h3 .pmref-count'); if (c) { if (!c.hasAttribute('data-n')) c.setAttribute('data-n', c.textContent); c.textContent = t ? vis : c.getAttribute('data-n'); }
          if (t && vis) { sec.classList.remove('pmref-shut'); }
        });
        // procedure / task cards: same words, all must appear (title, purpose, stage names)
        var words = t.split(/\s+/).filter(Boolean), nCards = 0, nPages = 0;
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htcard'), function (c) { var d = c.getAttribute('data-text') || '', ok = words.every(function (w) { return d.indexOf(w) >= 0; }); c.style.display = ok ? '' : 'none'; if (ok) nCards++; });
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htgrp'), function (g) { g.style.display = g.querySelector('.pmref-htcard:not([style*="none"])') ? '' : 'none'; });
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htcat'), function (sec) { var any = sec.querySelector('.pmref-htcard:not([style*="none"])'); sec.style.display = any ? '' : 'none'; if (t && any) sec.classList.remove('pmref-shut'); });
        if (!t) Array.prototype.forEach.call(r.querySelectorAll('section[data-chip]'), function (sec) { if (s.htchip && sec.getAttribute('data-chip') !== s.htchip) sec.style.display = 'none'; else if (sec.getAttribute('data-chip') === s.htchip) { sec.style.display = ''; sec.classList.remove('pmref-shut'); } });
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htchips'), function (bar) { bar.style.opacity = t ? '.45' : ''; });
        Array.prototype.forEach.call(r.querySelectorAll('.pmref-htitem'), function (li) { if (li.style.display !== 'none') nPages++; });
        var qc = r.querySelector('.pmref-htqcount');
        if (qc) qc.innerHTML = !t ? '' : (nCards + nPages ? '<b>' + nCards + '</b> ' + (s.tab === 'enduser' ? 'task' : 'procedure') + (nCards === 1 ? '' : 's') + ' and <b>' + nPages + '</b> ' + (s.tab === 'enduser' ? 'step' : 'page') + (nPages === 1 ? '' : 's') + ' match' : 'No matches. Try fewer words or a part number.');
      };
      q.oninput = apply; apply();
      Array.prototype.forEach.call(r.querySelectorAll('.pmref-htchip'), function (b) { b.onclick = function () { s.htchip = b.getAttribute('data-chip'); q.value = ''; s.htq = ''; self.render(); }; });
    }
  };

  // --------------------------------------------------------------- Reference (install / technical manuals)
  // Planmeca's disclaimer on data, backups and computer malfunctions (Romexis manuals and every Romexis release bulletin),
  // shown on every Romexis database / SQL topic: How To and end-user pages, procedures and reference cards.
  App.prototype.isDataTopic = function (unit, title, body) {
    if (unit !== 'rx') return false;
    var re = /\b(SQL|MSSQL|database|Firebird|backups?|Database Tool|DBTool)\b/gi;
    return re.test(title || '') || ((body || '').match(re) || []).length >= 2;
  };
  App.prototype.dataBox = function () {
    var self = this, O = this.rx && this.rx.order, rv = O ? O[O.length - 1] : null;
    var tag = function (dk, p, t) { return ' <span class="pmref-ptag">' + self.refLink(dk, p, t) + '</span>'; };
    return '<div class="pmref-gdata"><div class="pmref-gdata-h">Data, backups and the computer system</div><ul>' +
      '<li>Planmeca\'s manuals state: "Manufacturer claims no responsibility for the end users\' data security or for any malfunction in the computer system that may lead to loss of data."' + tag('rx_tm', 15, 'TM p.15') + tag('um_rx', 21, 'UM p.21') + '</li>' +
      '<li>Backups are the office\'s: "Manufacturer claims no responsibility for end user backup."' + tag('rx_tm', 14, 'TM p.14') + '</li>' +
      '<li>Every Romexis release bulletin repeats it: "Planmeca is not responsible for the end user\'s data or backup systems."' + (rv && self.rk[rv] ? ' Latest: <a href="#" class="pmref-vlink" data-rx="' + esc(rv) + '">' + esc(self.rk[rv].bulletin + ', Romexis ' + rv) + '</a>.' : '') + '</li>' +
      '<li><span class="pmref-tag" title="Not documented by Planmeca">our interpretation</span> Before you change, move, merge or upgrade a database, make sure the office has a current backup and has agreed to the work.</li></ul></div>';
  };
  App.prototype.refLink = function (dk, page, label, q) {
    var D = this.d.ref.docs[dk]; if (!D) return '';
    return this.docLink(label || ('p' + page), D.file, D.media, page || null, q || null);
  };
  App.prototype.viewRef = function () {
    var self = this, s = this.s, R = this.d.ref, key = s.prod === 'pm' ? s.u : s.prod, eref = s.tab === 'eref';
    if (s.codeKey !== key) { s.codeq = ''; s.codecat = ''; s.codeKey = key; }
    var rmod = key === 'promax' ? this.htModel() : '';
    var secs = ((eref ? R.eunits : R.units)[key] || []).filter(function (x) { return !rmod || !x.models || x.models.indexOf(rmod) >= 0; }), C = eref ? null : R.codes[key];
    var SR = (this.d.serialdb || {}).reco;
    if (SR && SR.length && (key === 'reco' || key === 'promax' || key === 'viso') && !eref) secs = secs.concat([{ t: 'Reco PC models we shipped, by date (our records)', kind: 'table',
      cols: ['Model', 'Configuration', 'Type', 'Main shipping window', 'First to last', 'Units'],
      rows: SR.map(function (r) { return [r[0], r[1] || 'not stated', r[2], ymd(r[6]) + ' to ' + ymd(r[7]), ymd(r[4]) + ' to ' + ymd(r[5]), String(r[3])]; }),
      note: 'From our legacy and modern ERP records: when each Reco PC / 3D imaging PC model and configuration was shipped. Main window = the middle 90% of shipments; first and last include later replacements and stock. HP Reco PCs are retired (US policy) and not listed.' }]);
    var tcm2 = this.tcModel(this.tcParse());
    if (tcm2) secs = secs.map(function (x) {
      if (!/Reco PC & Imaging PC part numbers/.test(x.t || '')) return x;
      var cfg = {}, vi = /^Viso/.test(tcm2); ((self.d.reco || {}).models || []).forEach(function (m) { (m.configs || []).forEach(function (c) { if (c.order) cfg[c.order] = c.ships; }); });
      var rows = (x.rows || []).filter(function (r) { return cfg[r[0]] != null ? SHIPS(cfg[r[0]], tcm2) : (vi ? /Viso/ : /ProMax/).test(r[3] || ''); });
      return Object.assign({}, x, { rows: rows, note: 'Showing the Reco PCs listed for ' + tcm2 + ' (from the unit bar at the top; change its Model to see others). ' + (x.note || '') });
    });
    var HP = {}; ((this.d.howto.procs || {})[key] || []).forEach(function (p) { HP[p.id] = p; });
    var pg = function (dk, p) { return p ? ' <span class="pmref-src">' + self.refLink(dk, p) + '</span>' : ''; };
    // Reference tab: cards grouped (Environment / Networking / Radiation & Dose / Service Reference), alphabetical groups and cards
    if (s.refgrp == null) { try { s.refgrp = localStorage.getItem('pmref-refgrp') || ''; } catch (e) { s.refgrp = ''; } }
    var GRPS = ['Environment', 'Networking', 'Radiation & Dose', 'Service Reference'];
    var grpOf = function (t) {
      if (/dose|^x-ray( |$|&)|x-ray tubes|x-ray &/i.test(t)) return 'Radiation & Dose';
      if (/network|firewall|ip address|default ports|ethernet/i.test(t)) return 'Networking';
      if (/electrical|installation & environment|dimensions|support frame|shipping|extension arm|system recommendations/i.test(t)) return 'Environment';
      return 'Service Reference';
    };
    var items = secs.map(function (x, i) { return { i: i, t: x.t, g: eref ? '' : grpOf(x.t) }; });
    if (C) items.push({ i: 'codes', t: C.title || 'Error & help codes', g: 'Service Reference' });
    var have = GRPS.filter(function (g) { return items.some(function (it) { return it.g === g; }); });
    // one article at a time: links, search hits and favourites name the article (erefFocus); the address keeps it (refa)
    if (s.refKey !== key + s.tab) { if (s.refKey) s.refa = ''; s.refKey = key + s.tab; }
    if (s.erefFocus) { var ft = items.filter(function (it) { return it.t === s.erefFocus; })[0]; if (ft) { s.refa = ft.t; if (!eref) s.refgrp = ft.g; } s.erefFocus = null; }
    if (s.atlFocus) { var at = secs.filter(function (x) { return x.kind === 'atlas'; })[0]; if (at) { s.refa = at.t; s.atb = s.atlFocus; } s.atlFocus = null; }
    var cur = s.refa ? items.filter(function (it) { return it.t === s.refa; })[0] : null;
    if (s.refa && !cur) s.refa = '';
    var sel = eref ? '' : (have.indexOf(s.refgrp) >= 0 ? s.refgrp : have[0]);
    var shown = eref ? items : items.filter(function (it) { return it.g === sel; }).sort(function (x, y) { return x.t.localeCompare(y.t); });
    var intro = eref ? 'Technique for the office: image sizes (field of view) per program and the factory preset exposure values per shot type, from the user\'s manuals. Page links open the manual at the source page.' : 'Reference facts from the current installation and technical manuals. Page links open the manual at the source page. Calibrations, adjustments and part replacements are on the How To tab.';
    var openA = function (it, cls) { return '<a href="#" class="pmref-refopen' + (cls ? ' ' + cls : '') + '" data-t="' + esc(it.t) + '">' + esc(it.t) + '</a>'; };
    var byT = function (x, y) { return x.t.localeCompare(y.t); };
    var h = '';
    var cards = secs.map(function (x, i) {
      var b = '';
      if (x.kind === 'atlas') b = self.atlasHtml(x);
      else if (x.kind === 'kv') b = '<table class="pmref-kv">' + x.rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + pg(x.d, r[2]) + '</td></tr>'; }).join('') + '</table>';
      else if (x.kind === 'list') b = '<ul>' + x.rows.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>';
      else if (x.kind === 'text') b = '<table class="pmref-kv pmref-policy">' + x.paras.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>';
      else {
        var n = x.cols.length, ext = x.rows.some(function (r) { return r.length > n; });
        b = '<table class="pmref-kv pmref-reftbl"><tr>' + x.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + (ext ? '<th>Page</th>' : '') + '</tr>' +
          x.rows.map(function (r) { return '<tr>' + r.slice(0, n).map(function (c, j) { return '<td>' + (j === 0 ? '<b>' + esc(c) + '</b>' : esc(c)) + '</td>'; }).join('') + (ext ? '<td>' + (r[n] ? self.refLink(x.d, r[n]) : '') + '</td>' : '') + '</tr>'; }).join('') + '</table>';
      }
      var pl = x.proc && HP[x.proc] ? '<div class="pmref-small" style="margin:2px 0 6px">Steps: <a href="#" class="pmref-goproc" data-proc="' + x.proc + '">' + esc(HP[x.proc].title) + ' &rarr;</a></div>' : '';
      return '<section id="pmref-ref-' + i + '" data-title="' + esc(x.t) + '"><h3>' + esc(x.t) + '</h3>' + pl + b + (x.note ? '<div class="pmref-small pmref-muted">' + esc(x.note) + '</div>' : '') +
        (self.isDataTopic(key, x.t, JSON.stringify(x.rows || x.paras || [])) ? self.dataBox() : '') +
        (x.kind === 'atlas' ? '' : x.d ? '<div class="pmref-small pmref-muted">Source: ' + self.refLink(x.d, x.p, R.docs[x.d].label + ', p' + x.p) + '</div>' : x.src ? '<div class="pmref-small pmref-muted">Source: ' + esc(x.src) + '</div>' : '<div class="pmref-small pmref-undoc">Undocumented</div>') + '</section>';
    });
    var codesH = '';
    if (C) {
      var hasFix = C.rows.some(function (r) { return r.fix; });
      var cats = []; C.rows.forEach(function (r) { if (cats.indexOf(r.cat) < 0) cats.push(r.cat); });
      codesH += '<section id="pmref-ref-codes" data-title="' + esc(C.title || 'Error & help codes') + '"><h3>' + esc(C.title || 'Error & help codes') + ' <span class="pmref-count pmref-codecount">' + C.rows.length + '</span></h3>' +
        '<div class="pmref-controls" style="margin:6px 0 8px"><label class="pmref-field"><span>Search</span><input type="search" class="pmref-code-q" placeholder="code or words, e.g. E628, collimator" value="' + esc(s.codeq || '') + '"></label>' +
        (cats.length > 1 ? '<label class="pmref-field"><span>Group</span><select class="pmref-code-cat"><option value="">All</option>' + cats.map(function (c) { return '<option' + (c === s.codecat ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +
        '<table class="pmref-kv pmref-codes"><tr><th>Code</th><th>Meaning</th>' + (hasFix ? '<th>What to check</th>' : '') + '<th>' + (C.d ? 'Page' : 'Source') + '</th></tr>' + C.rows.map(function (r) {
          var t = (r.code + ' ' + r.sub + ' ' + r.text + ' ' + r.fix).toLowerCase();
          if (r.since) t += ' new ' + r.since.label.toLowerCase();
          var since = r.since ? '<div class="pmref-small"><span class="pmref-tag new" title="Units show this code only after updating to this package or later">New in ' + esc(r.since.label) + '</span> ' + self.docLink(r.since.bulletin, r.since.pdf, r.since.media) + '</div>' : '';
          return '<tr class="pmref-code" data-cat="' + esc(r.cat) + '" data-text="' + esc(t) + '"><td><b>' + esc(r.code) + '</b></td><td>' + (r.sub ? '<span class="pmref-muted">' + esc(r.sub) + '</span><br>' : '') + esc(r.text) + since + '</td>' + (hasFix ? '<td>' + esc(r.fix) + '</td>' : '') + '<td>' +
            (r.page ? self.refLink(r.dk || C.d, r.page, 'p' + r.page + (r.dk && r.dk !== 'tg' ? ' (tech manual)' : '')) : '<span class="pmref-muted pmref-small">' + esc(r.src || '') + '</span>') + '</td></tr>'; }).join('') + '</table>' +
        (C.undoc ? '<div class="pmref-small pmref-undoc">Undocumented' : '<div class="pmref-small pmref-muted">' + esc(C.note)) + (C.d ? ' Source: ' + self.refLink(C.d, C.rows[0].page, R.docs[C.d].label) : '') + '</div></section>';
    }
    if (!cur) {
      // index: topic cards (Reference) or one list (End user reference), articles alphabetical
      var groups = eref ? [['', items.slice().sort(byT)]] : have.map(function (g) { return [g, items.filter(function (it) { return it.g === g; }).sort(byT)]; });
      return '<section class="pmref-refindex"><div class="pmref-small pmref-muted">' + intro + '</div><div class="pmref-refcards">' + groups.map(function (g) {
        return '<div class="pmref-refcard">' + (g[0] ? '<h4>' + esc(g[0]) + ' <span class="pmref-count">' + g[1].length + '</span></h4>' : '') + '<ul>' + g[1].map(function (it) { return '<li>' + openA(it) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div></section>';
    }
    var sib = (eref ? items : items.filter(function (it) { return it.g === cur.g; })).slice().sort(byT);
    h = '<div class="pmref-refbar"><a href="#" class="pmref-refhome">&larr; All ' + (eref ? 'end user reference' : 'reference') + '</a>' + (cur.g ? ' <span class="pmref-muted">&rsaquo; ' + esc(cur.g) + '</span>' : '') +
      (sib.length > 1 ? '<label class="pmref-refjump"><span class="pmref-small pmref-muted">Go to</span> <select class="pmref-refsel">' + sib.map(function (it) { return '<option' + (it.t === cur.t ? ' selected' : '') + '>' + esc(it.t) + '</option>'; }).join('') + '</select></label>' : '') + '</div>';
    h += cur.i === 'codes' ? codesH : cards[cur.i];
    if (sib.length > 1) h += '<div class="pmref-refmore"><b>More in ' + esc(cur.g || 'end user reference') + ':</b> ' + sib.filter(function (it) { return it !== cur; }).map(function (it) { return openA(it); }).join(' &middot; ') + '</div>';
    return h;
  };
  // Board Atlas: per board, connector -> cable -> destination board / connector, then the board's lights
  App.prototype.atlasHtml = function (x) {
    var self = this, s = this.s, R = this.d.ref;
    var V = x.versions.filter(function (v) { return v.id === s.atlv; })[0] || x.versions[0];
    var B = {}; V.boards.forEach(function (b) { B[b.id] = b; });
    var pins = !!s.atlpins, D = R.docs[V.d] || {};
    var pnl = function (pn) { return '<a href="#" class="pmref-atl-pn" data-pn="' + pn + '">' + pn + '</a>'; };
    var dl = function (pn, pg, hl) { var u = self.pdfUrl(D.file, D.media, pg, hl ? pn : null); return u ? '<a class="pmref-atl-doc" href="' + esc(u) + '" target="_blank" rel="noopener" title="Open the diagram at page ' + pg + (hl ? ', number highlighted' : '') + '">' + pn + '</a>' : pn; };
    var cab = function (c) { if (!c.pn) return esc(c.t); var nm = c.name ? (c.inparts ? '<a href="#" class="pmref-atl-pn" data-pn="' + c.pn + '" title="Open in the Parts tab">' + esc(c.name) + '</a>' : esc(c.name)) : ''; return nm ? nm + ' (' + dl(c.pn, c.pg, c.hl) + ')' : dl(c.pn, c.pg, c.hl); };
    var ids = function (b) { return '<span class="pmref-muted pmref-small">PCB ' + esc(b.pcb) + (b.pn ? ', part no. ' + esc(b.pn) : '') + '</span>'; };
    var bname = function (b) { return '<a href="#" class="pmref-atl-go" data-b="' + b.id + '">' + esc(b.name) + '</a> ' + ids(b); };
    var cg = '<colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"></colgroup>';
    var h = '<div class="pmref-controls" style="margin:6px 0">' + (x.versions.length > 1 ? '<label class="pmref-field"><span>Unit version</span><select class="pmref-atl-ver">' +
      x.versions.map(function (v) { return '<option value="' + v.id + '"' + (v.id === V.id ? ' selected' : '') + '>' + esc(v.label) + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="pmref-field pmref-atl-pinsl"><span>&nbsp;</span><span><input type="checkbox" class="pmref-atl-pins"' + (pins ? ' checked' : '') + '> Show pin signals</span></label></div>' +
      '<div class="pmref-small pmref-muted">' + esc(V.note) + ' Source: ' + self.refLink(V.d, V.p || 1, D.label) + '</div>' +
      '<div class="pmref-small pmref-muted">Part numbers open the diagram at that page (highlighted where the drawing has text); cable names open the Parts tab. A cable shown by number only isn\'t named in a parts list. &dagger; = followed through a shared harness on the drawing (no label at the far end); the pin names match.</div>';
    // one board at a time: pick it from the list (grouped by area); boards it connects to are links
    var cur = B[s.atb] || V.boards[0];
    h = '<div class="pmref-atl-pick"><label class="pmref-field"><span>Board</span><select class="pmref-atl-sel">' + x.areas.map(function (a) {
      var bs = V.boards.filter(function (b) { return b.area === a; });
      return bs.length ? '<optgroup label="' + esc(a) + '">' + bs.map(function (b) { return '<option value="' + b.id + '"' + (b === cur ? ' selected' : '') + '>' + esc(b.name) + '</option>'; }).join('') + '</optgroup>' : '';
    }).join('') + '</select></label>' + h.replace('<div class="pmref-controls" style="margin:6px 0">', '<div class="pmref-controls pmref-atl-opts">') + '</div>';
    var links = []; cur.rows.forEach(function (r) { if (r.to && B[r.to] && r.to !== cur.id && links.indexOf(r.to) < 0) links.push(r.to); });
    V.boards.forEach(function (b) { if (b !== cur && b.rows.some(function (r) { return r.to === cur.id; }) && links.indexOf(b.id) < 0) links.push(b.id); });
    if (links.length) h += '<div class="pmref-atl-links"><b>Connected boards:</b> ' + links.map(function (id) { return '<a href="#" class="pmref-atl-go" data-b="' + id + '">' + esc(B[id].name) + '</a>'; }).join(' &middot; ') + '</div>';
    [cur].forEach(function (b) {
      h += '<h4 class="pmref-atl-area">' + esc(b.area) + '</h4>';
      h += '<div class="pmref-atl-board" id="pmref-atl-' + b.id + '"><h4>' + esc(b.name) + ' ' + ids(b) + '</h4>' +
        '<div class="pmref-small pmref-muted">Drawing page ' + b.pages.map(function (p) { return self.refLink(V.d, p, 'p' + p, b.pn || null); }).join(', ') +
        (b.order.length ? ' &middot; In the parts list: ' + b.order.map(pnl).join(', ') : '') + '</div>' +
        '<table class="pmref-kv pmref-reftbl pmref-atl">' + cg + '<tr><th>Connector</th><th>Cable</th><th>Destination board</th><th>Destination connector</th></tr>' +
        b.rows.map(function (r) {
          var to = r.to && B[r.to] ? bname(B[r.to]) : esc(r.tot);
          return '<tr><td><b>' + esc(r.j || '—') + '</b>' + (r.model ? ' <span class="pmref-tag">' + esc(r.model) + '</span>' : '') + (pins && r.pins ? '<div class="pmref-small pmref-muted">' + esc(r.pins) + '</div>' : '') + '</td>' +
            '<td>' + (r.cab.length ? r.cab.map(cab).join(' &rarr; ') : '<span class="pmref-muted">' + (r.to && /plug|board-to-board/i.test(r.note) ? 'Plugs in directly' : 'No cable number on the drawing') + '</span>') + (r.traced ? ' &dagger;' : '') + '</td>' +
            '<td>' + to + (r.note ? '<div class="pmref-small pmref-muted">' + esc(r.note) + '</div>' : '') + '</td><td>' + esc(r.toj || '—') + '</td></tr>';
        }).join('') + '</table>' +
        (b.unused ? '<div class="pmref-small pmref-muted">Not shown connected on the drawing: ' + esc(b.unused) + '</div>' : '');
      if (b.leds) h += '<div class="pmref-atl-ledh"><b>Lights</b></div>' +
        '<table class="pmref-kv pmref-reftbl pmref-atl">' + cg + '<tr><th>LED</th><th>Label (colour)</th><th colspan="2">What it shows</th></tr>' +
        b.leds.map(function (l) {
          var lab = l[1] ? esc(l[1]) + (l[2] ? ' <span class="pmref-muted">(' + esc(l[2].toLowerCase()) + ')</span>' : '') : '<span class="pmref-muted">No label</span>';
          var src = l[5] ? ' <span class="pmref-src">' + self.refLink(l[5], l[6], 'p' + l[6]) + '</span>' : '';
          return '<tr><td><b>' + esc(l[0]) + '</b></td><td>' + lab + '</td><td colspan="2">' + esc(l[3]) + (l[4] ? src : (l[1] ? ' <span class="pmref-tag" title="Not documented by Planmeca">our interpretation</span>' + src : '')) + '</td></tr>';
        }).join('') + '</table>' +
        (b.ledn ? '<div class="pmref-small pmref-muted">' + esc(b.ledn) + '</div>' : '');
      else if (b.ledsame) h += '<div class="pmref-small pmref-muted">Lights: same board as on v2; switch the unit version to Viso v2 to see them.</div>';
      h += '</div>';
    });
    return h;
  };


  // ---- in-app Back / Forward with a list of recent pages
  App.prototype.trailTitle = function () {
    var r = this.root, s = this.s, m = r.querySelector('.pmref-module'), cr = r.querySelector('.pmref-crumb');
    var t = cr ? cr.textContent.replace(/\s*[☆★].*$/, '').replace(/\s+/g, ' ').trim() : (m ? m.textContent : '');
    if (s.sys) t = 'System';
    else if ((s.tab === 'ref' || s.tab === 'eref') && s.refa && t.indexOf(s.refa) < 0) t += ' › ' + s.refa;
    if (s.atb) { var bs = r.querySelector('.pmref-atl-sel option:checked'); if (bs) t += ' › ' + bs.textContent; }
    if (s.tab === 'grid' && s.osp) { var o = ((this.d.oslife || {}).os || {})[s.osp]; if (o) t += ' › ' + o.name; }
    if (s.tab === 'version') { var vs = r.querySelector('.pmref-vsel option:checked, .pmref-visel option:checked, .pmref-rsel option:checked'); if (vs) t += ' › ' + vs.textContent.replace(/ - .*$/, ''); }
    return t;
  };
  App.prototype.trailAdd = function (h) {
    var t = this.trailTitle(); this._trail = (this._trail || []).filter(function (x) { return x.h !== h; });
    this._trail.unshift({ h: h, t: t }); this._trail = this._trail.slice(0, 11);
  };
  App.prototype.navState = function () {
    var self = this, r = this.root, b = r.querySelector('.pmref-hback'), f = r.querySelector('.pmref-hfwd'), list = r.querySelector('.pmref-hlist ol');
    if (b) b.disabled = !(this._hi > 0); if (f) f.disabled = !(this._hi < this._hmax);
    if (list) {
      var cur = location.hash, items = (this._trail || []).filter(function (x) { return x.h !== cur; }).slice(0, 10);
      list.innerHTML = items.length ? items.map(function (x, i) { return '<li><a href="#" data-i="' + i + '">' + esc(x.t) + '</a></li>'; }).join('') : '<li class="pmref-muted">No other pages yet</li>';
      Array.prototype.forEach.call(list.querySelectorAll('a'), function (a) { a.onclick = function (e) { e.preventDefault(); var x = items[+a.getAttribute('data-i')]; r.querySelector('.pmref-hlist').open = false; self.restoreHash(x.h); self.root.scrollIntoView({ behavior: 'auto' }); }; });
    }
    if (b) b.onclick = function () { history.back(); };
    if (f) f.onclick = function () { history.forward(); };
  };

  // ---- tooltips and right-click previews
  var TIPS = {
    symptom: 'Start from what you see (no exposure, dark images, a code on the display ...) and get the guides, codes and boards to look at',
    howto: 'Calibrations, adjustments, cover removal and part replacement, step by step from the manuals',
    ref: 'Reference facts from the installation and technical manuals: network, environment, dose, boards and service data',
    parts: 'Spare part numbers, refurbished numbers and where each part sits in the unit',
    hardware: 'What a serial number tells you about the unit, and its hardware versions',
    logins: 'Default logins and remote access for the Reco PC and imaging PC',
    logs: 'Read a logs folder copied from the capture PC and summarise what went wrong',
    version: 'Everything one bulletin says: components, compatibility, known issues, calibration',
    upgrade: 'Plan an update from one version to another: steps, calibration, compatibility',
    grid: 'At a glance: which versions support which Romexis versions and operating systems',
    matrix: 'Every version side by side over time',
    libs: 'Implant libraries available per Romexis version',
    qn: 'Planmeca quality notifications for this unit',
    history: 'Known issues from every bulletin: open first, resolved below',
    enduser: 'Step-by-step tasks for the office staff, from the user\'s manuals',
    eref: 'Image sizes and exposure values for the office, from the user\'s manuals',
    manuals: 'Every manual in the app for this unit, to open in the viewer'
  };
  // ---------------- By symptom (symptoms.py): a way in from what the technician sees; every link goes to sourced content
  var UNITNAME = { promax: 'ProMax', proone: 'ProOne', prosensor: 'ProSensor', prox: 'ProX', reco: 'Reco PC', rx: 'Romexis', viso: 'Viso' };
  // ---------------- Unit bar (top of every module, owner 29 Dec 2026): the serial number drives the app. Enter a serial (with or
  // without its letters) or pick the unit; the app switches to that unit and filters to its model. Pick the versions on site
  // and the bar checks compatibility (the Support grid's rules), lists the version's known issues with the version that
  // fixed each, its components, and guesses the ProTouch and Reco PC (dropdowns: correct them if the guess is wrong).
  // Sources: data.serialdb (sales records: serial, model, dates only), bulletins (packages, Romexis, Reco PC windows),
  // team banners. Everything stays filled in while you move around, until Reset.
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ymd = function (d) { return d ? MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4) : ''; };
  var dnum = function (d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +(d.slice(8, 10) || 1)); };
  var diso = function (t) { return new Date(t).toISOString().slice(0, 10); };
  var addMonths = function (d, n) { var y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1) + '-01'; };
  // ProTouch / Viso touch screen by start month (hardware.protouch_timeline: PX-153, PX-098P, G-068)
  var PT_LIST = [['', 'Colour GUI (no ProTouch)'], ['2013-08', 'ProTouch 1'], ['2015-10', 'ProTouch 2'], ['2016-07', 'ProTouch 3'], ['2017-04', 'ProTouch 4'], ['2017-09', 'ProTouch 5'], ['2025-03', 'ProTouch 6']];
  var VTS_LIST = [['', 'Touch screen (before 6)'], ['2025-03', 'Touch screen 6']];
  var PREUNIT = function (pre) {   // the unit a serial prefix belongs to (G-057C, as in the Hardware serial check)
    return /^(RPX|TPX|NTP|NTS|TPM|MXM)V?$|^(RD[DX]|TD|TF|FDM|MDM|PPCS)/.test(pre) ? 'promax' : /^PROV?$|^PD[DX]$/.test(pre) ? 'proone' : /^(VXS|VMS|SVS|SWB|PPVS)/.test(pre) ? 'viso'
      : /^IPX$/.test(pre) ? 'prox' : /^(DSH|DSR|DS|PROX)$/.test(pre) ? 'prosensor' : '';
  };
  var is3D = function (pre, model) { return /^(TPX|NTP|NTS|TPM|MXM)V?$|^(VXS|VMS)/.test(pre || '') || /3D|Viso/.test(model || ''); };
  var is3DP = function (P, m) { return is3D(P.pre, m) || (P.guess || []).some(function (x) { return /3D|Viso/.test(x); }); };
  // the exact models PURA tells apart (owner: Mids and Classics take different Reco PCs, potentiometers ...)
  var PM_MODELS = ['ProMax 2D S2', 'ProMax 2D S3', 'ProMax 3D s', 'ProMax 3D Classic', 'ProMax 3D Plus', 'ProMax 3D Mid', 'ProMax 3D Max'];
  var VI_MODELS = ['Viso G1', 'Viso G3', 'Viso G5', 'Viso G7'];
  var FINE = function (name) {   // a model name in the records -> one of the models above, or ''
    var t = name || '';
    if (/Viso/.test(t)) { var g = t.match(/\bG\d\b/); return g ? 'Viso ' + g[0] : ''; }
    if (/2D S2/.test(t)) return 'ProMax 2D S2'; if (/2D S3/.test(t)) return 'ProMax 2D S3';
    if (/3D (Max|Maximity)/.test(t)) return 'ProMax 3D Max'; if (/3D Mid/.test(t)) return 'ProMax 3D Mid'; if (/3D Plus/.test(t)) return 'ProMax 3D Plus';
    if (/3D Classic/.test(t)) return 'ProMax 3D Classic'; if (/3D ?s\b/.test(t)) return 'ProMax 3D s';
    return '';
  };
  var PRE_MODELS = function (pre) {   // what a serial prefix can be (G-057C, as in the Hardware serial check)
    return /^RPXV?$/.test(pre) ? ['ProMax 2D S2', 'ProMax 2D S3'] : /^TPXV?$/.test(pre) ? ['ProMax 3D s', 'ProMax 3D Classic'] : /^(NTP|NTS)V?$/.test(pre) ? ['ProMax 3D Plus', 'ProMax 3D Mid']
      : /^(TPM|MXM)V?$/.test(pre) ? ['ProMax 3D Max'] : /^VXS/.test(pre) ? ['Viso G7'] : /^VMS/.test(pre) ? ['Viso G3', 'Viso G5'] : [];
  };
  var MKEY = { 'ProMax 2D S2': '2d_s2', 'ProMax 2D S3': '2d_s3', 'ProMax 3D s': '3dc', 'ProMax 3D Classic': '3dc', 'ProMax 3D Plus': '3dpm', 'ProMax 3D Mid': '3dpm', 'ProMax 3D Max': '3dmax',
    'Viso G1': 'G1', 'Viso G3': 'G3', 'Viso G5': 'G5', 'Viso G7': 'G7' };
  App.prototype.tcParse = function () {
    // the serial typed: {x, pre, n, matches (digits only), rec (range in the sales records), unit, guess (models), built}
    var DB = this.d.serialdb || {}, x = String(this.s.tcSer || '').toUpperCase().replace(/[\s\-]/g, ''), r = { x: x };
    if (!x) return r;
    if (/^\d+$/.test(x)) {   // no letters: the prefixes whose serial ranges hold this number
      var n0 = +x, M = [], NEAR = [];
      Object.keys(DB.units || {}).forEach(function (pre) {
        var G = DB.units[pre].ranges || []; if (!G.length) return;
        if (G.some(function (g) { return g[0] <= n0 && n0 <= g[1]; })) M.push(pre);
        else { var lo = G[0][0], hi = G[G.length - 1][1], pad = Math.max(500, Math.round((hi - lo) * 0.1)); if (n0 >= lo - pad && n0 <= hi + pad) NEAR.push(pre); }   // in a gap, or just outside our records
      });
      r.matches = M; r.near = NEAR;
      if (!M.length && NEAR.length === 1) { M = NEAR; r.nearOnly = true; r.matches = M; }
      if (M.length !== 1) return r;
      x = M[0] + x.replace(/^0+/, ''); r.x = x; r.fromDigits = true;
    }
    var m = x.match(/^([A-Z]+?)(V?)0*(\d+)([A-Z]{0,2})$/); if (!m) return r;
    r.pre = DB.units && DB.units[m[1] + m[2]] ? m[1] + m[2] : (DB.units && DB.units[m[1]] ? m[1] : m[1] + m[2]); r.n = +m[3];
    r.unit = PREUNIT(r.pre) || (DB.units && DB.units[r.pre] ? DB.units[r.pre].u : '');
    r.rec = this.tcRecords(r.pre, r.n);
    r.built = r.rec && r.rec.built;
    var seen = (r.rec && r.rec.models || []).map(FINE).filter(function (x, i, a) { return x && a.indexOf(x) === i; }), pm = PRE_MODELS(r.pre);
    r.guess = seen.length ? (pm.length ? seen.filter(function (x) { return pm.indexOf(x) >= 0; }) : seen) : pm;
    if (!r.guess.length) r.guess = pm;
    return r;
  };
  App.prototype.tcRecords = function (pre, n) {
    var DB = this.d.serialdb || {}; if (!DB.units) return null;
    var P = DB.units[pre]; if (!P) return { none: true };
    var R = P.ranges || [], M = DB.models || [];
    var names = function (gs) { var o = []; gs.forEach(function (g) { (g[5] || []).forEach(function (i) { if (o.indexOf(M[i]) < 0) o.push(M[i]); }); }); return o; };
    var inR = R.filter(function (g) { return g[0] <= n && n <= g[1]; })[0], r = {};
    r.first = R.length ? R.reduce(function (a, g) { return g[2] < a ? g[2] : a; }, '9999') : '';
    if (inR) { r.range = inR; r.models = names([inR]); r.built = { date: inR[2] + '-15', to: inR[3], how: 'range', basis: inR[6] || 'b' }; return r; }
    var lo = null, hi = null; R.forEach(function (g) { if (g[1] < n) lo = g; else if (g[0] > n && !hi) hi = g; });
    var blk = function (g) { return String(g[0]).length; };   // a new digit count = a new numbering block (e.g. the relaunched 3D s)
    if (lo && hi && (blk(lo) !== String(n).length || blk(hi) !== String(n).length)) { if (blk(hi) === String(n).length) lo = null; else hi = null; }
    r.lo = lo; r.hi = hi;
    if (lo && hi) { var a = dnum(lo[3] + '-15'), b = dnum(hi[2] + '-15'); r.models = names([lo, hi]); r.built = { date: diso(a + (b - a) * (n - lo[1]) / Math.max(1, hi[0] - lo[1])), how: 'estimate', span: Math.abs(b - a) / 864e5 }; }
    else if (lo) { r.models = names([lo]); r.built = { date: lo[3] + '-15', how: 'after' }; }
    else if (hi) { r.models = names([hi]); r.built = { date: hi[2] + '-15', how: 'before' }; }
    return r;
  };
  App.prototype.tcModel = function (P) {   // the exact model: the user's choice, else the guess when there is only one
    return this.s.tcModel || (P.guess && P.guess.length === 1 ? P.guess[0] : '');
  };
  App.prototype.tcKey = function (P) {   // the How To / parts model filter key for the model (or the guesses, when they share one)
    var m = this.tcModel(P), L = m ? [m] : (P.guess || []), K = L.map(function (x) { return MKEY[x]; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    return K.length === 1 ? K[0] : '';
  };
  var SHIPS = function (ships, model) {   // does a Reco PC configuration's "ships with" text name this model?
    if (!model) return false;
    var segs = String(ships || '').split(';'), vi = /^Viso/.test(model), seg = segs.filter(function (x) { return vi ? /Viso/.test(x) : /ProMax/.test(x); })[0];
    if (!seg) return false;
    if (vi) return new RegExp('\\b' + model.slice(5) + '\\b').test(seg);
    seg = seg.replace(/ProMax/g, ' ');
    var tok = model.replace('ProMax 3D ', '').replace('ProMax ', '');
    return tok === 's' ? /\b3D s\b|(^|[,\/]\s*)s\b/.test(seg) : new RegExp('(^|[\\s,\\/])(3D )?' + tok + '\\b').test(seg);
  };
  App.prototype.tcRecoConfig = function (id, model) {   // the configuration of Reco PC model `id` that ships with `model`
    var m = ((this.d.reco || {}).models || []).filter(function (x) { return x.id === id; })[0];
    return m && model ? (m.configs || []).filter(function (c) { return SHIPS(c.ships, model); })[0] || null : null;
  };
  App.prototype.ptBySerial = function (pre, n, built) {
    // ProTouch at delivery from a ProMax serial (hardware.protouch_serial). The question that matters: could it be
    // ProTouch 1 or the Colour GUI (neither supported from IP 18, PX-153)? A V serial was built from 19 Sep 2016 (PX-131),
    // after ProTouch 1 deliveries ended (Jun 2015): not ProTouch 1. PX-139 names the first unit of each series with ProTouch 4.
    var PS = (this.d.hardware || {}).protouch_serial, m = String(pre || '').match(/^(RPX|TPX|NTP|NTS|TPM|MXM)(V?)$/); if (!PS || !m) return null;
    var base = m[1], isV = !!m[2], first = PS.pt4_first[base], RL = PS.relaunch;
    if (built && built.slice(0, 7) >= PS.pt6_from[0]) return { label: 'ProTouch 6 (likely)', pt6: true, src: 'G-068', note: 'Built from Mar 2025, when ProTouch 6 deliveries started (G-068). Units built near the change can still have ProTouch 5.' };
    if (!isV && /^(TPX|NTP|NTS)$/.test(base) && n >= RL[0]) return { label: 'ProTouch 4 or newer', src: RL[2], note: 'Serial ' + RL[0] + ' or higher: relaunched model, delivered from Dec 2018 (' + RL[2] + '), after ProTouch 4.0 reached factory units (14 Sep 2017, PX-139). Not ProTouch 1.' };
    if (isV && first && n >= first) return { label: 'ProTouch 4 or newer', src: 'PX-139', note: 'At or after ' + base + 'V' + first + ', the first ' + base + 'V unit with ProTouch 4.0 (PX-139; factory units from 14 Sep 2017). Not ProTouch 1. PX-139 does not say when ProTouch 5 replaced 4.' };
    if (isV && first) return { label: 'ProTouch 2 or 3', src: 'PX-131 / PX-139', note: 'V serial: built from 19 Sep 2016 (PX-131), after ProTouch 1 deliveries ended in Jun 2015 (PX-153), and before ' + base + 'V' + first + ', the first unit with ProTouch 4.0 (PX-139). Not ProTouch 1.' };
    if (isV) return { label: 'ProTouch 2 or newer', src: 'PX-131', note: 'V serial: built from 19 Sep 2016 (PX-131), after ProTouch 1 deliveries ended in Jun 2015 (PX-153). Not ProTouch 1.' };
    return { label: 'Colour GUI or ProTouch 1-3', v1: true, src: 'PX-131 / PX-153', note: 'No V: built before the power-supply change (factory units from 19 Sep 2016 in the EU, later elsewhere; a 3D Classic without V, ' + PS.nonv_late[0] + ', is still named in ' + PS.nonv_late[2] + ' of May 2017; PX-131). It may have the Colour GUI (standard until Aug 2013) or ProTouch 1 (delivered Aug 2013 to Jun 2015), neither supported from Imaging Package 18 (PX-153). Check: the Colour GUI looks completely different; ProTouch 1 has small speaker holes near the middle of the back cover, later versions larger holes at the side; ProTouch 3 and newer have a type label whose serial ends in the version.' };
  };
  App.prototype.ptWindow6 = function (base) {   // the ProTouch 6 serial window from our serial ranges (builds before / from Mar 2025)
    var U = ((this.d.serialdb || {}).units || {})[base + 'V'], PS = (this.d.hardware || {}).protouch_serial; if (!U || !PS) return null;
    var R = U.ranges, lo = null, hi = null; R.forEach(function (g) { if (g[3] < PS.pt6_from[0]) lo = g; else if (g[2] >= PS.pt6_from[0] && !hi) hi = g; });
    return lo && hi ? { from: lo[1] + 1, to: hi[0], lo: lo, hi: hi } : null;
  };
  App.prototype.tcGuessPT = function (P, unit) {   // ProTouch at delivery: from the serial (ProMax), from the build date (Viso)
    var built = P.built && P.built.how !== 'before' ? P.built.date : '';
    if (unit === 'viso') { if (!built) return null; var g = null; VTS_LIST.forEach(function (p) { if (!p[0] || built.slice(0, 7) >= p[0]) g = p[1]; }); return { label: g, pt6: /6/.test(g), src: 'G-068', note: 'From the build date: Touch screen 6 has shipped on Viso since March 2025 (G-068).' }; }
    return P.pre ? this.ptBySerial(P.pre, P.n, built) : null;
  };
  App.prototype.tcRecoModels = function (unit) {   // Reco PC models from the bulletins (US policy: HP retired), with their start month
    var parse = function (t) {
      var m = String(t || '').match(/(early|mid|late)?\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?[a-z]*\s*(\d{4})/i); if (!m) return null;
      var mo = m[2] ? MON.indexOf(m[2].slice(0, 1).toUpperCase() + m[2].slice(1, 3).toLowerCase()) + 1 : ({ early: 1, mid: 6, late: 10 })[(m[1] || '').toLowerCase()] || 1;
      return m[3] + '-' + (mo < 10 ? '0' : '') + mo + '-01';
    };
    return ((this.d.reco || {}).models || []).filter(function (m) {
      if (/\bHP\b/.test(m.name)) return false;
      var ships = (m.configs || []).map(function (c) { return c.ships || ''; }).join(' ');
      return unit === 'viso' ? /Viso/.test(ships) : /ProMax/.test(ships);
    }).map(function (m) { return { id: m.id, name: m.name, start: parse(m.shipped) }; }).filter(function (m) { return m.start; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
  };
  App.prototype.tcGuessReco = function (P, unit) {
    if (!P.built || P.built.how === 'before' || !is3DP(P, this.tcModel(P))) return null;
    // 1. our records (serialdb.recopair): the Reco PCs paired with this unit model in that quarter and the ones either side
    var RP = (this.d.serialdb || {}).recopair, ms = this.tcModel(P) ? [this.tcModel(P)] : (P.guess || []);
    if (RP && ms.length) {
      var d0 = P.built.date, q = function (y, m) { return y + '-Q' + (Math.floor((m - 1) / 3) + 1); }, Y = +d0.slice(0, 4), Mo = +d0.slice(5, 7), Q = [];
      [-3, 0, 3].forEach(function (k) { var mm = Mo + k, yy = Y + Math.floor((mm - 1) / 12); mm = ((mm - 1) % 12 + 12) % 12 + 1; Q.push(q(yy, mm)); });
      var cnt = {}, tot = 0; ms.forEach(function (m) { Q.forEach(function (qq) { var c = (RP[m] || {})[qq] || {}; Object.keys(c).forEach(function (k) { cnt[k] = (cnt[k] || 0) + c[k]; tot += c[k]; }); }); });
      var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
      if (tot >= 5) {
        var alt = top[1] && cnt[top[1]] / tot >= 0.2 ? top[1] : null;
        return { data: true, name: top[0], alt: alt ? { name: alt } : null, n: cnt[top[0]], na: alt ? cnt[alt] : 0, tot: tot, q: Q[0] + ' to ' + Q[2], models: ms };
      }
    }
    // 2. fallback, owner's rule: within 3 months after a Reco model's release, it is that model or the one just before it
    var L = this.tcRecoModels(unit), d = P.built.date, i = -1; L.forEach(function (m, j) { if (m.start <= d) i = j; });
    if (i < 0) return null;
    var cur = L[i], prev = L[i - 1], lag = prev && d < addMonths(cur.start, 3);
    var mdl = this.tcModel(P), cfg = this.tcRecoConfig(cur.id, mdl), acfg = lag ? this.tcRecoConfig(prev.id, mdl) : null;
    return { id: cur.id, name: cur.name, cfg: cfg, alt: lag ? prev : null, altCfg: acfg };
  };
  App.prototype.tcEff = function (P, unit) {   // effective ProTouch / Reco: the user's choice, else the guess
    var gpt = this.tcGuessPT(P, unit), greco = this.tcGuessReco(P, unit), s = this.s;
    var recoL = this.tcRecoModels(unit), recoSel = s.tcReco ? recoL.filter(function (m) { return m.id === s.tcReco; })[0] : null;
    return { pt: s.tcPt || '', ptGuess: gpt, reco: recoSel ? recoSel.name : (greco ? greco.name : ''), recoGuess: greco };   // pt: the user's pick only; the guess is checked separately
  };
  App.prototype.tcChecks = function (P, E, unit) {
    // [{lv: 'bad'|'warn'|'ok', t: html}] - the Support grid's rules: listed in the bulletin = ok; outside the listed range = bad;
    // inside the range but not listed = warn (not tested, not necessarily broken); US policy and hardware limits = bad
    var self = this, s = this.s, out = [], add = function (lv, t) { out.push({ lv: lv, t: t }); };
    var pkgP = (unit === 'viso') ? 'viso' : (s.prod === 'rx' ? '' : 'pm'), v = pkgP === 'viso' ? s.tcVi : pkgP === 'pm' ? s.tcIp : '';
    var p = v ? (pkgP === 'viso' ? this.vk[v] : this.pk[v]) : null, L = (this.d.oslife || {}).os || {};
    var pl = pkgP === 'viso' ? function (x) { return self.vislabel(x); } : function (x) { return self.vlabel(x); }, PL = pkgP === 'viso' ? 'Viso package' : 'Imaging Package';
    var I = pkgP === 'viso' ? this.vidx : this.idx;
    if (p && s.tcRx) {
      var rxs = (p.romexis || []).concat(p.rx_from_rx || []).filter(function (x, i, a) { return a.indexOf(x) === i; }), RI = this.ridx || {};
      var rl = function (x) { return self.rk[x] ? self.rk[x].label : x; };
      if (rxs.indexOf(s.tcRx) >= 0) add('ok', 'Romexis ' + esc(rl(s.tcRx)) + ' is listed for ' + esc(PL) + ' ' + esc(pl(v)) + '.');
      else if (rxs.length) {
        var ix = rxs.map(function (x) { return RI[x]; }).filter(function (x) { return x != null; }), me = RI[s.tcRx];
        var lo = Math.min.apply(null, ix), hi = Math.max.apply(null, ix), lst = rxs.map(rl).join(', ');
        if (me != null && me < lo) add('bad', '<b>Romexis ' + esc(rl(s.tcRx)) + ' is older than any Romexis listed for ' + esc(PL) + ' ' + esc(pl(v)) + '</b> (listed: ' + esc(lst) + '). Update Romexis, or check the package is right.');
        else if (me != null && me > hi) add('bad', '<b>Romexis ' + esc(rl(s.tcRx)) + ' is newer than any Romexis listed for ' + esc(PL) + ' ' + esc(pl(v)) + '</b> (listed: ' + esc(lst) + '). The package is probably too old for this Romexis.');
        else add('warn', 'Romexis ' + esc(rl(s.tcRx)) + ' is not on the list for ' + esc(PL) + ' ' + esc(pl(v)) + ' (listed: ' + esc(lst) + '): not tested together, not necessarily broken.');
      }
    }
    if (s.tcOs && L[s.tcOs]) {
      var o = L[s.tcOs], st = this.osStatus(o), fams = function (A) { var r = {}; (A || []).forEach(function (n) { var f = OSFAM(n); if (f) r[f] = 1; }); return r; };
      if (p) { var F = fams((p.windows || []).concat(p.macos || [])); if (!Object.keys(F).length) {} else if (F[s.tcOs]) add('ok', esc(o.name) + ' is listed for ' + esc(PL) + ' ' + esc(pl(v)) + '.'); else add('bad', '<b>' + esc(o.name) + ' is not listed for ' + esc(PL) + ' ' + esc(pl(v)) + '</b> (listed: ' + esc((p.windows || []).concat(p.macos || []).join(', ')) + ').'); }
      if (s.tcRx && this.rk[s.tcRx]) { var R = this.rk[s.tcRx], F2 = fams((R.windows || []).concat(R.macos || [])); if (Object.keys(F2).length) add(F2[s.tcOs] ? 'ok' : 'bad', (F2[s.tcOs] ? '' : '<b>') + esc(o.name) + (F2[s.tcOs] ? ' is listed for Romexis ' : ' is not listed for Romexis ') + esc(R.label || s.tcRx) + (F2[s.tcOs] ? '.' : '</b> (listed: ' + esc((R.windows || []).concat(R.macos || []).join(', ')) + ').')); }
      if (!st.ok) add('warn', esc(o.name) + ': security updates ended ' + esc(fmtD(o.sec_end)) + ' (not HIPAA compliant).');
    }
    if (p && E.pt && I && I[v] != null) {
      if (unit === 'promax' && /Colour GUI|ProTouch 1$/.test(E.pt) && this.idx['18'] != null && I[v] >= this.idx['18']) add('bad', '<b>' + esc(E.pt) + ' is not supported from Imaging Package 18</b> (PX-153). ' + esc(pl(v)) + ' needs ProTouch 2 or newer.');
      if (unit === 'promax' && /ProTouch 6/.test(E.pt) && this.idx['22'] != null && I[v] < this.idx['22']) add('bad', '<b>ProTouch 6 needs Imaging Package 22 or newer</b> (G-068 / PX-165A).');
      if (unit === 'viso' && /Touch screen 6/.test(E.pt) && this.vidx && this.vidx['19'] != null && I[v] < this.vidx['19']) add('bad', '<b>Touch screen 6 needs Viso 19 or newer</b> (G-068).');
    }
    var G = E.ptGuess;
    if (p && !E.pt && G && I && I[v] != null) {
      if (unit === 'promax' && G.v1 && this.idx['18'] != null && I[v] >= this.idx['18']) add('warn', '<b>Check the user interface:</b> this serial has no V, so the unit may have the Colour GUI or ProTouch 1, neither supported from Imaging Package 18 (PX-153). ' + esc(pl(v)) + ' needs ProTouch 2 or newer. How to tell: the Colour GUI looks completely different; ProTouch 1 has small speaker holes near the middle of the back cover. Then pick it under ProTouch above.');
      if (unit === 'promax' && G.pt6 && this.idx['22'] != null && I[v] < this.idx['22']) add('warn', 'Built from Mar 2025: <b>probably ProTouch 6, which needs Imaging Package 22 or newer</b> (G-068). Check the type label and pick it under ProTouch above.');
      if (unit === 'viso' && G.pt6 && this.vidx && this.vidx['19'] != null && I[v] < this.vidx['19']) add('warn', 'Built from Mar 2025: <b>probably Touch screen 6, which needs Viso 19 or newer</b> (G-068).');
    }
    if (p && E.reco) {
      var tv = /T5810/.test(E.reco);
      if (tv && pkgP === 'pm' && this.idx['21.1'] != null && I[v] > this.idx['21.1']) add('bad', '<b>Dell T5810 Reco PCs: support ends at Imaging Package 21.1 (US policy).</b> ' + esc(pl(v)) + ' is newer.');
      var RL = String(p.recopc_models || ''), key = (E.reco.match(/T\d{4}|T2 ADA|T2 Blackwell/) || [''])[0].replace(/^T(?=\d)/, '');
      if (RL && key && /\d|ADA|Blackwell/.test(RL)) { var listed = RL.indexOf(key) >= 0; if (!tv || pkgP !== 'pm') add(listed ? 'ok' : 'warn', esc(E.reco) + (listed ? ' is in the Reco PC list for ' : ' is not in the Reco PC list for ') + esc(pl(v)) + '.'); }
    }
    return out;
  };
  App.prototype.tcIssues = function (unit) {   // known issues of the version picked, each with the version that fixed it
    var self = this, s = this.s, h = '';
    if (unit === 'viso' && s.tcVi && this.vk[s.tcVi]) {
      var p = this.vk[s.tcVi], qn = (this.vi.qn || []).filter(function (q) { return (q.affects || []).indexOf(s.tcVi) >= 0; });
      h += qn.map(function (q) { return '<div class="pmref-tci pmref-tci-qn"><span class="pmref-badge red">Quality notification</span> <b>' + esc(q.id || '') + '</b> ' + esc(q.title || '') + (q.fixed_in ? ' <span class="pmref-tag ok">Fixed in ' + self.visolink(q.fixed_in) + '</span>' : ' <span class="pmref-tag">No fix stated</span>') + '</div>'; }).join('');
      h += (p.known || []).map(function (k) { return '<div class="pmref-tci">' + esc(k.text || k.title || '') + (k.fixed ? ' <span class="pmref-tag ok">Fixed in ' + self.visolink(k.fixed) + '</span>' : '') + '</div>'; }).join('');
      return { html: h, later: this.laterFixes('viso', s.tcVi), n: qn.length + (p.known || []).length, v: this.visolink(s.tcVi) };
    }
    if (s.prod !== 'viso' && s.prod !== 'rx' && s.tcIp && this.pk[s.tcIp]) {
      var P = this.pk[s.tcIp], u = s.unit, sh = s.shared;
      var qns = this.d.qn.filter(function (q) { return q.affects.indexOf(s.tcIp) >= 0 && matchUnit(q.units, u, sh); });
      var iss = P.issues.map(function (id) { return self.iss[id]; }).filter(function (i) { return i && matchUnit(i.units, u, sh); });
      h += qns.map(function (q) { return '<div class="pmref-tci pmref-tci-qn"><span class="pmref-badge red">Quality notification</span> ' + self.docLink(q.id, q.pdf, q.media) + ' ' + esc(q.title) + (q.fixed_in ? ' <span class="pmref-tag ok">Fixed in ' + (self.pk[q.fixed_in] ? self.vlink(q.fixed_in) : esc(self.vlabel(q.fixed_in))) + '</span>' : ' <span class="pmref-tag">No fixed version stated</span>') + '<div class="pmref-small"><b>Workaround:</b> ' + esc(q.workaround || '') + '</div></div>'; }).join('');
      var order = { conflict: 0, fixed: 1, dropped: 2, open: 3 };
      h += iss.map(function (i) { return { i: i, st: self.issueStatus(i, s.tcIp) }; }).sort(function (a, b) { return order[a.st.kind] - order[b.st.kind]; }).map(function (r) {
        return '<div class="pmref-tci pmref-k-' + r.st.kind + '"><b>' + esc(r.i.title) + '</b><div class="pmref-res">' + r.st.html + '</div>' + (r.i.workaround ? '<div class="pmref-small"><b>Workaround:</b> ' + esc(r.i.workaround) + '</div>' : '') + '</div>';
      }).join('');
      return { html: h, later: this.laterFixes('pm', s.tcIp), n: qns.length + iss.length, v: this.vlink(s.tcIp) };
    }
    if (s.prod === 'rx' && s.tcRx && this.rk[s.tcRx]) {
      var R = this.rk[s.tcRx];
      h += (R.known || []).map(function (k) { return '<div class="pmref-tci">' + (k.area ? '<b>' + esc(k.area) + ':</b> ' : '') + esc(k.text || '') + '</div>'; }).join('');
      return { html: h, later: this.laterFixes('rx', s.tcRx), n: (R.known || []).length, v: this.rxlink(s.tcRx) };
    }
    return null;
  };
  App.prototype.tcComponents = function (unit) {
    var s = this.s, p = unit === 'viso' ? (s.tcVi && this.vk[s.tcVi]) : (s.prod !== 'rx' && s.tcIp && this.pk[s.tcIp]); if (!p || !p.components) return '';
    var u = unit, keys = Object.keys(p.components).filter(function (k) {
      if (u === 'viso') return true;
      if (u === 'promax') return /ProMax|RecoPC|Device|DIDAPI/.test(k);
      if (u === 'proone') return /ProOne|Device|DIDAPI/.test(k);
      if (u === 'prosensor') return /ProSensor|Device|DIDAPI/.test(k);
      if (u === 'prox') return /ProSensor|DIDAPI/.test(k);
      return /DIDAPI/.test(k);
    });
    return keys.length ? '<table class="pmref-kv">' + keys.map(function (k) { return '<tr><th>' + esc(k) + '</th><td>' + esc(p.components[k]) + '</td></tr>'; }).join('') + '</table><div class="pmref-small pmref-muted">As listed in ' + esc(p.bulletin) + '; components a bulletin does not list are not shown.</div>' : '';
  };
  App.prototype.tcFits = function (unit) {
    // for each field, which options the bulletins list together with the other fields already picked:
    // returns per option a list of true (listed) / false (not listed) / null (the bulletin has no list) - one per constraint
    var self = this, s = this.s, viso = unit === 'viso', pk = viso ? this.vk : this.pk, pv = viso ? s.tcVi : (s.prod === 'rx' ? '' : s.tcIp);
    var OSF = function (A) { var r = {}; (A || []).forEach(function (n) { var f = OSFAM(n); if (f) r[f] = 1; }); return r; };
    var osIn = function (A, k) { var F = OSF(A); return Object.keys(F).length ? !!F[k] : null; };
    var rxOf = function (p) { return (p.romexis || []).concat(p.rx_from_rx || []); };
    var recoName = function (id) { var m = self.tcRecoModels(unit).filter(function (x) { return x.id === id; })[0]; return m ? m.name : ''; };
    var recoOk = function (p, name, ver) {
      if (!name) return null;
      if (/T5810/.test(name) && !viso && self.idx['21.1'] != null && self.idx[ver] > self.idx['21.1']) return false;   // US policy
      var RL = String(p.recopc_models || ''), toks = (RL.match(/T5810|3620|3630|3650|3660|ADA|Blackwell/g) || []).filter(function (x, i, a) { return a.indexOf(x) === i; });
      if (toks.length < 2) return null;
      var k = (name.match(/T\d{4}|T2 Ada|T2 Blackwell/i) || [''])[0].replace(/^T(?=\d)/, '').replace(/^T2 Ada$/i, 'ADA').replace(/^T2 Blackwell$/i, 'Blackwell');
      return k ? RL.indexOf(k) >= 0 : null;
    };
    var ptOk = function (ver, pt) {
      if (!pt || !ver) return null;
      if (!viso) { var I = self.idx; if (/Colour GUI|ProTouch 1$/.test(pt)) return I[ver] < I['18']; if (/ProTouch 6/.test(pt)) return I[ver] >= I['22']; return true; }
      var J = self.vidx || {}; return /6/.test(pt) ? J[ver] >= J['19'] : true;
    };
    return {
      pkg: function (v) { var p = pk[v], r = []; if (!p) return r; if (s.tcRx) r.push(rxOf(p).length ? rxOf(p).indexOf(s.tcRx) >= 0 : null); if (s.tcOs) r.push(osIn((p.windows || []).concat(p.macos || []), s.tcOs)); if (s.tcReco) r.push(recoOk(p, recoName(s.tcReco), v)); if (s.tcPt) r.push(ptOk(v, s.tcPt)); return r; },
      rx: function (x) { var r = [], p = pv && pk[pv]; if (p) r.push(rxOf(p).length ? rxOf(p).indexOf(x) >= 0 : null); if (s.tcOs && self.rk[x]) r.push(osIn((self.rk[x].windows || []).concat(self.rk[x].macos || []), s.tcOs)); return r; },
      os: function (k) { var r = [], p = pv && pk[pv]; if (p) r.push(osIn((p.windows || []).concat(p.macos || []), k)); if (s.tcRx && self.rk[s.tcRx]) r.push(osIn((self.rk[s.tcRx].windows || []).concat(self.rk[s.tcRx].macos || []), k)); return r; },
      reco: function (id) { var p = pv && pk[pv]; return p ? [recoOk(p, recoName(id), pv)] : []; },
      pt: function (name) { return pv ? [ptOk(pv, name)] : []; },
      label: function (field) {   // what the options are checked against
        var L = [], rl = s.tcRx && self.rk[s.tcRx] ? 'Romexis ' + (self.rk[s.tcRx].label || s.tcRx) : '', on = s.tcOs && ((self.d.oslife || {}).os || {})[s.tcOs] ? ((self.d.oslife || {}).os || {})[s.tcOs].name : '';
        var pl = pv ? (viso ? self.vislabel(pv) : self.vlabel(pv)) : '';
        if (field === 'pkg') L = [rl, on, s.tcReco ? recoName(s.tcReco).replace(/^Dell (Precision |Pro Max Tower )?/, '') : '', s.tcPt];
        if (field === 'rx') L = [pl, on]; if (field === 'os') L = [pl, rl]; if (field === 'reco' || field === 'pt') L = [pl];
        return L.filter(Boolean).join(' + ');
      }
    };
  };
  App.prototype.tcGroup = function (list, cur, lab, FIT, field) {   // options without the 'not known' head, grouped like opt()
    var o1 = function (v, mark) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + (mark ? '\u2713 ' : '') + esc(lab(v)) + '</option>'; };
    var res = list.map(function (v) { var r = FIT[field](v).filter(function (x) { return x !== null; }); return { v: v, has: r.length > 0, ok: r.length > 0 && r.every(Boolean) }; });
    if (!res.some(function (x) { return x.has; })) return list.map(function (v) { return o1(v); }).join('');
    var ok = res.filter(function (x) { return x.ok; }), other = res.filter(function (x) { return !x.ok; });
    return (ok.length ? '<optgroup label="\u2713 Works with ' + esc(FIT.label(field)) + '">' + ok.map(function (x) { return o1(x.v, true); }).join('') + '</optgroup>' : '') +
      '<optgroup label="' + (ok.length ? 'Not on the lists for it' : 'None listed with ' + esc(FIT.label(field))) + '">' + other.map(function (x) { return o1(x.v); }).join('') + '</optgroup>';
  };
  App.prototype.tcBar = function (UB, MODNAME) {
    var self = this, s = this.s, P = this.tcParse(), unit = s.sys || s.help ? (P.unit || s.u) : s.u, DB = this.d.serialdb || {};
    var FIT = this.tcFits(P.unit && (s.sys || s.help) ? P.unit : s.u);
    var opt = function (list, cur, lab, none, field) {
      var o1 = function (v, mark) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + (mark ? '\u2713 ' : '') + esc(lab(v)) + '</option>'; };
      var head = '<option value="">' + (none || 'not known') + '</option>';
      if (!field) return head + list.map(function (v) { return o1(v); }).join('');
      var res = list.map(function (v) { var r = FIT[field](v).filter(function (x) { return x !== null; }); return { v: v, has: r.length > 0, ok: r.length > 0 && r.every(Boolean) }; });
      if (!res.some(function (x) { return x.has; })) return head + list.map(function (v) { return o1(v); }).join('');
      var ok = res.filter(function (x) { return x.ok; }), other = res.filter(function (x) { return !x.ok; });
      return head + (ok.length ? '<optgroup label="\u2713 Tested with ' + esc(FIT.label(field)) + '">' + ok.map(function (x) { return o1(x.v, true); }).join('') + '</optgroup>' : '') +
        '<optgroup label="' + (ok.length ? 'Not on the tested lists' : 'None listed with ' + esc(FIT.label(field))) + '">' + other.map(function (x) { return o1(x.v); }).join('') + '</optgroup>';
    };
    var fld = function (lab, html) { return '<label class="pmref-field"><span>' + lab + '</span>' + html + '</label>'; };
    var f = fld('Serial number', '<span class="pmref-tcserw"><input type="text" class="pmref-tcser" value="' + esc(s.tcSer || '') + '" placeholder="with or without the letters" autocomplete="off" spellcheck="false" aria-label="Serial number, with or without the letters"><button type="button" class="pmref-foldall pmref-tcgo" title="Look up this serial (or press Enter)">Look up</button></span>');
    f += fld('Unit', '<select class="pmref-usel" aria-label="Unit or module">' + (s.sys || s.help ? '<option value="" selected disabled>Choose a unit\u2026</option>' : '') + UB.map(function (p) { return '<option value="' + p[0] + '"' + (!s.sys && !s.help && p[0] === s.u ? ' selected' : '') + '>' + esc(MODNAME[p[0]] || p[1]) + '</option>'; }).join('') + '</select>');
    var pm = ['promax', 'proone', 'prosensor', 'prox', 'reco'].indexOf(unit) >= 0;
    if (pm) f += fld('Imaging Package', '<select class="pmref-tcsel" data-k="tcIp">' + opt(this.order.slice().reverse(), s.tcIp, function (v) { return self.vlabel(v) + self.vflagTag('pm', v, self.pk[v].team); }, '', 'pkg') + '</select>');
    if (unit === 'viso' && this.vi) f += fld('Viso package', '<select class="pmref-tcsel" data-k="tcVi">' + opt(this.vi.order.slice().reverse(), s.tcVi, function (v) { return self.vislabel(v) + self.vflagTag('viso', v, self.vk[v].team); }, '', 'pkg') + '</select>');
    if (this.rx) f += fld('Romexis', '<select class="pmref-tcsel" data-k="tcRx">' + opt(this.rx.order.slice().reverse(), s.tcRx, function (v) { return self.rk[v] ? self.rk[v].label : v; }, '', 'rx') + '</select>');
    var OSL = (this.d.oslife || {}).os || {}, oss = OSORDER.filter(function (k) { return OSL[k] && OSL[k].fam !== 'srv'; });
    f += fld('Operating system', '<select class="pmref-tcsel" data-k="tcOs">' + opt(oss, s.tcOs, function (k) { return OSL[k].name; }, '', 'os') + '</select>');
    var E = this.tcEff(P, unit), ML = unit === 'promax' ? PM_MODELS : unit === 'viso' ? VI_MODELS : null;
    if (ML) f += fld('Model', '<select class="pmref-tcsel" data-k="tcModel"><option value="">' + (P.guess && P.guess.length ? 'Guess: ' + esc(P.guess.map(function (x) { return x.replace(/^(ProMax|Viso) /, ''); }).join(' or ')) : 'not known') + '</option>' + ML.map(function (m) { return '<option value="' + esc(m) + '"' + (s.tcModel === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select>');
    if (unit === 'promax' || unit === 'viso') {
      var LL = unit === 'viso' ? VTS_LIST : PT_LIST;
      f += fld(unit === 'viso' ? 'Touch screen' : 'ProTouch', '<select class="pmref-tcsel" data-k="tcPt"><option value="">' + (E.ptGuess ? 'Guess: ' + esc(E.ptGuess.label) : 'not known') + '</option>' + self.tcGroup(LL.map(function (p) { return p[1]; }), s.tcPt, function (x) { return x; }, FIT, 'pt') + '</select>');
    }
    var mdl = this.tcModel(P);
    if ((unit === 'promax' && (mdl ? /3D/.test(mdl) : (is3DP(P, '') || /^3d/.test(this.htModel())))) || unit === 'viso') {
      var g = E.recoGuess;
      f += fld('Reco PC', '<select class="pmref-tcsel" data-k="tcReco"><option value="">' + (g ? 'Guess: ' + esc(g.name.replace(/^Dell (Precision |Pro Max Tower )?/, '')) + (g.alt ? ' or ' + esc(g.alt.name.replace(/^Dell (Precision |Pro Max Tower )?/, '')) : '') : 'not known') + '</option>' +
        (function () { var RM = self.tcRecoModels(unit), nm = {}; RM.forEach(function (m) { nm[m.id] = m.name; }); return self.tcGroup(RM.map(function (m) { return m.id; }), s.tcReco, function (id) { return nm[id]; }, FIT, 'reco'); })() + '</select>');
    }
    var any = s.tcSer || s.tcIp || s.tcVi || s.tcRx || s.tcOs || s.tcPt || s.tcReco || s.tcModel;
    f += '<div class="pmref-field pmref-tcbtns"><span>&nbsp;</span><div>' + (any ? '<button type="button" class="pmref-foldall pmref-tcopen" aria-expanded="' + (s.tcOpen !== false) + '">' + (s.tcOpen !== false ? 'Hide details' : 'Show details') + '</button> ' : '') + '<button type="button" class="pmref-foldall pmref-tcreset" title="Clear the unit and go back to the start page">Reset</button></div></div>';
    // one-line summary: what the bar knows, and how many flags and known issues
    var C = this.tcChecks(P, E, unit), nb = C.filter(function (c) { return c.lv === 'bad'; }).length, nw = C.filter(function (c) { return c.lv === 'warn'; }).length, KI = this.tcIssues(unit);
    var chips = [];
    if (P.x) chips.push('<b>' + esc(P.x) + '</b>');
    if (this.tcModel(P)) chips.push(esc(this.tcModel(P)) + (s.tcModel ? '' : ' <span class="pmref-muted">(guess)</span>')); else if (P.guess && P.guess.length) chips.push(esc(P.guess.join(' or '))); else if (P.unit) chips.push(esc(UNITNAME[P.unit] || P.unit));
    if (P.built) chips.push((P.built.how === 'estimate' ? 'built about ' : P.built.how === 'after' ? 'built after ' : P.built.how === 'before' ? 'built before ' : ({ s: 'shipped ', m: 'built or shipped ' })[P.built.basis] || 'built ') + esc(ymd(P.built.date)) + (P.built.how === 'range' && P.built.to && P.built.to !== P.built.date.slice(0, 7) ? '&ndash;' + esc(ymd(P.built.to + '-01')) : ''));
    if (s.tcOpen === false) {   // details hidden: the counts go on the summary line instead
      if (nb) chips.push('<span class="pmref-tcalert">!</span> ' + nb + ' problem' + (nb > 1 ? 's' : ''));
      if (nw) chips.push('<span class="pmref-tag warn">' + nw + ' to check</span>');
      if (KI) chips.push('<span class="pmref-tag">' + KI.n + ' known issue' + (KI.n === 1 ? '' : 's') + '</span>');
    }
    var head = '<div class="pmref-tcbar" role="region" aria-label="Unit details"><div class="pmref-tcfields">' + f + '</div>' + (chips.length ? '<div class="pmref-tcchips">' + chips.join(' &middot; ') + '</div>' : '');
    if (!any || s.tcOpen === false) return head + '</div>';
    return head + '<div class="pmref-tcdet" aria-live="polite">' + this.tcDetails(P, E, unit, C, KI) + '</div></div>';
  };
  App.prototype.tcDetails = function (P, E, unit, C, KI) {
    var self = this, s = this.s, DB = this.d.serialdb || {}, out = '';
    // each section starts folded (owner, 29 Dec 2026): a one-line heading with an inline badge; what the user opens stays open
    var box = function (id, h, body, cls, force) { var open = force || (s.tcSec || {})[id]; return '<details class="pmref-tcbox' + (cls ? ' ' + cls : '') + '" data-sec="' + id + '"' + (open ? ' open' : '') + '><summary class="pmref-tch">' + h + '</summary><div class="pmref-tcbody">' + body + '</div></details>'; };
    var sum = function (t) { return t ? ' <span class="pmref-tcsum">' + t + '</span>' : ''; };
    // 1. the serial
    if (P.x) {
      var rec = '';
      var pickPre = function (L) { return '<div class="pmref-tcpick">' + L.map(function (pre) { return '<button type="button" class="pmref-seg pmref-tcpre" data-ser="' + esc(pre + s.tcSer.replace(/\D/g, '').replace(/^0+/, '')) + '">' + esc(pre) + ' &middot; ' + esc(UNITNAME[PREUNIT(pre) || (DB.units[pre] || {}).u] || '') + '</button>'; }).join(' ') + '</div>'; };
      var pickUnit = '<div class="pmref-tcpick">' + ['promax', 'proone', 'viso', 'prox', 'prosensor'].map(function (u) { return '<button type="button" class="pmref-seg pmref-tcunitpick" data-u="' + u + '">' + esc(UNITNAME[u]) + '</button>'; }).join(' ') + '</div>';
      if (P.matches && !P.matches.length && P.near && P.near.length > 1) rec = '<div>This number is not inside a serial range in our records, but it is close to these. Which one is it? (Or add the letters from the label.)</div>' + pickPre(P.near);
      else if (P.matches && P.matches.length > 1) rec = '<div>This number matches more than one unit in our records. Which one?</div><div class="pmref-tcpick">' + P.matches.map(function (pre) { return '<button type="button" class="pmref-seg pmref-tcpre" data-ser="' + esc(pre + s.tcSer.replace(/\D/g, '').replace(/^0+/, '')) + '">' + esc(pre) + ' &middot; ' + esc(UNITNAME[PREUNIT(pre) || (DB.units[pre] || {}).u] || '') + '</button>'; }).join(' ') + '</div>';
      else if (P.matches && !P.matches.length) rec = '<div>This number is not in our records (they start in 2019). Add the letters from the label, or tell the app which unit it is:</div>' + pickUnit;
      else if (!P.pre) rec = '<div class="pmref-small pmref-muted">Type the serial as printed (letters first if you have them).</div>';
      else if (!DB.units) rec = '<div class="pmref-small pmref-muted">The sales records are not in this copy of the app.</div>';
      else if (P.rec && P.rec.none) rec = '<div class="pmref-small pmref-muted">No ' + esc(P.pre) + ' serials in our records.</div>';
      else if (P.rec) {
        var b = P.built, R = P.rec, rg = function (g) { return esc(P.pre + g[0]) + ' to ' + esc(P.pre + g[1]); }, mon = function (g) { return g[2] === g[3] ? esc(ymd(g[2] + '-01')) : esc(ymd(g[2] + '-01')) + ' to ' + esc(ymd(g[3] + '-01')); };
        if (P.fromDigits) rec += '<div class="pmref-small">' + (P.nearOnly ? 'The number is close to the ' + esc(P.pre) + ' serials in our records (not inside a range), so it is read as <b>' + esc(P.x) + '</b>. Check the letters on the label.' : 'The number falls in a ' + esc(P.pre) + ' serial range in our records, so it is read as <b>' + esc(P.x) + '</b>.') + '</div>';
        var BAS = { b: ['Built', 'were built'], s: ['Shipped', 'were shipped (built that month or a little before)'], m: ['Built or shipped', 'were built or shipped'] };
        if (b && b.how === 'range') { var bb = BAS[b.basis] || BAS.b; rec += '<div><b>' + bb[0] + ':</b> ' + mon(R.range) + '</div><div class="pmref-small pmref-muted">Serials ' + rg(R.range) + ' in our records (' + R.range[4] + ' units) ' + bb[1] + ' ' + (R.range[2] === R.range[3] ? 'that month' : 'in that period') + '.' + (b.basis !== 'b' ? ' Where we only have a ship date, the build was that month or earlier.' : '') + '</div>'; }
        else if (b && b.how === 'estimate') rec += '<div><b>Estimated build:</b> ' + (b.span > 548 ? 'between ' + esc(ymd(R.lo[3] + '-01')) + ' and ' + esc(ymd(R.hi[2] + '-01')) : 'about ' + esc(ymd(b.date))) + '<div class="pmref-small pmref-muted">Estimate: between the nearest serial ranges in our records, ' + rg(R.lo) + ' (built ' + mon(R.lo) + ') and ' + rg(R.hi) + ' (built ' + mon(R.hi) + ').</div></div>';
        else if (b && b.how === 'after') rec += '<div><b>Newer than our records:</b> built after ' + esc(ymd(b.date)) + '<div class="pmref-small pmref-muted">The newest ' + esc(P.pre) + ' range in our records ends at ' + esc(P.pre + R.lo[1]) + '. Records exported ' + esc((DB.export || '').slice(0, 10)) + '.</div></div>';
        else if (b && b.how === 'before') rec += '<div><b>Older than our records:</b> built before ' + esc(ymd(b.date)) + '<div class="pmref-small pmref-muted">Our ' + esc(P.pre) + ' records start in ' + esc(ymd((R.first || '') + '-01')) + '; the bulletin notes below may say more.</div></div>';
        if (R.models && R.models.length) rec += '<div class="pmref-small">Models in ' + (b && b.how === 'range' ? 'this range' : 'the nearest ranges') + ': ' + esc(R.models.join(', ')) + '.' + (P.guess && P.guess.length > 1 ? ' Pick the model above if you know it.' : '') + '</div>';
      }
      var bs = P.built ? (P.built.how === 'estimate' ? 'built about ' : P.built.how === 'after' ? 'built after ' : P.built.how === 'before' ? 'built before ' : ({ s: 'shipped ', m: 'built or shipped ' })[P.built.basis] || 'built ') + esc(ymd(P.built.date)) + (P.built.how === 'range' && P.built.to && P.built.to !== P.built.date.slice(0, 7) ? '&ndash;' + esc(ymd(P.built.to + '-01')) : '') : '';
      var pickOne = P.matches && (P.matches.length > 1 || (!P.matches.length));
      out += box('serial', 'Serial ' + esc(P.x) + (pickOne ? ' <span class="pmref-tag warn">&#9888; pick the unit</span>' : sum(bs)), rec + (P.pre ? '<details class="pmref-tcmore"><summary>From the bulletins and parts manuals</summary>' + this.serialResult('', P.x) + '</details>' : ''), '', pickOne);
    }
    // 2. compatibility
    var nb = C.filter(function (c) { return c.lv === 'bad'; }).length, nw = C.filter(function (c) { return c.lv === 'warn'; }).length;
    var cbadge = (nb ? ' <span class="pmref-tcalert" title="' + nb + ' compatibility problem' + (nb > 1 ? 's' : '') + '" aria-label="' + nb + ' compatibility problem' + (nb > 1 ? 's' : '') + '">!</span> <span class="pmref-tcbadn">' + nb + ' problem' + (nb > 1 ? 's' : '') + '</span>' : '') +
      (nw ? ' <span class="pmref-tag warn">&#9888; ' + nw + ' to check</span>' : '') + (!nb && !nw ? ' <span class="pmref-tag ok">&#10004; all listed</span>' : '');
    if (C.length) out += box('compat', 'Compatibility' + cbadge, '<ul class="pmref-tcchk">' + C.map(function (c) { return '<li class="pmref-tc-' + c.lv + '"><span class="pmref-tcico" aria-hidden="true">' + (c.lv === 'bad' ? '&#10006;' : c.lv === 'warn' ? '&#9888;' : '&#10004;') + '</span><span class="pmref-vh">' + (c.lv === 'bad' ? 'Problem: ' : c.lv === 'warn' ? 'Check: ' : 'OK: ') + '</span>' + c.t + '</li>'; }).join('') + '</ul>' +
      '<div class="pmref-small">The full tables: <a href="#" class="pmref-helpgo" data-tab="grid">Support grid</a> (versions against Romexis and operating systems).</div>', C.some(function (c) { return c.lv === 'bad'; }) ? 'pmref-tcbad' : '');
    // 3. the version: team banner, known issues with the fix, components
    var vP = unit === 'viso' ? 'viso' : s.prod === 'rx' ? 'rx' : 'pm', vv = vP === 'viso' ? s.tcVi : vP === 'rx' ? s.tcRx : s.tcIp;
    if (vv) {
      var ban = vP === 'viso' ? this.vflagBanner('viso', vv, (this.vk[vv] || {}).team) : vP === 'rx' ? this.vflagBanner('rx', vv) : this.vflagBanner('pm', vv, (this.pk[vv] || {}).team);
      if (ban) {
        var FL = vP === 'viso' ? this.vflags('viso', vv, (this.vk[vv] || {}).team) : vP === 'rx' ? this.vflags('rx', vv) : this.vflags('pm', vv, (this.pk[vv] || {}).team);
        var lv = FL.some(function (x) { return x.level === 'avoid'; }) ? 'bad' : FL.some(function (x) { return x.level === 'warn'; }) ? 'warn' : '';
        out += box('team', 'Team warning' + (lv === 'bad' ? ' <span class="pmref-tcalert">!</span>' : lv === 'warn' ? ' <span class="pmref-tag warn">&#9888;</span>' : ' <span class="pmref-tag">note</span>') + sum(esc(FL.map(function (x) { return x.title; }).join('; '))), ban);
      }
      if (KI) out += box('issues', 'Known issues in ' + KI.v + ' <span class="pmref-count">' + KI.n + '</span>', (KI.html || '<div class="pmref-small pmref-muted">No known issues or quality notifications listed for this version and unit.</div>') + (KI.later || ''));
      var comp = this.tcComponents(unit); if (comp) out += box('comp', 'Components in ' + (vP === 'viso' ? this.visolink(vv) : this.vlink(vv)), comp);
    }
    // 4. what shipped at that time
    var era = [];
    if (E.ptGuess) era.push('<li><b>' + (unit === 'viso' ? 'Touch screen' : 'ProTouch') + ' at delivery:</b> ' + (E.ptGuess.v1 ? '<span class="pmref-tag warn">&#9888; could be ProTouch 1</span> ' : '') + esc(E.ptGuess.label) + '. ' + esc(E.ptGuess.note) + ' Retrofits since then only go newer: the type label on the back of the screen is the sure way. Pick it above if you know.</li>');
    if (E.recoGuess) {
      var g = E.recoGuess, recs = (DB.reco || []).filter(function (r) { return r[2] === 'Reco PC' && P.built && r[6] <= P.built.date && r[7] >= P.built.date; });
      var cf = function (c) { return c ? ' ' + esc(c.name) + (c.order ? ' (part ' + esc(c.order) + ')' : '') : ''; };
      if (g.data) era.push('<li><b>Reco PC:</b> probably ' + esc(g.name) + (g.alt ? ', or ' + esc(g.alt.name) : '') + '. In our records, ' + g.n + (g.alt ? ' and ' + g.na : '') + ' of the ' + g.tot + ' ' + esc(g.models.join(' / ')) + ' units shipped ' + esc(g.q) + ' were paired with ' + (g.alt ? 'these' : 'it') + ' (Reco PC linked to the unit in Salesforce, or on the same site within 60 days).</li>');
      else era.push('<li><b>Reco PC:</b> probably ' + esc(g.name) + cf(g.cfg) + (g.alt ? ' or the ' + esc(g.alt.name) + cf(g.altCfg) + ' before it (built within 3 months of the ' + esc(g.name.replace(/^Dell (Precision |Pro Max Tower )?/, '')) + ' release; our Reco PCs follow the Finnish release with a lag)' : '') + '. From the Reco PC release dates in the bulletins' + (g.cfg ? '; the configuration is the one listed for ' + esc(this.tcModel(P)) : (this.tcModel(P) ? '' : '; pick the model above to see which configuration')) + '.' +
        (recs.length ? '<div class="pmref-small pmref-muted">Our records show these Reco PC models in their main shipping window then: ' + recs.map(function (r) { return esc((r[0] + ' ' + r[1]).trim()); }).join(', ') + '.</div>' : '') + '</li>');
    }
    var es = [E.ptGuess ? E.ptGuess.label : '', E.recoGuess ? E.recoGuess.name.replace(/^Dell (Precision |Pro Max Tower )?/, '') + (E.recoGuess.cfg && E.recoGuess.cfg.name ? ' ' + E.recoGuess.cfg.name : '') + (E.recoGuess.alt ? ' or ' + E.recoGuess.alt.name.replace(/^Dell (Precision |Pro Max Tower )?/, '') : '') : ''].filter(Boolean).join(' &middot; ');
    if (era.length) out += box('era', 'What shipped with it (estimates)' + sum(esc(es).replace(/&amp;middot;/g, '&middot;')), '<ul class="pmref-ul">' + era.join('') + '</ul>');
    return out || '<div class="pmref-small pmref-muted">Enter the serial number, or pick the unit and the versions on site.</div>';
  };
  App.prototype.bindTc = function () {
    var self = this, r = this.root, s = this.s;
    var bar = r.querySelector('.pmref-tcbar'); if (!bar) return;
    var setModel = function (P) {   // the model (picked or guessed) sets the How To / parts / reference filters
      var k = self.tcKey(P), m = self.tcModel(P), u = P.unit || s.u;
      if (u === 'promax' && k) { s.htmodel = s.htmodel || {}; s.htmodel.promax = k; self.store('pmref-htmodel', s.htmodel); }
      if (u === 'viso' && k) { s.model = k; s.partmodel = k; }
    };
    var apply = function (keepFocus) {   // the serial decides the unit: switch to it and to its model
      var P = self.tcParse();
      if (P.unit && P.unit !== s.u && PRODOF[P.unit]) { s.u = P.unit; s.prod = PRODOF[P.unit]; if (s.prod === 'pm') s.unit = P.unit; }
      if (P.unit) { setModel(P); s.help = false; s.sys = false; }
      self.render();
      if (keepFocus) { var i = self.root.querySelector('.pmref-tcser'); if (i) { i.focus(); var n = i.value.length; try { i.setSelectionRange(n, n); } catch (e) { /* not a text input */ } } }
    };
    var inp = bar.querySelector('.pmref-tcser'), t = null;
    if (inp) {
      inp.oninput = function () { s.tcSer = inp.value; s.tcModel = s.tcPt = s.tcReco = ''; clearTimeout(t); t = setTimeout(function () { apply(true); }, 700); };
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); s.tcSer = inp.value; apply(true); } };
    }
    var go2 = bar.querySelector('.pmref-tcgo'); if (go2) go2.onclick = function () { clearTimeout(t); if (inp) s.tcSer = inp.value; apply(true); };
    Array.prototype.forEach.call(bar.querySelectorAll('.pmref-tcunitpick'), function (b) { b.onclick = function () { var u = b.getAttribute('data-u'); s.u = u; s.prod = PRODOF[u]; if (s.prod === 'pm') s.unit = u; s.help = false; s.sys = false; self.render(); }; });
    Array.prototype.forEach.call(bar.querySelectorAll('.pmref-tcsel'), function (sel) {
      sel.onchange = function () {
        var k = sel.getAttribute('data-k'); s[k] = sel.value;
        // the version picked is also opened on the version tabs and as the "from" version of the upgrade planner
        if (k === 'tcIp' && sel.value) { s.v = sel.value; s.from = sel.value; }
        if (k === 'tcVi' && sel.value) { s.vv = sel.value; s.vfrom = sel.value; }
        if (k === 'tcRx' && sel.value) { s.rv = sel.value; s.rfrom = sel.value; }
        if (k === 'tcModel') { s.tcReco = ''; setModel(self.tcParse()); }
        if (s.tcOpen === false) s.tcOpen = true;
        self.render();
      };
    });
    Array.prototype.forEach.call(bar.querySelectorAll('.pmref-tcpre'), function (b) { b.onclick = function () { s.tcSer = b.getAttribute('data-ser'); apply(false); }; });
    Array.prototype.forEach.call(bar.querySelectorAll('details.pmref-tcbox'), function (d) { d.addEventListener('toggle', function () { s.tcSec = s.tcSec || {}; s.tcSec[d.getAttribute('data-sec')] = d.open; }); });
    var o = bar.querySelector('.pmref-tcopen'); if (o) o.onclick = function () { s.tcOpen = s.tcOpen === false; self.render(); };
    var rs = bar.querySelector('.pmref-tcreset'); if (rs) rs.onclick = function () {
      s.tcSer = s.tcIp = s.tcVi = s.tcRx = s.tcOs = s.tcPt = s.tcReco = s.tcModel = ''; s.tcOpen = true; s.partmodel = '';
      if (s.htmodel) { s.htmodel.promax = 'all'; self.store('pmref-htmodel', s.htmodel); } s.model = 'all';
      s.sys = false; s.help = true; self.render(); self.root.scrollIntoView({ behavior: 'smooth' });
    };
  };
  App.prototype.viewSymptom = function () {
    var self = this, s = this.s, L = (this.d.symptoms || {})[s.u] || [], R = this.d.ref || {}, C = (R.codes || {})[s.prod === 'pm' ? s.u : s.prod];
    var lnk = function (x) {
      return '<a href="#" class="pmref-symgo" data-it="' + esc(JSON.stringify(x.it)) + '">' + esc(x.t) + '</a>' +
        (x.note ? ' <span class="pmref-small pmref-muted">(' + esc(x.note) + ')</span>' : '') +
        (x.other ? ' <span class="pmref-tag" title="Opens the ' + esc(UNITNAME[x.other] || x.other) + ' tab">' + esc(UNITNAME[x.other] || x.other) + ' tab</span>' : '') +
        (x.boards && x.boards.length ? '<div class="pmref-small pmref-symboards"><span class="pmref-muted">Boards these codes name:</span> ' + x.boards.map(function (b) { return '<a href="#" class="pmref-symgo" data-it="' + esc(JSON.stringify(b.it)) + '">' + esc(b.t) + '</a>'; }).join(' &middot; ') + '</div>' : '');
    };
    // cards or a list of fold-open headings, the user's choice (remembered on this computer); symptoms are A-Z
    var mode = this.store('pmref-symview') === 'list' ? 'list' : 'cards';
    var card = function (y) {
      var tx = (y.title + ' ' + y.words + ' ' + y.look.map(function (x) { return x.t; }).join(' ')).toLowerCase();
      var body = '<div class="pmref-small pmref-muted">Look here, in this order:</div><ol class="pmref-htlist pmref-symlist">' + y.look.map(function (x) { return '<li>' + lnk(x) + '</li>'; }).join('') + '</ol>';
      var head = '<section class="pmref-symcard ' + (mode === 'list' ? 'pmref-symrow' : 'pmref-card') + (s.symFocus === y.id ? ' pmref-flash' : '') + '" id="sym-' + esc(y.id) + '" data-text="' + esc(tx) + '">';
      if (mode === 'cards') return head + '<h4 class="pmref-symh">' + esc(y.title) + '</h4>' + body + '</section>';
      var open = s.symFocus === y.id;
      return head + '<h4 class="pmref-symh"><button type="button" class="pmref-symtog" aria-expanded="' + open + '" aria-controls="symb-' + esc(y.id) + '"><span class="pmref-symarr" aria-hidden="true">' + (open ? '&#9662;' : '&#9656;') + '</span> ' + esc(y.title) + '</button></h4>' +
        '<div class="pmref-symbody" id="symb-' + esc(y.id) + '"' + (open ? '' : ' hidden') + '>' + body + '</div></section>';
    };
    var viewSel = '<div class="pmref-field"><span>Show as</span><div class="pmref-segs" role="group" aria-label="Show symptoms as">' + [['cards', 'Cards'], ['list', 'List']].map(function (m) {
      return '<button type="button" class="pmref-seg pmref-symview' + (m[0] === mode ? ' on' : '') + '" data-mode="' + m[0] + '" aria-pressed="' + (m[0] === mode) + '">' + m[1] + '</button>'; }).join('') + '</div></div>';
    return '<section><h3 data-fold="symintro">Something is wrong: start from what you see</h3>' +
      '<div class="pmref-small">Pick the symptom closest to what the office reports. Each one lists where to look, in order: the guides, error-code groups, boards and reference facts for this unit. The steps and facts are on the linked pages, each with its source.</div>' +
      (C ? '<div class="pmref-controls" style="margin:10px 0 4px"><label class="pmref-field"><span>Have a code?</span><input type="search" class="pmref-symcode" placeholder="Type it, e.g. ' + esc((C.rows[Math.min(5, C.rows.length - 1)] || {}).code || '') + ', then Enter" aria-label="Look up an error or help code"></label></div>' : '') +
      '<div class="pmref-controls" style="margin:4px 0 0"><label class="pmref-field"><span>Filter symptoms</span><input type="search" class="pmref-symq" placeholder="a word, e.g. dark, noise, network" aria-label="Filter the symptoms"></label>' + viewSel + '</div></section>' +
      '<div class="' + (mode === 'list' ? 'pmref-symlistv' : 'pmref-symgrid') + '">' + L.map(card).join('') + '</div>' +
      '<div class="pmref-small pmref-muted pmref-symnone" hidden>No symptom matches. Try the search box at the top: it searches every guide, code, part and manual page.</div>';
  };
  App.prototype.bindSymptom = function () {
    var self = this, r = this.root, s = this.s;
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-symgo'), function (a) {
      a.onclick = function (e) { e.preventDefault(); var it; try { it = JSON.parse(a.getAttribute('data-it')); } catch (x) { return; } if (it.k === 'ref' || it.k === 'ht') self.addRecent(it); self.goItem(it); };
    });
    var q = r.querySelector('.pmref-symq');
    var setOpen = function (sec, open) {
      var b = sec.querySelector('.pmref-symtog'), body = sec.querySelector('.pmref-symbody'); if (!b || !body) return;
      b.setAttribute('aria-expanded', open ? 'true' : 'false'); body.hidden = !open;
      var a = b.querySelector('.pmref-symarr'); if (a) a.innerHTML = open ? '&#9662;' : '&#9656;';
    };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-symtog'), function (b) {
      b.onclick = function () { setOpen(b.closest('.pmref-symcard'), b.getAttribute('aria-expanded') !== 'true'); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-symview'), function (b) {
      b.onclick = function () { self.store('pmref-symview', b.getAttribute('data-mode')); self.render(); };
    });
    if (q) q.oninput = function () {
      var t = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean), n = 0;
      Array.prototype.forEach.call(r.querySelectorAll('.pmref-symcard'), function (c) {
        var ok = t.every(function (w) { return c.getAttribute('data-text').indexOf(w) >= 0; }); c.style.display = ok ? '' : 'none'; if (ok) n++;
        setOpen(c, ok && t.length > 0);   // list view: matches open while filtering, all fold again when the box is cleared
      });
      var none = r.querySelector('.pmref-symnone'); if (none) none.hidden = n > 0;
    };
    var cq = r.querySelector('.pmref-symcode'), C = ((this.d.ref || {}).codes || {})[s.prod === 'pm' ? s.u : s.prod];
    if (cq && C) cq.onkeydown = function (e) { if (e.key === 'Enter' && cq.value.trim()) { var t = C.title || 'Error & help codes'; self.goItem({ u: s.u, tab: 'ref', k: 'ref', id: t, t: t, code: cq.value.trim() }); } };
    if (s.symFocus) { var el = r.querySelector('#sym-' + s.symFocus); s.symFocus = ''; if (el) setTimeout(function () { el.scrollIntoView({ block: 'center' }); }, 30); }
  };
  function tabTip(k, prod) {
    if (prod === 'reco') return { version: 'Reco PC models and their specifications', upgrade: 'Check whether a Reco PC model can run a given Imaging Package', matrix: 'At a glance: which Reco PC models support which Imaging Packages' }[k] || TIPS[k] || '';
    return TIPS[k] || '';
  }
  App.prototype.peekTab = function (k) {
    var self = this, s = this.s, H = this.d.howto || {}, li = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }, out = '';
    if (k === 'howto' || k === 'enduser') {
      var procs = (H.procs[s.u] || []).filter(function (p) { return k === 'enduser' ? p.user : !p.user; }), cats = {};
      procs.forEach(function (p) { cats[p.cat] = (cats[p.cat] || 0) + 1; });
      out = li(Object.keys(cats).map(function (c) { return esc(c) + ' <span class="pmref-count">' + cats[c] + '</span>'; }));
    } else if (k === 'ref' || k === 'eref') {
      var R = (k === 'ref' ? this.d.ref.units : this.d.ref.eunits) || {}, secs = (R[s.prod === 'pm' ? s.u : s.prod] || []).slice().sort(function (a, b) { return (a.t || '').localeCompare(b.t || ''); });
      out = li(secs.slice(0, 14).map(function (x) { return esc(x.t || x.title || ''); }).filter(Boolean)) + (secs.length > 14 ? '<div class="pmref-muted">and ' + (secs.length - 14) + ' more</div>' : '');
    } else if (k === 'symptom') {
      out = li(((this.d.symptoms || {})[s.u] || []).map(function (y) { return esc(y.title); }));
    } else if (k === 'parts') {
      var P = (this.d.parts || {})[s.u], c2 = {};
      if (P) P.rows.forEach(function (r) { if (r.top) c2[r.category] = (c2[r.category] || 0) + 1; });
      out = li(Object.keys(c2).map(function (c) { return esc(c) + ' <span class="pmref-count">' + c2[c] + '</span>'; }));
    } else if (k === 'qn') {
      var Q = s.prod === 'pm' ? this.d.qn : s.prod === 'viso' ? (this.vi || {}).qn : s.prod === 'rx' ? (this.rx || {}).qn : (this.rc || {}).qn;
      out = li((Q || []).slice(0, 6).map(function (q) { return '<b>' + esc(q.id || '') + '</b> ' + esc((q.title || '').slice(0, 90)); })) + ((Q || []).length > 6 ? '<div class="pmref-muted">' + Q.length + ' in all</div>' : '');
    }
    return out;
  };
  App.prototype.peekPage = function (id) {
    var self = this, x = (this.d.howto.pages || {})[id]; if (!x) return '';
    var steps = x.guide ? x.guide.blocks.filter(function (b) { return b.k === 's'; }).map(function (b) { return b.t; }) : (x.steps || []);
    var clean = function (t) { return esc(String(t).replace(/\{\{[a-z]+:[^|}]*\|([^}]*)\}\}/g, '$1').replace(/\{\{[^}]*\}\}/g, '')); };
    var tools = (x.tools || []).map(function (t) { var T = (self.d.howto.tools || {})[t]; return T ? T[1] + (T[2] ? ' (' + T[2] + ')' : '') : t; }).concat(x.xtools || []);
    var FILL = /walks a technician through|shows a technician how/;
    return (x.purpose && !FILL.test(x.purpose) ? '<p>' + esc(x.purpose) + '</p>' : '') +
      (x.only && x.only.length ? '<div><b>Applies to:</b> ' + esc(x.only.map(function (m) { return self.htModelName(m); }).join(', ')) + '</div>' : '') +
      (tools.length ? '<div><b>You\'ll need:</b> ' + esc(tools.slice(0, 6).join(' · ')) + (tools.length > 6 ? ' …' : '') + '</div>' : '') +
      (steps.length ? '<ol>' + steps.slice(0, 5).map(function (t) { return '<li>' + clean(t) + '</li>'; }).join('') + '</ol>' + (steps.length > 5 ? '<div class="pmref-muted">' + steps.length + ' steps in all' + (x.guide ? ', ' + x.guide.blocks.reduce(function (n, b) { return n + (b.figs || []).length + (b.k === 'f' ? 1 : 0); }, 0) + ' figures' : '') + '</div>' : '') : '') +
      (x.ok ? '<div class="pmref-htok"><b>Pass:</b> ' + esc(x.ok) + '</div>' : '');
  };
  App.prototype.peekProc = function (id) {
    var P = this.htProc(id), self = this; if (!P) return '';
    var F = this.htFlat(P), C = (this.d.howto.cals || {})[id];
    var list = C ? C.sections.map(function (c) { return c.title.replace(/^\d+\.\s*/, ''); }) : F.map(function (e) { return e.t || (self.d.howto.pages[e.page] || {}).title || e.page; });
    return (P.purpose && !/walks a technician through|shows a technician how/.test(P.purpose) ? '<p>' + esc(P.purpose) + '</p>' : '') + (P.applies ? '<div class="pmref-muted">' + esc(P.applies) + '</div>' : '') +
      '<ol>' + list.slice(0, 10).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' + (list.length > 10 ? '<div class="pmref-muted">' + list.length + (C ? ' sections' : ' stages') + ' in all</div>' : '');
  };
  App.prototype.peekRef = function (t) {   // render the article itself, without opening it
    var s = this.s, keep = [s.refa, s.atb, s.erefFocus, s.atlFocus], h = '';
    try { s.refa = t; s.atb = ''; s.erefFocus = null; s.atlFocus = null; h = this.viewRef(s.tab === 'eref'); } catch (e) { h = ''; }
    s.refa = keep[0]; s.atb = keep[1]; s.erefFocus = keep[2]; s.atlFocus = keep[3];
    var d = document.createElement('div'); d.innerHTML = h;
    var sec = d.querySelector('section[data-title]') || d.querySelector('section'); if (!sec) return '';
    Array.prototype.forEach.call(sec.querySelectorAll('h3, .pmref-refbar, .pmref-refmore, .pmref-atl-pick, .pmref-atl-links'), function (n) { n.remove(); });
    return '<div class="pmref-peekbody pmref-peekref">' + sec.innerHTML + '</div>';
  };
  App.prototype.bindPeek = function () {
    var self = this, r = this.root, s = this.s;
    var close = function () { var p = document.querySelector('.pmref-peek'); if (p) p.remove(); };
    if (!this._peekWired) {
      this._peekWired = true;
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
      document.addEventListener('mousedown', function (e) { var p = document.querySelector('.pmref-peek'); if (p && !p.contains(e.target)) close(); });
      window.addEventListener('scroll', close, { passive: true });
    }
    r.addEventListener('mouseover', function (e) {   // links that can be previewed say so on hover
      var a = e.target.closest && e.target.closest('a.pmref-htnav[data-pg], a.pmref-htnav[data-proc], a.pmref-refopen, .pmref-htchip');
      if (a && !a.title) a.title = 'Right-click to preview';
    });
    r.addEventListener('contextmenu', function (e) {
      if (e.shiftKey) return;   // Shift + right-click keeps the browser's own menu
      var el = e.target.closest('.pmref-tab[data-tab], .pmref-mtab, a.pmref-htnav[data-pg], a.pmref-htnav[data-proc], a.pmref-refopen, .pmref-htchip');
      if (!el || !r.contains(el)) return;
      var title = '', body = '', open = function () { el.click(); };
      if (el.classList.contains('pmref-tab')) { var k = el.getAttribute('data-tab'); title = el.textContent; body = '<p>' + esc(tabTip(k, s.prod)) + '</p>' + self.peekTab(k); }
      else if (el.classList.contains('pmref-mtab')) {
        title = el.getAttribute('data-grp'); var NOH = function (t) { return t.replace(/ \(right-click to preview\)$/, ''); }; body = '<p>' + esc(NOH(el.title)) + '</p><ul>' + Array.prototype.map.call(r.querySelectorAll('.pmref-subtabs[aria-label="' + title + '"] .pmref-tab'), function (b) { return '<li><b>' + esc(b.textContent) + '</b>: ' + esc(NOH(b.title)) + '</li>'; }).join('') + '</ul>';
      }
      else if (el.getAttribute('data-pg')) { var x = self.d.howto.pages[el.getAttribute('data-pg')]; title = x ? x.title : el.textContent; body = self.peekPage(el.getAttribute('data-pg')); }
      else if (el.getAttribute('data-proc')) { var P = self.htProc(el.getAttribute('data-proc')); title = P ? P.title : el.textContent; body = self.peekProc(el.getAttribute('data-proc')); }
      else if (el.classList.contains('pmref-refopen')) { title = el.getAttribute('data-t'); body = self.peekRef(title); }
      else if (el.classList.contains('pmref-htchip')) {
        var sec = r.querySelector('section[data-chip="' + el.getAttribute('data-chip').replace(/"/g, '\\"') + '"]'); title = el.textContent.replace(/\s*\d+\s*$/, '');
        body = sec ? '<ul>' + Array.prototype.slice.call(sec.querySelectorAll('.pmref-htcard .pmref-httitle a, .pmref-htitem a.pmref-htnav, .pmref-htcard a.pmref-htnav')).slice(0, 14).map(function (a) { return '<li>' + esc(a.textContent) + '</li>'; }).join('') + '</ul>' : '';
      }
      if (!body) return;
      e.preventDefault(); close();
      var p = document.createElement('div'); p.className = 'pmref-peek'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Preview: ' + title);
      p.innerHTML = '<div class="pmref-peekh"><b>' + esc(title) + '</b><span class="pmref-muted pmref-small">Preview</span></div><div class="pmref-peekbody">' + body + '</div>' +
        '<div class="pmref-peekf"><button type="button" class="pmref-peekopen">Open</button><button type="button" class="pmref-peekclose">Close</button><span class="pmref-small pmref-muted">Esc closes &middot; Shift + right-click for the browser menu</span></div>';
      (r.querySelector('.pmref') || r).appendChild(p);   // inside .pmref so it gets the theme; .pmref is zoomed, so positions are divided by the zoom
      var z = self.zoom || 1, W = Math.min(520, window.innerWidth - 24), x0 = Math.min(e.clientX + 8, window.innerWidth - W - 12), y0 = e.clientY + 8;
      p.style.width = (W / z) + 'px'; p.style.left = (x0 / z) + 'px'; p.style.top = (y0 / z) + 'px';
      var hgt = p.getBoundingClientRect().height; if (y0 + hgt > window.innerHeight - 8) p.style.top = (Math.max(8, window.innerHeight - hgt - 8) / z) + 'px';
      p.querySelector('.pmref-peekopen').onclick = function () { close(); open(); };
      p.querySelector('.pmref-peekclose').onclick = close;
      p.querySelector('.pmref-peekopen').focus();
    });
  };

  // ================================================================ Manual library: every manual for the selected unit, opened in the viewer
  var MANUNIT = {
    promax: /^(pm_|um_pm|um_pc$|dt$|b_px)/, proone: /^(po_|um_po$|b_po)/, prosensor: /^ps_/, prox: /^px_/, viso: /^(vi_|um_vi|isuv$)/, rx: /^(rx_|um_rx$)/, reco: /^rx_tm$/
  };
  var MANSHARED = { promax: ['tg', 'isu', 'didapi'], proone: ['tg', 'isu', 'didapi'], prosensor: ['isu', 'didapi'], prox: ['isu', 'didapi'], viso: ['didapi'], rx: [], reco: [] };
  var MANKIND = function (k, label) {
    var l = label.toLowerCase();
    if (/^b_/.test(k)) return 'Hardware notices';
    if (/wiring/.test(l)) return 'Wiring diagrams';
    if (/spare parts manual/.test(l)) return 'Spare parts';
    if (/device tool|qa tests/.test(l)) return 'Calibration & QA';
    if (/user'?s manual/.test(l)) return 'User\'s manuals';
    if (/technical manual/.test(l) && !/didapi|updater/.test(l)) return 'Technical manuals';
    if (/install|retrofit|kit|spare part instructions/.test(l)) return 'Installation & retrofits';
    return 'Software & tools';
  };
  var MANORDER = ['Technical manuals', 'Installation & retrofits', 'Calibration & QA', 'User\'s manuals', 'Spare parts', 'Wiring diagrams', 'Software & tools', 'Hardware notices'];
  App.prototype.viewManuals = function () {
    var self = this, s = this.s, D = this.d.ref.docs, rx = MANUNIT[s.u] || /^$/, shared = MANSHARED[s.u] || [], rows = [];
    Object.keys(D).forEach(function (k) {
      if (!rx.test(k) && shared.indexOf(k) < 0) return;
      var x = D[k], m = /\((\d{6,9})\)\s*$/.exec(x.label || '');
      rows.push({ kind: MANKIND(k, x.label || ''), label: (x.label || x.file).replace(/\s*\(\d{6,9}\)\s*$/, ''), no: m ? m[1] : (/^b_/.test(k) ? (x.label || '').split(' ')[0] : ''), open: self.docLink('Open', x.file, x.media, 1, null), shared: shared.indexOf(k) >= 0 });
    });
    var P = (this.d.parts || {})[s.u];
    if (P && P.pdf && !Object.keys(D).some(function (k) { return D[k].file === P.pdf && (rx.test(k) || shared.indexOf(k) >= 0); })) { var m2 = /(\d{8})/.exec(P.source || ''); rows.push({ kind: 'Spare parts', label: (P.source || 'Spare parts manual').replace(/^Planmeca /, '').replace(/\s*\d{8}.*$/, ''), no: m2 ? m2[1] : '', open: this.docLink('Open', P.pdf, P.media || null, 1, null) }); }
    if (!rows.length) return '<section><p class="pmref-muted">No manuals in the app for this unit yet.</p></section>';
    var q = (s.manq || '').toLowerCase();
    var h = '<section><h3 data-fold="manuals">Manual library <span class="pmref-count">' + rows.length + '</span></h3>' +
      '<div class="pmref-small pmref-muted">Every manual the app uses for this unit. "Open" shows it in the viewer from page 1; the rest of the app links straight to the right page. Missing one? System &rsaquo; Manual check says which download holds it.</div>' +
      '<div class="pmref-parts-bar"><input type="search" class="pmref-manq" placeholder="Filter by name or document number" value="' + esc(s.manq || '') + '"></div>';
    MANORDER.forEach(function (kind) {
      var rs = rows.filter(function (r) { return r.kind === kind; }).sort(function (a, b) { return a.label.localeCompare(b.label); });
      if (!rs.length) return;
      h += '<div class="pmref-mangrp"><h4>' + esc(kind) + ' <span class="pmref-count">' + rs.length + '</span></h4><table class="pmref-kv pmref-mantbl"><tbody>' + rs.map(function (r) {
        var txt = (r.label + ' ' + r.no + ' ' + kind).toLowerCase();
        return '<tr class="pmref-manrow" data-text="' + esc(txt) + '"' + (q && txt.indexOf(q) < 0 ? ' style="display:none"' : '') + '><td>' + esc(r.label) + (r.shared ? ' <span class="pmref-muted pmref-small">(shared by several units)</span>' : '') + '</td><td class="pmref-manno">' + esc(r.no) + '</td><td class="pmref-manopen">' + r.open + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    });
    return h + '</section>';
  };
  App.prototype.bindManuals = function () {
    var r = this.root, s = this.s, q = r.querySelector('.pmref-manq'); if (!q) return;
    q.oninput = function () {
      var t = q.value.toLowerCase().trim(); s.manq = q.value;
      Array.prototype.forEach.call(r.querySelectorAll('.pmref-manrow'), function (tr) { tr.style.display = !t || tr.getAttribute('data-text').indexOf(t) >= 0 ? '' : 'none'; });
      Array.prototype.forEach.call(r.querySelectorAll('.pmref-mangrp'), function (g) { g.style.display = g.querySelector('.pmref-manrow:not([style*="none"])') ? '' : 'none'; });
    };
    q.oninput();
  };
  // ================================================================ Support grid: packages against Romexis versions and operating systems
  var OSFAM = function (n) {
    var t = String(n || '').toLowerCase(), m = /^(?:windows )?server (\d{4})( r2)?/.exec(t);
    if (m) return 'srv' + m[1] + (m[2] ? 'r2' : '');
    if (/^(windows )?7/.test(t)) return 'win7'; if (/^(windows )?8/.test(t)) return 'win81'; if (/^(windows )?10/.test(t)) return 'win10'; if (/^(windows )?11/.test(t)) return 'win11';
    var MAC = ['mavericks', 'yosemite', 'el capitan', 'sierra', 'high sierra', 'mojave', 'catalina', 'big sur', 'monterey', 'ventura', 'sonoma', 'sequoia', 'tahoe', 'golden gate'];
    var hit = null; MAC.forEach(function (c) { if (t.indexOf(c) === 0 && (!hit || c.length > hit.length)) hit = c; });
    return hit ? hit.replace(/ /g, '') : null;
  };
  var OSORDER = ['win11', 'win10', 'win81', 'win7', 'goldengate', 'tahoe', 'sequoia', 'sonoma', 'ventura', 'monterey', 'bigsur', 'catalina', 'mojave', 'highsierra', 'sierra', 'elcapitan', 'yosemite', 'mavericks',
    'srv2025', 'srv2022', 'srv2019', 'srv2016', 'srv2012r2', 'srv2012', 'srv2008r2', 'srv2008'];
  var fmtD = function (d) { if (!d) return ''; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d); if (!m) return d; return +m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1]; };
  App.prototype.osStatus = function (o) { // the practice-facing line: "HIPAA compliant" = the vendor still ships security updates
    var L = this.d.oslife || {}, today = (L.today || new Date().toISOString().slice(0, 10));
    var ended = o.sec_end && o.sec_end <= today;
    return { ok: !ended, html: ended ? '<span class="pmref-tag bad">No</span> security updates ended ' + esc(fmtD(o.sec_end)) : '<span class="pmref-tag ok">Yes</span>' + (o.sec_end ? ' security updates until ' + esc(fmtD(o.sec_end)) : ' still getting security updates') };
  };
  App.prototype.gridRows = function () {
    var s = this.s, self = this, rows = [];
    var fams = function (L) { var o = {}; (L || []).forEach(function (n) { var f = OSFAM(n); if (f) o[f] = 1; }); return o; };
    var set = function (L) { var o = {}; (L || []).forEach(function (n) { o[String(n).trim()] = 1; }); return o; };
    if (s.prod === 'pm') this.order.slice().reverse().forEach(function (v) {
      var p = self.pk[v]; if (p.sheet_only) return;
      rows.push({ v: v, label: self.vlabel(v), b: p.bulletin, avoid: p.team && p.team.avoid, rx: set(p.romexis), rxOwn: set(p.romexis_own || p.romexis), os: fams((p.windows || []).concat(p.macos || [])), osOwn: fams((p.windows_own || p.windows || []).concat(p.macos_own || p.macos || [])) });
    });
    else if (s.prod === 'viso') this.vi.order.slice().reverse().forEach(function (v) {
      var p = self.vk[v]; if (p.sheet_only) return;
      rows.push({ v: v, label: self.vislabel(v), b: p.bulletin, avoid: p.team && p.team.avoid, rx: set(p.romexis), rxOwn: set(p.rx_from_viso || p.romexis), os: fams((p.windows || []).concat(p.macos || [])), osOwn: fams((p.windows || []).concat(p.macos || [])) });
    });
    else if (s.prod === 'rx') this.rx.order.slice().reverse().forEach(function (v) {
      var r = self.rk[v], T = r.team_os || {};
      rows.push({ v: v, label: r.label || v, b: r.bulletin, os: fams((r.windows || []).concat(r.macos || [])), osOwn: fams((r.windows || []).concat(r.macos || [])), srv: fams(T.server || []), srvNote: (T.server || []).filter(function (x) { return / - /.test(x); }) });
    });
    return rows;
  };
  App.prototype.viewGrid = function () {
    var self = this, s = this.s, L = (this.d.oslife || {}).os || {}, rows = this.gridRows();
    if (s.osp && L[s.osp]) return this.viewOS(s.osp, rows);
    var kinds = s.prod === 'rx' ? [['os', 'Operating systems (workstations)'], ['srv', 'Windows Server (Romexis server)']] : [['rx', 'Romexis versions'], ['os', 'Operating systems']];
    if (!kinds.some(function (k) { return k[0] === s.gridk; })) s.gridk = kinds[0][0];
    var K = s.gridk, cols = [];
    if (K === 'rx') { var seen = {}; rows.forEach(function (r) { Object.keys(r.rx).forEach(function (v) { seen[v] = 1; }); }); cols = Object.keys(seen).sort(function (a, b) { var ia = self.ridx && self.ridx[a] != null ? self.ridx[a] : -1, ib = self.ridx && self.ridx[b] != null ? self.ridx[b] : -1; return ib - ia || b.localeCompare(a, undefined, { numeric: true }); }); }
    else { var f = {}; rows.forEach(function (r) { Object.keys(K === 'srv' ? r.srv : r.os).forEach(function (k) { f[k] = 1; }); }); cols = OSORDER.filter(function (k) { return f[k]; }); }
    var rowLink = function (r) { return '<a href="#" class="pmref-gridrow" data-v="' + esc(r.v) + '" title="Open ' + esc(r.b) + '">' + esc(r.label) + '</a> <span class="pmref-muted pmref-small">' + esc(r.b) + '</span>' + (r.avoid ? ' <span class="pmref-tag bad">Do not use</span>' : ''); };
    var head = function (c) {
      if (K === 'rx') return '<th class="pmref-gridcol"><a href="#" class="pmref-gridrx" data-rv="' + esc(c) + '" title="Open the Romexis ' + esc(c) + ' bulletin">' + esc(c) + '</a></th>';
      var o = L[c] || { name: c };
      var ok = self.osStatus(o).ok;
      return '<th class="pmref-gridcol' + (ok ? '' : ' pmref-gridold') + '"><a href="#" class="pmref-gridos" data-os="' + c + '" title="' + esc(o.name) + (ok ? '' : ': security updates ended') + '">' + esc(o.name.replace(/^macOS /, '').replace(/^Windows Server /, 'Server ').replace(/ \([\d.]+\)$/, '')) + '</a>' + (ok ? '' : '<div class="pmref-gridold-t">ended</div>') + '</th>';
    };
    var cell = function (r, c) {
      var on = K === 'rx' ? r.rx[c] : K === 'srv' ? r.srv[c] : r.os[c], own = K === 'rx' ? r.rxOwn[c] : K === 'srv' ? true : r.osOwn[c];
      if (!on) return '<td class="pmref-gridc"></td>';
      return '<td class="pmref-gridc ' + (own ? 'pmref-grid-own' : 'pmref-grid-rx') + '" title="' + (K === 'srv' ? 'Team matrix' : own ? 'Listed in this ' + (s.prod === 'rx' ? 'Romexis' : 'package') + ' bulletin' : 'Listed in the Romexis bulletin only') + '">' + (own ? '●' : '○') + '</td>';
    };
    var lead = s.prod === 'pm' ? 'Imaging Package' : s.prod === 'viso' ? 'Viso package' : 'Romexis';
    var key = K === 'srv' ? '<span class="pmref-grid-own">●</span> listed in the team matrix. Planmeca\'s bulletins only say server editions are supported for the Romexis server; no Didapi / capture software on a server (team practice: TWAIN isn\'t available there by default).'
      : '<span class="pmref-grid-own">●</span> listed in the ' + lead + ' bulletin' + (s.prod === 'rx' ? '' : ' &nbsp; <span class="pmref-grid-rx">○</span> listed only in a Romexis bulletin') + (K === 'os' ? ' &nbsp; <span class="pmref-gridold-t">ended</span> = no more security updates from Microsoft / Apple (not HIPAA compliant)' : '');
    var h = '<section><h3 data-fold="grid">Support grid: ' + esc(lead) + ' against ' + esc((kinds.filter(function (k) { return k[0] === K; })[0] || [])[1].toLowerCase()) + '</h3>' +
      '<div class="pmref-segs pmref-gridk">' + kinds.map(function (k) { return '<button type="button" class="pmref-seg' + (k[0] === K ? ' on' : '') + '" data-gridk="' + k[0] + '">' + esc(k[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="pmref-small pmref-muted" style="margin:6px 0">' + key + ' Click a version for its bulletin' + (K === 'rx' ? ', a Romexis version for its bulletin' : ', an operating system for its release and security-update dates') + '. Newest first.</div>' +
      '<div class="pmref-gridwrap"><table class="pmref-sgrid"><thead><tr><th class="pmref-gridcorner">' + esc(lead) + '</th>' + cols.map(head).join('') + '</tr></thead><tbody>' +
      rows.filter(function (r) { return K !== 'srv' || Object.keys(r.srv).length; }).map(function (r) { return '<tr><th>' + rowLink(r) + '</th>' + cols.map(function (c) { return cell(r, c); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    if (K === 'srv') { var notes = []; rows.forEach(function (r) { r.srvNote.forEach(function (n) { if (notes.indexOf(n) < 0) notes.push(n); }); }); if (notes.length) h += '<div class="pmref-small" style="margin-top:6px"><b>Team notes:</b> ' + notes.map(esc).join('; ') + '</div>'; }
    return h + '</section>';
  };
  App.prototype.viewOS = function (k, rows) {
    var self = this, s = this.s, LL = this.d.oslife || {}, o = LL.os[k], st = this.osStatus(o);
    var lists = rows.filter(function (r) { return (o.fam === 'srv' ? r.srv : r.os)[k]; });
    var unitName = s.prod === 'pm' ? 'Imaging Packages' : s.prod === 'viso' ? 'Viso packages' : 'Romexis releases';
    var h = '<div class="pmref-refbar"><a href="#" class="pmref-gridback">&larr; Support grid</a></div>' +
      '<section><h3 data-fold="os-' + k + '">' + esc(o.name) + '</h3><table class="pmref-kv">' +
      '<tr><th>Released</th><td>' + esc(fmtD(o.released)) + '</td></tr>' +
      '<tr><th>HIPAA compliant</th><td>' + st.html + '<div class="pmref-small pmref-muted">Shorthand the team uses with practices: an operating system that no longer gets security updates from its vendor isn\'t HIPAA compliant. HIPAA doesn\'t certify operating systems; the Security Rule expects practices to manage this risk.</div></td></tr>' +
      (o.esu ? '<tr><th>Paid extended updates</th><td>Extended Security Updates until ' + esc(fmtD(o.esu)) + '</td></tr>' : '') +
      (o.fam === 'srv' ? '<tr><th>Use</th><td>Romexis server only. No Didapi / capture software on a server (team practice: TWAIN isn\'t available there by default).</td></tr>' : '') +
      '</table>' + (o.note ? '<p>' + esc(o.note) + '</p>' : '') + (o.fam === 'mac' ? '<p class="pmref-small pmref-muted">' + esc(LL.macnote || '') + '</p>' : '') +
      (o.versions ? '<h4>Versions (' + esc(o.vnote || '') + ')</h4><table class="pmref-kv pmref-reftbl"><tr><th>Version</th><th>Released</th><th>Security updates until</th></tr>' + o.versions.map(function (v) { var ok = !(v[2] <= new Date().toISOString().slice(0, 10)); return '<tr><td><b>' + esc(v[0]) + '</b></td><td>' + esc(fmtD(v[1])) + '</td><td>' + (ok ? '' : '<span class="pmref-tag bad">ended</span> ') + esc(fmtD(v[2])) + '</td></tr>'; }).join('') + '</table>' : '') +
      '<h4>' + esc(unitName) + ' that list it (' + lists.length + ')</h4>' + (lists.length ? '<div class="pmref-oslist">' + lists.map(function (r) { return '<a href="#" class="pmref-gridrow" data-v="' + esc(r.v) + '">' + esc(r.label) + '</a>'; }).join(' &middot; ') + '</div>' : '<p class="pmref-muted">None in this dataset.</p>') +
      '<div class="pmref-small pmref-muted" style="margin-top:10px">Sources: ' + (o.src || []).map(function (x) { return '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener" class="pmref-ext">' + esc(x[0]) + ' ↗</a>'; }).join(' &middot; ') + ' (checked ' + esc(fmtD(LL.checked)) + ').</div></section>';
    return h;
  };
  App.prototype.bindGrid = function () {
    var self = this, r = this.root, s = this.s, each = function (sel, fn) { Array.prototype.forEach.call(r.querySelectorAll(sel), fn); };
    var top = function () { self.render(); self.root.scrollIntoView({ behavior: 'auto' }); };
    each('.pmref-seg[data-gridk]', function (b) { b.onclick = function () { s.gridk = b.getAttribute('data-gridk'); self.render(); }; });
    each('.pmref-gridos', function (a) { a.onclick = function (e) { e.preventDefault(); s.osp = a.getAttribute('data-os'); top(); }; });
    each('.pmref-gridback', function (a) { a.onclick = function (e) { e.preventDefault(); s.osp = ''; top(); }; });
    each('.pmref-gridrow', function (a) { a.onclick = function (e) { e.preventDefault(); var v = a.getAttribute('data-v'); s.osp = ''; if (s.prod === 'pm') s.v = v; else if (s.prod === 'viso') s.vv = v; else s.rv = v; s.tab = 'version'; top(); }; });
    each('.pmref-gridrx', function (a) { a.onclick = function (e) { e.preventDefault(); var v = a.getAttribute('data-rv'); if (self.rk && self.rk[v]) { s.u = 'rx'; s.prod = 'rx'; s.rv = v; s.tab = 'version'; s.osp = ''; top(); } }; });
  };
  // ================================================================ accessibility, unit-wide search, breadcrumb, favourites / recent
  var GUCAT = { 'For the office': 1, 'Quality checks': 1, 'Cleaning & care': 1, 'Romexis quick reference': 1 };
  App.prototype.applyA11y = function () {
    var de = document.documentElement;
    try { if (this.cb) de.setAttribute('data-pmcb', '1'); else de.removeAttribute('data-pmcb'); de.style.setProperty('--pm-zoom', String(this.zoom)); } catch (e) { /* preview */ }
    if (this.prismTheme) this.prismTheme();
  };
  App.prototype.store = function (k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } return v; };
  App.prototype.curItem = function () { // the How To / End user step page or procedure being shown, if any
    var s = this.s, H = this.d.howto || {};
    if (['howto', 'enduser'].indexOf(s.tab) < 0 || s.htKey !== s.u + s.tab) return null;
    if (s.htpg && H.pages[s.htpg]) return { u: s.u, tab: s.tab, k: 'ht', id: 'pg:' + s.htpg, t: H.pages[s.htpg].title };
    var p = s.htp && this.htProc(s.htp); if (p) return { u: s.u, tab: s.tab, k: 'ht', id: 'p:' + s.htp, t: p.title };
    return null;
  };
  App.prototype.isFav = function (it) { return (this.store('pmref-favs') || []).some(function (f) { return f.u === it.u && f.tab === it.tab && f.id === it.id; }); };
  App.prototype.toggleFav = function (it) {
    var F = this.store('pmref-favs') || [], i = -1;
    F.forEach(function (f, j) { if (f.u === it.u && f.tab === it.tab && f.id === it.id) i = j; });
    if (i >= 0) F.splice(i, 1); else F.push(it);
    F.sort(function (a, b) { return a.t.localeCompare(b.t); });
    this.store('pmref-favs', F);
  };
  App.prototype.addRecent = function (it) {
    var R = (this.store('pmref-recent') || []).filter(function (f) { return !(f.u === it.u && f.tab === it.tab && f.id === it.id); });
    R.unshift(it); this.store('pmref-recent', R.slice(0, 40));
  };
  App.prototype.goItem = function (it) { // open a favourite / recent / search hit
    var s = this.s;
    if (it.u && it.u !== s.u && PRODOF[it.u]) { s.u = it.u; s.prod = PRODOF[it.u]; if (s.prod === 'pm') s.unit = it.u; }
    s.tab = it.tab;
    if (it.k === 'ht') {
      s.htKey = s.u + it.tab; s.hts = []; s.htctx = null;
      if (it.id.indexOf('pg:') === 0) { s.htp = ''; s.htpg = it.id.slice(3); } else { s.htpg = ''; s.htp = it.id.slice(2); }
    } else if (it.k === 'ref') {
      s.erefFocus = it.id; if (it.code != null) { s.codeq = it.code; s.codecat = ''; s.codeKey = s.prod === 'pm' ? s.u : s.prod; } if (it.board) s.atlFocus = it.board;
      if (it.cat != null && it.code == null) { s.codeq = ''; s.codecat = it.cat; s.codeKey = s.prod === 'pm' ? s.u : s.prod; }   // a code group (By symptom)
    }
    else if (it.k === 'sym') { s.symFocus = it.id; }
    else if (it.k === 'part') { s.partq = it.id; s.partcat = ''; s.partarea = ''; s.partmodel = ''; s.partnip = true; }
    else if (it.k === 'ver') { if (it.vk === 'v') s.v = it.v; else if (it.vk === 'vv') s.vv = it.v; else s.rv = it.v; s.vfind = (it.q || '').slice(0, 60).toLowerCase(); }
    else if (it.k === 'hist') { s.histq = (it.q || '').slice(0, 50); }
    this.s.gq = ''; this.render();
    if (it.k !== 'ref') try { this.root.scrollIntoView({ behavior: 'auto' }); } catch (e) { /* preview */ }
  };
  App.prototype.extrasHtml = function (tabs, part) {
    var self = this, s = this.s, ul = (UBTN.filter(function (p) { return p[0] === s.u; })[0] || [s.u, s.u])[1];
    var tl = (tabs.filter(function (t) { return t[0] === s.tab; })[0] || [s.tab, s.tab])[1], cur = this.curItem();
    var chip = function (f, star) { return '<a href="#" class="pmref-xchip" data-it="' + esc(JSON.stringify(f)) + '" title="' + esc(f.tl || '') + '">' + (star ? '&#9733; ' : '') + esc(f.t) + '</a>'; };
    var tlab = function (t) { return (tabs.filter(function (x) { return x[0] === t; })[0] || [t, t])[1]; };
    var favs = (this.store('pmref-favs') || []).filter(function (f) { return f.u === s.u; }).map(function (f) { f.tl = tlab(f.tab); return f; });
    var rec = (this.store('pmref-recent') || []).filter(function (f) { return f.u === s.u && !(cur && f.id === cur.id && f.tab === cur.tab) && !favs.some(function (g) { return g.id === f.id && g.tab === f.tab; }); }).slice(0, 6).map(function (f) { f.tl = tlab(f.tab); return f; });
    if (part === 'search') {
      var sc = s.gscope || 'unit', ph = sc === 'all' ? 'Search all units and every document' : sc === 'tab' ? 'Search ' + tl + ' (' + ul + ')' : 'Search everything for ' + ul;
      return '<div class="pmref-xbar pmref-xbar-top"><div class="pmref-xsearch"><div class="pmref-gsrow"><select class="pmref-gscope" aria-label="Where to search" title="Where to search">' +
        [['tab', 'This tab: ' + tl], ['unit', ul + ': everything'], ['all', 'All units']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === sc ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') +
        '</select><input type="search" class="pmref-gsearch" placeholder="' + esc(ph) + '  (press /)" value="' + esc(s.gq || '') + '" aria-label="' + esc(ph) + '"></div><div class="pmref-gres" hidden></div></div></div>';
    }
    return '<div class="pmref-xbar">' +

      '<div class="pmref-hnav"><button type="button" class="pmref-hback" title="Back" aria-label="Back">&larr;</button><details class="pmref-hlist"><summary title="Recent pages" aria-label="Recent pages">&#9662;</summary><div class="pmref-hlistpop"><div class="pmref-small pmref-muted">Recent pages</div><ol></ol></div></details><button type="button" class="pmref-hfwd" title="Forward" aria-label="Forward">&rarr;</button></div>' +
      '<div class="pmref-crumb" aria-label="You are here">' + esc(ul) + ' &rsaquo; ' + esc(tl) + (cur ? ' &rsaquo; <b>' + esc(cur.t) + '</b> <button type="button" class="pmref-favbtn' + (this.isFav(cur) ? ' on' : '') + '" data-it="' + esc(JSON.stringify(cur)) + '" aria-pressed="' + (this.isFav(cur) ? 'true' : 'false') + '" title="Favourite">' + (this.isFav(cur) ? '&#9733; Favourite' : '&#9734; Add to favourites') + '</button>' : '') + '</div>' +
      (this.store('pmref-starthint') ? '' : '<div class="pmref-peekhint pmref-starthint" role="note"><span aria-hidden="true">\u2605</span> New to PURA? <a href="#" class="pmref-gohelp">Start here</a>: where everything is, in two minutes. <button type="button" class="pmref-starthint-x" title="Hide this tip">Got it</button></div>') +
      (this.store('pmref-peekhint') ? '' : '<div class="pmref-peekhint" role="note"><span aria-hidden="true">\u24D8</span> Tip: right-click a tab, guide, procedure or article to preview it without opening it. <button type="button" class="pmref-peekhint-x" title="Hide this tip">Got it</button></div>') +
      (favs.length || rec.length ? '<div class="pmref-xchips">' + (favs.length ? '<span class="pmref-xlab">Favourites</span>' + favs.map(function (f) { return chip(f, true); }).join('') : '') +
        (rec.length ? '<span class="pmref-xlab">Recent</span>' + rec.map(function (f) { return chip(f); }).join('') : '') + '</div>' : '') +
      '</div>';
  };
  var TLAB = { symptom: 'By symptom', version: 'Version lookup', history: 'Issue history', qn: 'Quality notices', hardware: 'Hardware & serials', parts: 'Spare parts', ref: 'Reference', howto: 'How To', enduser: 'End user steps', eref: 'End user reference', docs: 'Inside the documents' };
  App.prototype.gIndex = function () { return this.gIndexFor(this.s.u); };
  App.prototype.gIndexFor = function (u) { // every searchable thing for one unit, built once per unit
    var self = this, prod = PRODOF[u], key = prod === 'pm' ? u : prod;
    this._gidx = this._gidx || {}; if (this._gidx[u]) return this._gidx[u];
    var D = this.d, H = D.howto || {}, PG = H.pages || {}, R = D.ref || {}, P = (D.parts || {})[u], out = [];
    var add = function (tab, t, sub, x, it, k) { it.u = u; out.push({ u: u, tab: tab, t: t, sub: sub, x: (t + ' ' + (sub || '') + ' ' + (x || '')).toLowerCase(), it: it, key: k || (u + '|' + tab + '|' + t) }); };
    var txt = function (o) { var a = []; (function walk(v) { if (v == null) return; if (typeof v === 'string') a.push(v); else if (typeof v === 'number') a.push(String(v)); else if (Array.isArray(v)) v.forEach(walk); else if (typeof v === 'object') Object.keys(v).forEach(function (k) { if (k !== 'd' && k !== 'p' && k !== 'kind') walk(v[k]); }); })(o); return a.join(' '); };
    var short = function (t, n) { t = String(t || ''); return t.length > (n || 110) ? t.slice(0, (n || 110) - 1).replace(/\s+\S*$/, '') + '…' : t; };
    var seenPg = {};
    // sub-articles (p.parent): the main procedure is also found by their words, and they rank below it (gSearch, e.par)
    var UP = (H.procs || {})[u] || [], PT = {}, stx = function (p) { return (p.stages || []).map(function (id) { var g = PG[typeof id === 'string' ? id : (id && (id.page || id.id))]; return g ? g.title : ''; }).join(' '); };
    UP.forEach(function (p) { PT[p.id] = p; });
    var kidTx = {}, pgPar = {}, pgMain = {};
    UP.forEach(function (p) {
      var ids = self.htFlat(p).map(function (e) { return e.page; });
      if (p.parent && PT[p.parent]) { kidTx[p.parent] = (kidTx[p.parent] || '') + ' ' + p.title + ' ' + (p.applies || '') + ' ' + stx(p); ids.forEach(function (i) { pgPar[i] = pgPar[i] || p.parent; }); }
      else ids.forEach(function (i) { pgMain[i] = 1; });
    });
    UP.forEach(function (p) {
      var tab = GUCAT[p.cat] ? 'enduser' : 'howto', par = p.parent && PT[p.parent];
      add(tab, p.title, par ? 'Part of: ' + par.title : p.cat, [p.applies, p.purpose, stx(p), kidTx[p.id] || ''].join(' '), { tab: tab, k: 'ht', id: 'p:' + p.id, t: p.title });
      if (par) out[out.length - 1].par = 'p:' + par.id;
    });
    Object.keys(PG).forEach(function (id) {
      var g = PG[id]; if (!g.unit || g.unit !== u) return; if (seenPg[id]) return; seenPg[id] = 1;
      add('howto', (g.area && g.kind !== 'cal' ? g.area + ': ' : '') + g.title, g.where || g.kind || '', txt([g.summary, g.steps, g.tools, g.note, g.guide ? g.guide.blocks.map(function (b) { return [b.t || '', (b.subs || []).map(function (q) { return q[0]; }).join(' '), (b.more || []).join(' ')].join(' '); }).join(' ') : '']), { tab: 'howto', k: 'ht', id: 'pg:' + id, t: g.title });
      if (pgPar[id] && !pgMain[id]) out[out.length - 1].par = 'p:' + pgPar[id];   // a page only a sub-article uses ranks below the main procedure too
    });
    ((D.symptoms || {})[u] || []).forEach(function (y) {   // By symptom: found by the office's own words
      add('symptom', y.title, 'By symptom', y.words + ' ' + y.look.map(function (x) { return x.t; }).join(' '), { tab: 'symptom', k: 'sym', id: y.id, t: y.title });
    });
    ((R.units || {})[key] || []).forEach(function (c) {
      if (c.kind === 'atlas') {
        add('ref', c.t, 'Reference', '', { tab: 'ref', k: 'ref', id: c.t, t: c.t });
        ((c.versions || [])[0] || { boards: [] }).boards.forEach(function (b) {
          add('ref', b.name, 'Board Atlas, PCB ' + b.pcb + (b.pn ? ', ' + b.pn : ''), txt(b.rows), { tab: 'ref', k: 'ref', id: c.t, board: b.id, t: b.name });
        });
      } else add('ref', c.t, 'Reference', txt(c), { tab: 'ref', k: 'ref', id: c.t, t: c.t });
    });
    ((R.eunits || {})[key] || []).forEach(function (c) { add('eref', c.t, 'End user reference', txt(c), { tab: 'eref', k: 'ref', id: c.t, t: c.t }); });
    var C = (R.codes || {})[key];
    if (C) C.rows.forEach(function (r) { add('ref', r.code + ' ' + (r.text || '').slice(0, 80), (C.title || 'Error & help codes'), [r.sub, r.cat, r.text, r.fix].join(' '), { tab: 'ref', k: 'ref', id: C.title || 'Error & help codes', code: r.code, t: r.code + ' ' + (r.text || '').slice(0, 40) }); });
    if (P) P.rows.forEach(function (r) { add('parts', r.pn + ' ' + r.name, r.category || 'Spare parts', [(r.refurbs || []).join(' '), r.location, r.models].join(' '), { tab: 'parts', k: 'part', id: r.pn, t: r.pn + ' ' + r.name }); });
    // release notes: every change, important note and known issue of every release (Imaging Package / Viso package / Romexis)
    var unitOk = function (units) { return prod !== 'pm' || matchUnit(units, u, true); };
    var rel = prod === 'pm' ? { list: D.packages.filter(function (p) { return !p.sheet_only; }), lab: function (v) { return self.vlabel(v); }, vk: 'v' }
      : prod === 'viso' && this.vi ? { list: this.vi.packages, lab: function (v) { return self.vislabel(v); }, vk: 'vv' }
      : prod === 'rx' && this.rx ? { list: this.rx.releases, lab: function (v) { return self.rk[v] ? self.rk[v].label : v; }, vk: 'rv' } : null;
    if (rel) rel.list.forEach(function (p) {
      var L = rel.lab(p.v), b = p.bulletin || '';
      (p.changes || []).forEach(function (c) {
        if (!unitOk(c.units)) return;
        add('version', short(c.text), L + ' · ' + (c.kind === 'Fixed' ? 'Fixed' : c.kind === 'New' ? 'New' : 'Changed') + (c.component && c.component !== 'General' ? ' · ' + c.component : '') + ' · ' + b, c.text + ' ' + p.v, { tab: 'version', k: 'ver', v: p.v, vk: rel.vk, q: c.text, t: L }, prod + '|c|' + p.v + '|' + c.text);
      });
      (p.notes || []).forEach(function (n) {
        var t = typeof n === 'string' ? n : n.text; if (!t) return;
        add('version', short(t), L + ' · Important note · ' + b, t, { tab: 'version', k: 'ver', v: p.v, vk: rel.vk, q: t, t: L }, prod + '|n|' + p.v + '|' + t);
      });
    });
    // issue history: quality notifications, known issues (with first / last listing) and fixes with no earlier notice
    var HI = (D.history || {})[prod] || [];
    HI.forEach(function (x) {
      if (prod === 'pm' && !matchUnit(x.units, u, true)) return;
      var kind = x.kind === 'qn' ? 'Quality notification ' + x.src : x.kind === 'fix' ? 'Fixed in ' + (rel ? rel.lab(x.fix) : x.fix) + ' (no earlier notice)' : 'Known issue' + (x.found ? ' since ' + (rel ? rel.lab(x.found) : x.found) : '');
      add('history', short(x.title), kind, [x.detail, x.workaround, x.fix_text, x.src].join(' '), { tab: 'history', k: 'hist', q: x.title, t: x.title }, prod + '|h|' + x.id);
    });
    if (prod === 'reco' && this.rc) (this.rc.qn || []).forEach(function (q) { add('qn', q.title, 'Quality notice ' + q.id, [q.fix, q.id].join(' '), { tab: 'qn', k: 'tab', t: q.title }, 'reco|qn|' + q.id); });
    // hardware & serials
    if (u === 'promax' && D.hardware) {
      var HW = D.hardware;
      (HW.rules || []).forEach(function (r) { add('hardware', r.topic, 'Hardware rule · ' + (r.group || ''), r.text, { tab: 'hardware', k: 'tab', t: r.topic }); });
      (HW.pcbs || []).forEach(function (r) { add('hardware', r.pcb + ' PCB ' + (r.code || ''), 'PCB revisions', txt(r), { tab: 'hardware', k: 'tab', t: r.pcb }); });
      (HW.protouch || []).forEach(function (r) { add('hardware', r.v, 'ProTouch versions', txt(r), { tab: 'hardware', k: 'tab', t: r.v }); });
      (HW.features || []).forEach(function (r) { add('hardware', r.f, 'Feature requirements', txt(r), { tab: 'hardware', k: 'tab', t: r.f }); });
      (HW.find_it || []).forEach(function (r) { add('hardware', r[0], 'Where to find it', r[1], { tab: 'hardware', k: 'tab', t: r[0] }); });
      (HW.releases || []).forEach(function (r) { add('hardware', 'ProMax SW ' + r.sw + (r.ip ? ' (IP ' + r.ip + ')' : ''), 'Software / hardware compatibility · ' + (r.date || ''), txt(r), { tab: 'hardware', k: 'tab', t: r.sw }); });
    }
    if ((HW = D.hardware) && HW.unit_notes && HW.unit_notes[u]) HW.unit_notes[u].forEach(function (r) { add('hardware', r[0], 'Hardware notes', r[1] + ' ' + (r[2] || ''), { tab: 'hardware', k: 'tab', t: r[0] }); });
    if (u === 'viso' && this.vi && this.vi.hardware) {
      var VH = this.vi.hardware;
      Object.keys(VH).forEach(function (k) { if (Array.isArray(VH[k]) && k !== 'src') VH[k].forEach(function (r) { var t = typeof r === 'string' ? r : (r.what || r.title || r.name || r.part || txt(r)); add('hardware', short(t, 90), 'Hardware & serials', txt(r), { tab: 'hardware', k: 'tab', t: short(t, 40) }); }); });
    }
    var HW;
    return (this._gidx[u] = out);
  };
  // which units a document belongs to (for the "this unit" scope of the full-text search)
  App.prototype.docUnits = function (f) {
    var n = f.toLowerCase(), u = [];
    if (/promax|dimax|smartpan|proface|^px-|^g-0/.test(n)) u.push('promax');
    if (/viso|^vs-/.test(n)) u.push('viso');
    if (/romexis|^sw-/.test(n)) u.push('rx');
    if (/reco|reconstruction|dell|t5810|t36|hp z/.test(n)) u.push('reco');
    if (/proone|^po-/.test(n)) u.push('proone');
    if (/prosensor|dixi|intraoral/.test(n)) u.push('prosensor');
    if (/\bprox\b|prox /.test(n)) u.push('prox');
    if (/imaging (software )?package|imaging_(software_)?package/.test(n) && !/viso/.test(n)) u.push('promax', 'proone', 'prosensor', 'prox');
    return u;
  };
  App.prototype.ftsLoad = function (cb) {
    var self = this, F = this.d.fts;
    if (this._fts) return cb(this._fts);
    if (!F || !window.DecompressionStream || !window.Response) return cb(null);
    if (this._ftsWait) { this._ftsWait.push(cb); return; }
    this._ftsWait = [cb];
    try {
      var bin = atob(F.gz), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(function (t) {
        var o = JSON.parse(t); o.low = o.p.map(function (r) { return r[2].toLowerCase(); });
        o.fu = o.files.map(function (f) { return self.docUnits(f[0] + ' ' + f[2]); });
        self._fts = o; var w = self._ftsWait; self._ftsWait = null; w.forEach(function (f) { f(o); });
      }).catch(function () { var w = self._ftsWait; self._ftsWait = null; w.forEach(function (f) { f(null); }); });
    } catch (e) { var w = this._ftsWait; this._ftsWait = null; w.forEach(function (f) { f(null); }); }
  };
  App.prototype.ftsSearch = function (q, scope) {
    var self = this, F = this._fts, s = this.s; if (!F) return '';
    var words = q.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; }); if (!words.length) return '';
    var phrase = q.toLowerCase().trim(), byFile = {}, nf = 0, total = 0;
    for (var i = 0; i < F.p.length; i++) {
      var t = F.low[i], ok = true;
      for (var j = 0; j < words.length; j++) if (t.indexOf(words[j]) < 0) { ok = false; break; }
      if (!ok) continue;
      var fi = F.p[i][0];
      if (scope !== 'all' && F.fu[fi].indexOf(s.u) < 0) continue;
      total++;
      var sc = t.indexOf(phrase) >= 0 ? 10 : 0;
      if (!byFile[fi]) { byFile[fi] = { fi: fi, pages: [], best: 0 }; nf++; }
      byFile[fi].pages.push({ i: i, sc: sc }); byFile[fi].best = Math.max(byFile[fi].best, sc);
    }
    if (!total) return '<div class="pmref-gsec"><div class="pmref-gsech">' + TLAB.docs + ' <span class="pmref-count">0</span></div><div class="pmref-small pmref-muted" style="padding:2px 8px">No document page contains all of these words' + (scope !== 'all' ? ' in this unit\'s documents. Try <b>All units</b>.' : '.') + '</div></div>';
    var files = Object.keys(byFile).map(function (k) { return byFile[k]; }).sort(function (a, b) { return b.best - a.best || b.pages.length - a.pages.length; });
    var snip = function (i) {
      var raw = F.p[i][2], low = F.low[i], at = low.indexOf(phrase); if (at < 0) at = low.indexOf(words[0]);
      var a = Math.max(0, at - 70), z = Math.min(raw.length, at + 130), t = (a ? '…' : '') + raw.slice(a, z) + (z < raw.length ? '…' : '');
      var h = esc(t); words.forEach(function (w) { h = h.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); });
      return h;
    };
    var h = '<div class="pmref-gsec"><div class="pmref-gsech">' + TLAB.docs + ' <span class="pmref-count">' + total + ' pages in ' + nf + ' documents</span></div>';
    h += files.slice(0, 8).map(function (f) {
      var meta = F.files[f.fi], pg = f.pages.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; }), first = pg[0];
      var url = self.pdfUrl(meta[0], meta[1], F.p[first.i][1], phrase);
      var more = pg.slice(1, 6).sort(function (a, b) { return F.p[a.i][1] - F.p[b.i][1]; }).map(function (x) { var u2 = self.pdfUrl(meta[0], meta[1], F.p[x.i][1], phrase); return u2 ? '<a class="pmref-doc" href="' + esc(u2) + '" target="_blank" rel="noopener">p.' + F.p[x.i][1] + '</a>' : 'p.' + F.p[x.i][1]; }).join(' ');
      return '<div class="pmref-ghit pmref-gdoc">' + (url ? '<a class="pmref-doc" href="' + esc(url) + '" target="_blank" rel="noopener"><b>' + esc(meta[2]) + '</b> &middot; p.' + F.p[first.i][1] + '</a>' : '<b>' + esc(meta[2]) + '</b> p.' + F.p[first.i][1]) +
        '<div class="pmref-small">' + snip(first.i) + '</div>' + (more ? '<div class="pmref-small pmref-muted">Also on ' + more + (pg.length > 6 ? ' and ' + (pg.length - 6) + ' more pages' : '') + '</div>' : '') + '</div>';
    }).join('') + (files.length > 8 ? '<div class="pmref-small pmref-muted" style="padding:2px 8px">' + (files.length - 8) + ' more documents: add a word to narrow it down.</div>' : '') + '</div>';
    return h;
  };
  App.prototype.gSearch = function (q, tabs, scope) {
    var self = this, s = this.s;
    var words = q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return '';
    var have = {}; tabs.forEach(function (t) { have[t[0]] = t[1]; });
    var pool = scope === 'all' ? UBTN.filter(function (b) { return PRODOF[b[0]] === 'pm' || (b[0] === 'viso' && self.vi) || (b[0] === 'rx' && self.rx) || (b[0] === 'reco' && self.rc); }).reduce(function (a, b) { return a.concat(self.gIndexFor(b[0])); }, []) : this.gIndex();
    var seen = {};
    var hits = pool.filter(function (e) {
      if (scope === 'tab' && e.tab !== s.tab) return false;
      if (scope !== 'all' && !have[e.tab]) return false;
      if (!words.every(function (w) { return e.x.indexOf(w) >= 0; })) return false;
      var k = e.key.replace(/^(promax|proone|prosensor|prox)\|/, 'pm|'); if (seen[k]) return false; seen[k] = 1; return true;
    });
    var ql = q.toLowerCase().trim(), UL = {}; UBTN.forEach(function (b) { UL[b[0]] = b[1]; });
    hits.forEach(function (e) { var tt = e.t.toLowerCase(); e.sc = words.reduce(function (a, w) { return a + (tt.indexOf(w) === 0 ? 4 : (' ' + tt).indexOf(' ' + w) >= 0 ? 3 : tt.indexOf(w) >= 0 ? 1 : 0); }, 0) + (tt.indexOf(ql) === 0 ? 20 : 0) + (e.x.indexOf(ql) >= 0 ? 5 : 0) + (e.it.code && e.it.code.toLowerCase() === ql ? 30 : 0) + (e.it.k === 'part' && e.it.id.toLowerCase() === ql ? 30 : 0) + (e.u === s.u ? 2 : 0); });
    // a sub-article (or a page only it uses) never ranks above its main procedure: the main one is a hit too, as its
    // search text holds the sub-article's words
    var hsc = {}; hits.forEach(function (e) { if (e.it.k === 'ht') hsc[e.u + '|' + e.it.id] = e.sc; });
    hits.forEach(function (e) { var m = e.par && hsc[e.u + '|' + e.par]; if (m !== undefined && m !== false && e.sc >= m) e.sc = m - 0.5; });
    var groups = {}, best = {};
    hits.forEach(function (e) { var g = scope === 'all' ? (PRODOF[e.u] === 'pm' && PRODOF[s.u] !== 'pm' ? 'ProMax & intraoral' : UL[e.u] || e.u) + ': ' + (TLAB[e.tab] || e.tab) : e.tab; (groups[g] = groups[g] || []).push(e); best[g] = Math.max(best[g] || 0, e.sc); });
    var pri = { symptom: 8, howto: 7, enduser: 6, ref: 5, history: 4.5, version: 4, eref: 3, hardware: 2.5, qn: 2, parts: 1 };
    var order = Object.keys(groups).sort(function (a, b) { return (PRODOF[groups[b][0].u] === s.prod) - (PRODOF[groups[a][0].u] === s.prod) || best[b] - best[a] || (pri[b] || 0) - (pri[a] || 0); });
    var h = order.map(function (g) {
      var L = groups[g].sort(function (a, b) { return b.sc - a.sc || a.t.localeCompare(b.t); });
      return '<div class="pmref-gsec"><div class="pmref-gsech">' + esc(have[g] || TLAB[g] || g) + ' <span class="pmref-count">' + L.length + '</span></div>' +
        L.slice(0, 8).map(function (e) { return '<a href="#" class="pmref-ghit" data-it="' + esc(JSON.stringify(e.it)) + '"><b>' + esc(e.t) + '</b> <span class="pmref-muted pmref-small">' + esc(e.sub || '') + '</span></a>'; }).join('') +
        (L.length > 8 ? '<div class="pmref-small pmref-muted" style="padding:2px 8px">' + (L.length - 8) + ' more: add a word to narrow it down' + (g === 'parts' ? ', or <a href="#" class="pmref-ghit" data-it="' + esc(JSON.stringify({ tab: 'parts', k: 'part', id: q, t: q })) + '">show all in Spare parts</a>' : '') + '</div>' : '') + '</div>';
    }).join('');
    return h || '<div class="pmref-small pmref-muted" style="padding:6px 8px">No pages, procedures, release notes or parts match &ldquo;' + esc(q) + '&rdquo;' + (scope === 'all' ? '' : scope === 'tab' ? ' on this tab' : ' for this unit') + '.</div>';
  };
  App.prototype.bindExtras = function () {
    var self = this, s = this.s, r = this.root, each = function (sel, fn) { Array.prototype.forEach.call(r.querySelectorAll(sel), fn); };
    var tabs = Array.prototype.map.call(r.querySelectorAll('.pmref-tab'), function (b) { return [b.getAttribute('data-tab'), b.textContent]; });
    var parse = function (el) { try { return JSON.parse(el.getAttribute('data-it')); } catch (e) { return null; } };
    // display controls
    each('.pmref-cbtog', function (b) { b.onclick = function () { self.cb = !self.cb; try { localStorage.setItem('pmref-cb', self.cb ? '1' : '0'); } catch (e) { /* no storage */ } self.applyA11y(); self.render(); }; });
    var Z = [0.9, 1, 1.1, 1.25, 1.4];
    each('.pmref-zoom', function (b) { b.onclick = function () {
      var i = Z.indexOf(self.zoom); if (i < 0) i = 1; i = Math.max(0, Math.min(Z.length - 1, i + (+b.getAttribute('data-z'))));
      self.zoom = Z[i]; try { localStorage.setItem('pmref-zoom', String(self.zoom)); } catch (e) { /* no storage */ } self.applyA11y(); var v = r.querySelector('.pmref-zoomv'); if (v) v.textContent = Math.round(self.zoom * 100) + '%';
    }; });
    // unit-wide search
    var gi = r.querySelector('.pmref-gsearch'), gr = r.querySelector('.pmref-gres');
    if (gi && gr) {
      var gsel = r.querySelector('.pmref-gscope');
      var bindHits = function () { Array.prototype.forEach.call(gr.querySelectorAll('a.pmref-ghit'), function (a) { a.onclick = function (e) { e.preventDefault(); var it = parse(a); if (it) { if (it.k === 'ref' || it.k === 'ht') self.addRecent(it); self.goItem(it); } }; }); };
      var run = function () { s.gq = gi.value; var q = gi.value.trim(), sc = s.gscope || 'unit'; if (q.length < 2) { gr.hidden = true; gr.innerHTML = ''; return; }
        gr.innerHTML = self.gSearch(q, tabs, sc) + (sc === 'tab' ? '' : '<div class="pmref-gftsbox">' + (self._fts ? self.ftsSearch(q, sc) : (self.d.fts ? '<div class="pmref-small pmref-muted" style="padding:4px 8px">Searching inside the documents\u2026</div>' : '')) + '</div>');
        gr.hidden = false; bindHits();
        if (sc !== 'tab' && self.d.fts && !self._fts) self.ftsLoad(function (F) { var b = gr.querySelector('.pmref-gftsbox'); if (b && gi.value.trim() === q) b.innerHTML = F ? self.ftsSearch(q, sc) : '<div class="pmref-small pmref-muted" style="padding:4px 8px">Document text search is not available in this browser.</div>'; });
      };
      var tmr = null, runSoon = function () { clearTimeout(tmr); tmr = setTimeout(run, 120); };
      if (gsel) gsel.onchange = function () { s.gscope = gsel.value;
        var o = gsel.options[gsel.selectedIndex]; gi.placeholder = (gsel.value === 'all' ? 'Search all units and every document' : 'Search ' + o.text) + '  (press /)'; run(); gi.focus(); };
      gi.oninput = runSoon;
      gi.onkeydown = function (e) { if (e.key === 'Escape') { gi.value = ''; run(); gi.blur(); } if (e.key === 'Enter') { var a = gr.querySelector('.pmref-ghit'); if (a) a.click(); } };
      if (s.gq) run();
    }
    // breadcrumb star, favourite / recent chips
    each('.pmref-favbtn', function (b) { b.onclick = function () { var it = parse(b); if (it) { self.toggleFav(it); self.render(); } }; });
    each('.pmref-xchip', function (a) { a.onclick = function (e) { e.preventDefault(); var it = parse(a); if (it) self.goItem(it); }; });
    var cur = this.curItem(); if (cur) this.addRecent(cur);
    // star on every Reference / End user reference card; opening a card counts as recently viewed
    if (s.tab === 'ref' || s.tab === 'eref') {
      each('section[data-title] > h3', function (h3) {
        var t = h3.parentNode.getAttribute('data-title'), it = { u: s.u, tab: s.tab, k: 'ref', id: t, t: t }, on = self.isFav(it);
        var b = document.createElement('button'); b.type = 'button'; b.className = 'pmref-favbtn pmref-favsm' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.title = on ? 'Remove from favourites' : 'Add to favourites'; b.innerHTML = on ? '&#9733;' : '&#9734;';
        b.onclick = function (e) { e.stopPropagation(); self.toggleFav(it); var y = window.pageYOffset; self.render(); window.scrollTo(0, y); };
        h3.appendChild(b);
        h3.addEventListener('click', function () { if (!h3.parentNode.classList.contains('pmref-shut')) self.addRecent(it); });
      });
      each('.pmref-reftoc', function (a) { a.addEventListener('click', function () { var sec = r.querySelector('#pmref-ref-' + a.getAttribute('data-i')); if (sec) self.addRecent({ u: s.u, tab: s.tab, k: 'ref', id: sec.getAttribute('data-title'), t: sec.getAttribute('data-title') }); }); });
      // sticky index: highlight the card on screen
      var toc = r.querySelector('.pmref-reftocs');
      if (toc && window.IntersectionObserver) {
        if (this._io) this._io.disconnect();
        this._io = new IntersectionObserver(function (ents) {
          ents.forEach(function (en) { if (!en.isIntersecting) return; var i = en.target.id.replace('pmref-ref-', '');
            Array.prototype.forEach.call(toc.querySelectorAll('.pmref-reftoc'), function (a) { a.classList.toggle('on', a.getAttribute('data-i') === i); }); });
        }, { rootMargin: '-30% 0px -60% 0px' });
        each('section[id^="pmref-ref-"]', function (sec) { self._io.observe(sec); });
      }
    }
    // a release-note hit: filter the release page to that line, open its section and scroll to it
    if (s.vfind && s.tab === 'version') {
      var vq = s.vfind; s.vfind = null;
      var box = r.querySelector('.pmref-body .pmref-search');
      if (box) { box.value = vq; box.oninput && box.oninput(); }
      var first = null;
      Array.prototype.forEach.call(r.querySelectorAll('[data-search]'), function (n) { if (n.style.display !== 'none' && n.getAttribute('data-search').indexOf(vq) >= 0) { var d = n.closest('details'); if (d) d.open = true; var sec = n.closest('section'); if (sec) sec.classList.remove('pmref-shut'); if (!first) first = n; } });
      if (first) setTimeout(function () { first.classList.add('pmref-flash'); first.scrollIntoView({ block: 'center' }); }, 30);
    }
    // Board Atlas: jump to a board from search, print one board
    if (s.atlFocus) { var bid = s.atlFocus; s.atlFocus = null; setTimeout(function () { var el = r.querySelector('#pmref-atl-' + bid); if (el) { var sec = el.closest('section'); if (sec) sec.classList.remove('pmref-shut'); el.scrollIntoView({ behavior: 'auto' }); } }, 30); }
    each('.pmref-atl-board > h4', function (h4) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pmref-atl-print'; b.textContent = 'Print this board';
      b.onclick = function () {
        var board = h4.parentNode, de = document.documentElement, sec = board.closest('section');
        de.classList.add('pmref-print1'); board.classList.add('pmref-printme'); if (sec) sec.classList.add('pmref-printsec');
        var done = function () { de.classList.remove('pmref-print1'); board.classList.remove('pmref-printme'); if (sec) sec.classList.remove('pmref-printsec'); window.removeEventListener('afterprint', done); };
        window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
      };
      h4.appendChild(b);
    });
    // back to top, "/" to search (window listeners once)
    var top = r.querySelector('.pmref-totop');
    if (top) top.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
    if (!this._xwin) {
      this._xwin = true;
      var sh = function () { var t = self.root.querySelector('.pmref-totop'); if (t) t.classList.toggle('show', (window.pageYOffset || document.documentElement.scrollTop) > 600); };
      window.addEventListener('scroll', sh, { passive: true });
      document.addEventListener('keydown', function (e) {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        var a = document.activeElement; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
        var g = self.root.querySelector('.pmref-gsearch'); if (g) { e.preventDefault(); g.focus(); g.select(); }
      });
      document.addEventListener('click', function (e) { var g = self.root.querySelector('.pmref-gres'); if (g && !g.hidden && !e.target.closest('.pmref-xsearch')) g.hidden = true; });
    }
  };

  // ================================================================ Log analysis (PRISM, bundled): the technician copies the logs
  // folder from the customer's capture PC, then points the tab at that copy. Everything is read on this computer.
  App.prototype.viewLogs = function () {
    var self = this, s = this.s, u = s.u, viso = s.prod === 'viso';
    var did = this.d.ref.docs.didapi ? this.refLink('didapi', 48, 'Didapi technical manual p48') : '';
    var vtm = this.d.ref.docs.vi_tm ? this.refLink('vi_tm', 53, 'Viso technical manual p53') : '';
    var loaded = this._prismFiles;
    return '<section class="pmref-logsteps' + (loaded ? ' is-loaded' : '') + '"><h3>Log analysis</h3>' +
      '<div class="pmref-small pmref-muted">Reads the unit\'s log files and summarises what happened. The logs are equipment logs only, and they are read on this computer: nothing is uploaded.</div>' +
      '<ol class="pmref-logol">' +
      '<li><b>Copy the logs from the customer\'s capture PC</b> (the PC the unit is connected to). Copy the whole folder <code>C:\\ProgramData\\Planmeca\\Logs</code> to your laptop or a USB drive.' +
        '<div class="pmref-small pmref-muted">That is the default log folder. If it is empty, the folder in use is set in <code>Didapi.ini</code> (<code>C:\\ProgramData\\Planmeca\\Didapi\\Config</code>), section <code>[LOGFILE]</code>, setting <code>LogFilePath</code>. ' + did + '</div>' +
        (viso ? '<div class="pmref-small">Viso: you can also press <b>F1</b> in the Romexis Capture User Interface. It saves a ZIP of all imaging system log data in <code>C:/ProgramData/Planmeca/logs</code>; unzip it first. ' + vtm + '</div>' : '') +
        (u === 'promax' || viso ? '<div class="pmref-small">3D: add the Reco PC logs to the same folder if you have them (<code>Reco.log</code>, Device Tool &ldquo;Get infos&rdquo;). <span class="pmref-tag">Team practice</span></div>' : '') + '</li>' +
      '<li><b>Choose the copied folder</b> <button type="button" class="pmref-logpick">Choose the logs folder&hellip;</button> <input type="file" class="pmref-login" webkitdirectory directory multiple hidden>' +
        (loaded ? ' <span class="pmref-small">Loaded: ' + esc(loaded.name) + ' (' + loaded.n + ' files). <a href="#" class="pmref-logclear">Clear</a></span>' : '') + '</li>' +
      '</ol></section>';
  };
  App.prototype.prismHost = function () { // one PRISM frame for the whole session, so a loaded folder survives tab and unit changes
    var self = this;
    if (this._prismHost && document.body.contains(this._prismHost)) return this._prismHost;
    var host = document.createElement('div'); host.className = 'pmref-prismhost'; host.hidden = true;
    var fr = document.createElement('iframe'); fr.className = 'pmref-prism'; fr.title = 'Log analysis'; fr.style.height = '900px';
    host.appendChild(fr); this.root.parentNode.insertBefore(host, this.root.nextSibling);
    fr.srcdoc = window.PMREF_PRISM_HTML;
    fr.addEventListener('load', function () {
      self._prismReady = true; self.prismTheme();
      try { var b = fr.contentDocument.documentElement; var fit = function () { fr.style.height = Math.max(700, b.scrollHeight + 20) + 'px'; }; fit(); new ResizeObserver(fit).observe(fr.contentDocument.body); } catch (e) { /* sized by default */ }
      if (self._prismPending) { var f = self._prismPending; self._prismPending = null; self.prismLoad(f); }
    });
    this._prismHost = host; this._prismFrame = fr; return host;
  };
  // PRISM has no look of its own inside PURA: its colour variables are set from PURA's (theme, colour-blind mode), plus PURA's font and text size
  App.prototype.prismTheme = function () {
    try {
      if (!this._prismReady) return;
      var w = this._prismFrame.contentWindow, doc = w.document, cs = getComputedStyle(this.root.querySelector('.pmref') || this.root), v = function (n, d) { return cs.getPropertyValue(n).trim() || d; };
      var dark = this.theme === 'dark';
      w.PRISM.UI.setTheme(dark ? 'dark' : 'light');
      var css = ':root, :root[data-theme] {' +
        '--bg-page:' + v('--pm-page', v('--pm-bg')) + ' !important; --bg-card:' + v('--pm-card') + ' !important; --bg-card-sub:' + v('--pm-bg') + ' !important; --bg-input:' + v('--pm-card') + ' !important;' +
        '--border:' + v('--pm-line') + ' !important; --border-strong:' + v('--pm-mute') + ' !important; --text-main:' + v('--pm-ink') + ' !important; --text-muted:' + v('--pm-mute') + ' !important;' +
        '--accent-blue:' + v('--pm-brand') + ' !important; --accent-light:' + v('--pm-brand-2', v('--pm-brand')) + ' !important; --brand-navy:' + v('--pm-brand') + ' !important;' +
        '--accent-cranberry:' + v('--pm-bad') + ' !important; --accent-cranberry-hover:' + v('--pm-bad') + ' !important;' +
        '--status-info:' + v('--pm-ok') + ' !important; --status-warn:' + v('--pm-warn') + ' !important; --status-err:' + v('--pm-bad') + ' !important; --lm-warn:' + v('--pm-warn') + ' !important; --lm-err:' + v('--pm-bad') + ' !important;' +
        '--code-bg:' + (dark ? '#0f1218' : '#f4f6f9') + ' !important; --code-text:' + v('--pm-ink') + ' !important; --shadow:0 1px 3px rgba(0,0,0,' + (dark ? '.5' : '.08') + ') !important; color-scheme:' + (dark ? 'dark' : 'light') + '; }' +
        'html { zoom:' + (this.zoom || 1) + '; } body { font-family:' + cs.fontFamily + ' !important; background:var(--bg-page) !important; }' +
        '.theme-buttons, [data-theme-opt] { display:none !important; }';
      var st = doc.getElementById('pura-skin');
      if (!st) { st = doc.createElement('style'); st.id = 'pura-skin'; doc.head.appendChild(st); }
      st.textContent = css;
    } catch (e) { /* PRISM not ready */ }
  };
  App.prototype.prismLoad = function (files) {
    if (!this._prismReady) { this._prismPending = files; return; }
    try { this._prismFrame.contentWindow.PRISM.UI.handleFilesSelected(files); } catch (e) { /* PRISM shows its own errors */ }
  };
  App.prototype.bindLogs = function () {
    var self = this, s = this.s, r = this.root, on = s.tab === 'logs' && !!window.PMREF_PRISM_HTML;
    r.classList.toggle('pmref-onlogs', on);
    if (!on) { if (this._prismHost) this._prismHost.hidden = true; return; }
    var host = this.prismHost(); host.hidden = false; this.prismTheme();
    var pick = r.querySelector('.pmref-logpick'), inp = r.querySelector('.pmref-login');
    if (pick && inp) {
      pick.onclick = function () { inp.click(); };
      inp.onchange = function () {
        var files = Array.from(inp.files || []); if (!files.length) return;
        var top = (files[0].webkitRelativePath || files[0].name).split('/')[0];
        self._prismFiles = { name: top, n: files.length };
        self.prismLoad(files); self.render();
        setTimeout(function () { try { host.scrollIntoView({ behavior: 'smooth' }); } catch (e) { /* preview */ } }, 50);
      };
    }
    var cl = r.querySelector('.pmref-logclear');
    if (cl) cl.onclick = function (e) { e.preventDefault(); self._prismFiles = null; if (self._prismHost) { self._prismHost.remove(); self._prismHost = null; self._prismReady = false; } self.render(); };
  };

  App.prototype.bindRef = function () {
    var self = this, r = this.root, s = this.s;
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-goproc'), function (a) {
      a.onclick = function (e) { e.preventDefault(); s.tab = 'enduser'; s.htKey = s.u + 'enduser'; s.htp = a.getAttribute('data-proc'); s.htpg = ''; s.htctx = null; s.hts = []; self.render(); self.root.scrollIntoView(); };
    });
    if (s.erefFocus) {
      var t = s.erefFocus; s.erefFocus = null;
      var el = Array.prototype.filter.call(r.querySelectorAll('section[data-title]'), function (x) { return x.getAttribute('data-title') === t; })[0];
      if (el) { el.classList.remove('pmref-shut'); setTimeout(function () { el.scrollIntoView({ behavior: 'auto' }); }, 0); }
    }
    var goRef = function (t) { s.refa = t || ''; if (!t) s.atb = ''; self.render(); self.root.scrollIntoView({ behavior: 'auto' }); };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-refopen'), function (a) { a.onclick = function (e) { e.preventDefault(); var t = a.getAttribute('data-t'); s.atb = ''; self.addRecent({ u: s.u, tab: s.tab, k: 'ref', id: t, t: t }); goRef(t); }; });
    var rh = r.querySelector('.pmref-refhome'); if (rh) rh.onclick = function (e) { e.preventDefault(); goRef(''); };
    var rsel = r.querySelector('.pmref-refsel'); if (rsel) rsel.onchange = function () { s.atb = ''; goRef(rsel.value); };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-refgrp'), function (b) { b.onclick = function () { s.refgrp = b.getAttribute('data-g'); try { localStorage.setItem('pmref-refgrp', s.refgrp); } catch (e) { /* no storage */ } self.render(); }; });
    var av = r.querySelector('.pmref-atl-ver'); if (av) av.onchange = function () { s.atlv = av.value; self.render(); };
    var ap = r.querySelector('.pmref-atl-pins'); if (ap) ap.onchange = function () { s.atlpins = ap.checked; var y = window.scrollY; self.render(); window.scrollTo(0, y); };
    var goB = function (id) { s.atb = id; self.render(); var el = r.querySelector('.pmref-atl-pick'); if (el) el.scrollIntoView({ behavior: 'auto', block: 'start' }); };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-atl-go'), function (a) { a.onclick = function (e) { e.preventDefault(); goB(a.getAttribute('data-b')); }; });
    var asel = r.querySelector('.pmref-atl-sel'); if (asel) asel.onchange = function () { goB(asel.value); };
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-atl-pn'), function (a) {
      a.onclick = function (e) { e.preventDefault(); s.tab = 'parts'; s.partq = a.getAttribute('data-pn'); s.partcat = ''; s.partarea = ''; s.partmodel = ''; s.partnip = true; self.render(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('.pmref-reftoc'), function (a) {
      a.onclick = function (e) { e.preventDefault(); var el = r.querySelector('#pmref-ref-' + a.getAttribute('data-i')); if (el) el.scrollIntoView({ behavior: 'smooth' }); };
    });
    var q = r.querySelector('.pmref-code-q'); if (!q) return;
    var cat = r.querySelector('.pmref-code-cat'), cnt = r.querySelector('.pmref-codecount');
    var apply = function () {
      var t = (q.value || '').toLowerCase().trim(), c = cat ? cat.value : '', n = 0;
      self.s.codeq = q.value; self.s.codecat = c;
      var words = t.split(/\s+/).filter(Boolean);
      Array.prototype.forEach.call(r.querySelectorAll('.pmref-code'), function (tr) {
        var d = tr.getAttribute('data-text');
        var ok = (!c || tr.getAttribute('data-cat') === c) && words.every(function (w) { return d.indexOf(w) >= 0; });
        tr.style.display = ok ? '' : 'none'; if (ok) n++;
      });
      if (cnt) cnt.textContent = n;
    };
    q.oninput = apply; if (cat) cat.onchange = apply; apply();
  };

  // --------------------------------------------------------------- Reconstruction PCs
  App.prototype.recoModel = function (id) { var r = null; this.rc.models.forEach(function (m) { if (m.id === id) r = m; }); return r; };
  App.prototype.recoOrder = function (prod) { return prod === 'ip' ? { order: this.order, idx: this.idx, label: this.vlabel.bind(this), link: this.vlink.bind(this) } : { order: this.vi.order, idx: this.vidx, label: this.vislabel.bind(this), link: this.visolink.bind(this) }; };
  App.prototype.recoStatus = function (m, prod, v, os) {
    var O = this.recoOrder(prod), I = O.idx, iv = I[v], L = O.label, res = { stops: [], steps: [], notes: [] };
    var lim = prod === 'ip' ? m.ip : m.viso;
    if (!lim || (!lim.first && !lim.last)) { res.stops.push((lim && lim.why) || 'Not used with ' + (prod === 'ip' ? 'ProMax' : 'Viso') + '.'); return res; }
    if (lim.first && I[lim.first] != null && iv < I[lim.first]) res.stops.push('Needs ' + L(lim.first) + ' or newer for this model' + (m.min_sw ? ' (' + m.min_sw + ')' : '') + '.');
    if (lim.last && I[lim.last] != null && iv > I[lim.last]) res.stops.push('End of support: last supported is ' + L(lim.last) + '. ' + lim.why);
    if (res.stops.length) return res;
    var OSR = this.rc.os, self = this;
    var okFor = function (o) {
      var r = OSR[o]; if (!r) return true;
      var f = r[prod + '_first'], l = r[prod + '_last'];
      if (prod === 'viso' && o.indexOf('CentOS') === 0 && l == null && r.viso_last === null) return false;
      if (f && I[f] != null && iv < I[f]) return false;
      if (l && I[l] != null && iv > I[l]) return false;
      return true;
    };
    if (!okFor(os)) {
      var alt = m.os_options.filter(function (o) { return o !== os && okFor(o); });
      if (!alt.length) { res.stops.push(os + ' is not supported on ' + L(v) + ' and no supported OS path exists for this model. ' + (OSR[os] ? OSR[os].note : '')); return res; }
      var to = alt[alt.length - 1];
      var how = to === 'Ubuntu 24.04' ? 'Reimage to Ubuntu 24.04 (Planmeca One image; doc 30009089 "Reco PC CentOS to Ubuntu upgrade")' : to === 'CentOS 7' ? 'Install the updated CentOS 7 recovery image (IS-032A)' : 'Reimage to ' + to;
      if (to === 'CentOS 7' && m.id === 't3600') how += '; T3600 v1 then needs the NVIDIA driver downgrade (IS-032A 2.2.1)';
      if (iv < I[OSR[os][prod + '_first'] || v] ) how = 'Ubuntu 24.04 first shipped with IP 22 / Viso 19 - for an older package, reimage back to ' + to;
      res.steps.push(how + '. ' + (OSR[os] ? OSR[os].note : ''));
      if (/^t5810/.test(m.id) && to === 'Ubuntu 24.04') res.steps.push('T5810: only half of the 1 TB disk is usable after the Ubuntu image until the partition is enlarged with Disks; the T5810 Ubuntu image excludes ProMax 3D Max (IS-097).');
      if (['t3620', 't3630', 't3650', 't3660'].indexOf(m.id) >= 0) res.steps.push('Disable Secure Boot in BIOS before installing the recovery image (IS-083).');
      os = to;
    }
    if (os === 'CentOS 7') res.notes.push('CentOS update packages require the updated recovery image (CentOS 7.6+) installed once first (IS-032A).');
    if (prod === 'ip') {
      if (v === '2019-02' && ['t3600', 't5810', 't5810_2'].indexOf(m.id) >= 0) res.steps.push('IS-028: from RecoPC SW older than 4.6.3, update to 4.6.4 first; 2019-02 (RecoPC 5.0.7) can break the GPU driver on this model - prefer 2019-03.');
      if ((v === '2017-01' || v === '2017-02') && ['t3600', 't5810', 't5810_2'].indexOf(m.id) >= 0) res.notes.push('SW-184: reach RecoPC 4.5.0.R via 4.4.1.R or ProFace calibration fails.');
    } else {
      if (v === '13' || v === '14') res.steps.push('IS-070A: update to Viso 12 first, then directly to 14, to avoid the RecoPC NVIDIA update loop.');
      if (v === '14.1' && ['t5810_3', 't3620', 't3630'].indexOf(m.id) >= 0) res.steps.push('IS-078: 14.1 gives noisy 75 µm images on this model - use 14.2.');
      if (v === '16' && m.id === 't3660') res.steps.push('IS-082: units delivered after Feb 2023 can lose the NVIDIA card on Viso 16 - use 16.1.');
    }
    res.finalOs = os;
    return res;
  };
  App.prototype.recoRange = function (m, prod) {
    var lim = prod === 'ip' ? m.ip : m.viso, O = this.recoOrder(prod);
    if (!lim || (!lim.first && !lim.last)) return '<span class="pmref-muted">' + esc((lim && lim.why) || 'not used') + '</span>';
    return (lim.first ? O.link(lim.first) : '?') + ' &rarr; ' + (lim.last ? O.link(lim.last) + ' <span class="pmref-tag open">end</span>' : '<span class="pmref-tag ok">current</span>') + (lim.why ? '<div class="pmref-small pmref-muted">' + esc(lim.why) + '</div>' : '');
  };
  App.prototype.viewRecoModels = function () {
    var self = this, s = this.s, RC = this.rc;
    var list = RC.models.filter(function (m) {
      if (s.rstat !== 'all' && m.status !== s.rstat) return false;
      if (s.rprod === 'ip') return m.ip && (m.ip.first || m.ip.last);
      if (s.rprod === 'viso') return m.viso && (m.viso.first || m.viso.last);
      return true;
    });
    return list.slice().reverse().map(function (m) {
      var qn = RC.qn.filter(function (q) { return q.models.indexOf(m.id) >= 0; });
      var rb = m.replaced_by ? self.recoModel(m.replaced_by) : null;
      return '<section class="pmref-reco"><div class="pmref-hero"><div><h2>' + esc(m.name) + ' <span class="pmref-pill ' + (m.status === 'current' ? 'pmref-pill-ok' : 'pmref-pill-old') + '">' + (m.status === 'current' ? 'Supported' : 'Retired') + '</span></h2>' +
        '<div class="pmref-meta">Shipped ' + esc(m.shipped) + (rb ? ' &middot; replaced by ' + esc(rb.name) : '') + ' &middot; ' + m.bulletins.map(function (b) { return self.bulletinRef(b); }).join(', ') + '</div></div></div>' +
        '<div class="pmref-sgrid">' +
        '<div class="pmref-card"><div class="pmref-card-h">ProMax Imaging Packages</div><div class="pmref-small">' + self.recoRange(m, 'ip') + '</div></div>' +
        '<div class="pmref-card"><div class="pmref-card-h">Viso packages</div><div class="pmref-small">' + self.recoRange(m, 'viso') + '</div></div>' +
        '<div class="pmref-card"><div class="pmref-card-h">Operating system</div><div class="pmref-small"><b>Factory:</b> ' + esc(m.factory_os) + '</div><div class="pmref-small"><b>Possible:</b> ' + esc(m.os_options.join(', ')) + '</div><div class="pmref-small"><b>Recovery media:</b> ' + esc(m.recovery) + '</div>' + (m.min_sw ? '<div class="pmref-small"><b>Minimum SW:</b> ' + esc(m.min_sw) + '</div>' : '') + '</div>' +
        '<div class="pmref-card"><div class="pmref-card-h">How to recognise it</div><div class="pmref-small">' + esc(m.ident) + '</div></div></div>' +
        '<div class="pmref-scroll"><table class="pmref-matrix"><tr><th>Configuration</th><th>Order code</th><th>CPU</th><th>GPU</th><th>Memory</th><th>Storage</th><th>Shipped with</th></tr>' + m.configs.map(function (c) {
          return '<tr><td class="nowrap">' + esc(c.name) + '</td><td>' + esc(c.order || '') + '</td><td>' + esc(c.cpu || '') + '</td><td>' + esc(c.gpu || '') + '</td><td>' + esc(c.ram || '') + '</td><td>' + esc(c.storage || '') + '</td><td>' + esc(c.ships || '') + '</td></tr>'; }).join('') + '</table></div>' +
        (m.notes.length ? '<h4>Service notes</h4><ul>' + m.notes.map(function (n) { return '<li>' + self.bulletinRef(n) + '</li>'; }).join('') + '</ul>' : '') +
        (qn.length ? '<h4>Quality notices affecting this model</h4>' + qn.map(function (q) { return '<div class="pmref-small"><span class="pmref-badge red">' + esc(q.id) + '</span> ' + esc(q.title) + ' &mdash; <i>' + esc(q.fix) + '</i></div>'; }).join('') : '') +
        '</section>';
    }).join('') || '<p class="pmref-muted">No models match.</p>';
  };
  App.prototype.viewRecoCheck = function () {
    var self = this, s = this.s, m = this.recoModel(s.rmodel);
    if (m.os_options.indexOf(s.ros) < 0) s.ros = m.os_options[0];
    var O = this.recoOrder(s.rcprod);
    if (O.idx[s.rtarget] == null) s.rtarget = O.order[O.order.length - 1];
    var sel = function (cls, list, cur) { return '<select class="' + cls + '">' + list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; };
    var h = '<section class="pmref-upbar">' +
      '<label class="pmref-field"><span>RecoPC model</span>' + sel('pmref-rmodel', this.rc.models.map(function (x) { return [x.id, x.name]; }), s.rmodel) + '</label>' +
      '<label class="pmref-field"><span>Current OS</span>' + sel('pmref-ros', m.os_options.map(function (x) { return [x, x]; }), s.ros) + '</label>' +
      '<label class="pmref-field"><span>Product</span>' + sel('pmref-rcprod', [['ip', 'ProMax Imaging Package'], ['viso', 'Viso package']], s.rcprod) + '</label>' +
      '<label class="pmref-field"><span>Target version</span>' + sel('pmref-rtarget', O.order.slice().reverse().map(function (v) { return [v, O.label(v)]; }), s.rtarget) + '</label></section>';
    var r = this.recoStatus(m, s.rcprod, s.rtarget, s.ros);
    var verdict = r.stops.length ? ['no', 'Not supported'] : r.steps.length ? ['last', 'Supported after the steps below'] : ['yes', 'Supported as is'];
    h += '<section><h3>' + esc(m.name) + ' on ' + esc(s.ros) + ' &rarr; ' + O.link(s.rtarget) + '</h3><div class="pmref-verdict pmref-ms-' + verdict[0] + '">' + verdict[1] + '</div>' +
      (r.stops.length ? '<ul class="pmref-stops">' + r.stops.map(function (x) { return '<li>' + self.bulletinRef(x) + '</li>'; }).join('') + '</ul>' : '') +
      (r.steps.length ? '<h4>Steps</h4><ol>' + r.steps.map(function (x) { return '<li>' + self.bulletinRef(x) + '</li>'; }).join('') + '</ol>' : '') +
      (r.notes.length ? '<h4>Notes</h4><ul>' + r.notes.map(function (x) { return '<li>' + self.bulletinRef(x) + '</li>'; }).join('') + '</ul>' : '') + (r.stops.length ? '' : this.loginHint(r.finalOs || s.ros)) + '</section>';
    // best supported version
    var best = null, ord = O.order;
    for (var i = ord.length - 1; i >= 0; i--) { var rr = this.recoStatus(m, s.rcprod, ord[i], s.ros); if (!rr.stops.length) { best = { v: ord[i], r: rr }; break; } }
    h += '<section><h3>Newest ' + (s.rcprod === 'ip' ? 'Imaging Package' : 'Viso package') + ' this RecoPC can run</h3>' + (best ? '<div>' + O.link(best.v) + (best.r.steps.length ? ' &mdash; after: ' + esc(best.r.steps[0]) : ' &mdash; on the current OS (' + esc(s.ros) + ')') + '</div>' : '<p class="pmref-muted">None in the dataset.</p>') + '</section>';
    return h;
  };
  App.prototype.viewRecoMatrix = function () {
    var self = this, s = this.s, O = this.recoOrder(s.rcprod), RC = this.rc;
    var cols = O.order;
    var h = '<section><div class="pmref-field" style="margin-bottom:10px"><span>Product</span><div class="pmref-segs">' + [['ip', 'ProMax Imaging Package'], ['viso', 'Viso package']].map(function (p) { return '<button type="button" class="pmref-seg' + (p[0] === s.rcprod ? ' on' : '') + '" data-rcprod="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
      '<p class="pmref-small pmref-muted">Green = supported on at least one of the model\'s possible OS images without steps for that OS; amber = supported after an OS change; red = not supported. Hover a cell for details.</p>' +
      '<div class="pmref-scroll"><table class="pmref-grid2"><tr><th>Model</th>' + cols.map(function (v) { return '<th class="pmref-vert"><span>' + esc(v) + '</span></th>'; }).join('') + '</tr>';
    RC.models.forEach(function (m) {
      h += '<tr><td class="nowrap">' + esc(m.name) + '</td>' + cols.map(function (v) {
        var best = 'no', tip = '';
        m.os_options.forEach(function (o) {
          var r = self.recoStatus(m, s.rcprod, v, o);
          var k = r.stops.length ? 'no' : (r.steps.filter(function (x) { return /Reimage|recovery image|reimage/.test(x); }).length ? 'last' : 'yes');
          if (k === 'yes' || (k === 'last' && best === 'no')) { best = k; }
          tip += o + ': ' + (r.stops[0] || (r.steps[0] || 'OK')) + '\n';
        });
        return '<td class="pmref-cell pmref-c-' + best + '" title="' + esc(tip) + '"></td>';
      }).join('') + '</tr>';
    });
    return h + '</table></div></section>';
  };

  App.prototype.viewRecoLogins = function () {
    var L = this.rc.logins, self = this;
    var mask = function (v) { return '<span class="pmref-secret" data-secret="' + esc(v) + '">&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;</span>'; };
    var h = '<section><div class="pmref-flags" style="margin:0 0 12px">Default service credentials published in Planmeca bulletins. Sites may have changed them (and SW-299 asks dealers to replace defaults). Passwords are hidden until you click <b>Reveal</b>.</div>' +
      '<button type="button" class="pmref-tab pmref-reveal">Reveal passwords</button></section>';
    h += L.images.map(function (im) {
      return '<section><h3>' + esc(im.os) + '</h3><div class="pmref-small pmref-muted">' + esc(im.applies) + '</div>' +
        '<table class="pmref-kv" style="margin-top:8px"><tr><th>Account</th><th>Password</th><th>Use</th></tr>' + im.accounts.map(function (a) {
          return '<tr><td><code>' + esc(a.user) + '</code></td><td><code>' + mask(a.pass) + '</code></td><td>' + esc(a.role) + '</td></tr>'; }).join('') + '</table>' +
        (im.notes.length ? '<ul>' + im.notes.map(function (n) { return '<li>' + self.bulletinRef(n) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="pmref-small pmref-muted">Source: ' + self.bulletinRef(im.src) + '</div></section>';
    }).join('');
    h += '<section><h3>Other access details</h3><table class="pmref-kv">' + L.other.map(function (o) {
      return '<tr><th>' + esc(o.item) + '</th><td>' + (o.secret ? '<code>' + mask(o.value) + '</code>' : esc(o.value)) + ' <span class="pmref-src">' + self.bulletinRef(o.src) + '</span></td></tr>'; }).join('') + '</table></section>';
    return h;
  };
  App.prototype.loginHint = function (os) {
    if (!this.rc.logins) return '';
    var i = this.rc.logins.os_map[os]; if (i == null) return '';
    return '<div class="pmref-small">Logins for this OS image: <a href="#" data-logins="1">' + esc(this.rc.logins.images[i].os) + '</a></div>';
  };

  App.prototype.viewRecoQN = function () {
    var self = this;
    return '<section>' + this.rc.qn.map(function (q) {
      return '<div class="pmref-qn"><div class="pmref-qn-h">' + self.bulletinRef(q.id) + ' &mdash; ' + esc(q.title) + (q.date ? ' <span class="pmref-muted pmref-small">' + esc(q.date) + '</span>' : '') + '</div><div class="pmref-small"><b>Models:</b> ' + q.models.map(function (id) { return esc(self.recoModel(id).name); }).join(', ') + '</div><div class="pmref-small"><b>Fix / workaround:</b> ' + esc(q.fix) + '</div></div>';
    }).join('') + '</section>';
  };

  function boot() {
    var roots = document.querySelectorAll('.pmref-root');
    Array.prototype.forEach.call(roots, function (root) {
      if (root.getAttribute('data-pmref-mounted')) return;
      var el = root.querySelector('script.pmref-data');
      if (!el) return;
      var data;
      try { data = JSON.parse(el.textContent); } catch (e) { root.textContent = 'Could not read Planmeca reference data.'; return; }
      var base = root.getAttribute('data-pdf-base');
      if (base == null && root.getAttribute('data-media-ns') != null && typeof DOKU_BASE !== 'undefined') {
        base = DOKU_BASE + 'lib/exe/fetch.php?media=' + root.getAttribute('data-media-ns') + ':';
      }
      root.setAttribute('data-pmref-mounted', '1');
      var mount = document.createElement('div'); root.appendChild(mount);
      new App(mount, data, { pdfBase: base, viewer: root.getAttribute('data-viewer'), figBase: root.getAttribute('data-fig-base') });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
