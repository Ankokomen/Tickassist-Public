"""Planmeca Service Reference inside TickAssist: the Reference page.

The reference app itself (app/ui/static/pmref, unchanged from its author's
copy) is served at /pmref/src/. It finds its documents at ../docs/<file>, so
they are served at /pmref/docs/. The documents (some 530 MB of Planmeca
manuals and bulletins) are not part of TickAssist: they are read from the
first of these folders that has the file asked for -

    <TickAssist data folder>\\reference-docs
    %LOCALAPPDATA%\\PlanmecaRef\\docs      (where its own installer puts them)

The app's data (embedded in its index.html) also has the units' error code
tables; error_codes() reads them out for the generator, which explains codes
typed into Problem / Request.
"""

import json
import os
import re
import threading


def app_folder(config):
    return os.path.join(config.static_dir, "pmref")


def doc_folders(config):
    folders = [os.path.join(config.data_dir, "reference-docs")]
    local = os.environ.get("LOCALAPPDATA")
    if local:
        folders.append(os.path.join(local, "PlanmecaRef", "docs"))
    return folders


def find_doc(config, name):
    """(folder, name) for a document that exists, or None."""
    for folder in doc_folders(config):
        if os.path.isfile(os.path.join(folder, name)):
            return folder, name
    return None


# ---- error codes --------------------------------------------------------------------------
# The units whose codes the generator looks up, by their key in the app's data.
# DIDAPI's codes (plain numbers) and the Reco PC's are left out: a bare number
# in a problem is far more often something else.
UNITS = (("promax", "ProMax"), ("viso", "Viso"), ("proone", "ProOne"), ("prox", "ProX"))

_DATA_RE = re.compile(r'<script type="application/json" class="pmref-data">(.*?)</script>', re.S)
_cache = {"key": None, "codes": None}
_lock = threading.Lock()


def _read_codes(path):
    with open(path, encoding="utf-8") as fh:
        found = _DATA_RE.search(fh.read())
    if not found:
        return {"units": []}
    ref = json.loads(found.group(1)).get("ref") or {}
    docs, tables = ref.get("docs") or {}, ref.get("codes") or {}
    units = []
    for key, label in UNITS:
        table = tables.get(key) or {}
        rows = []
        for r in table.get("rows") or []:
            doc = docs.get(r.get("dk") or table.get("d")) or {}
            rows.append({"code": r.get("code", ""), "text": r.get("text", ""), "fix": r.get("fix", ""),
                         "cat": r.get("cat", ""), "file": doc.get("file", ""),
                         "manual": doc.get("label", ""), "page": r.get("page") or None})
        units.append({"key": key, "label": label, "codes": rows})
    return {"units": units}


def error_codes(config):
    """{"units": [{"key", "label", "codes": [{code, text, fix, cat, file,
    manual, page}]}]}: read from the app once, again only if it changes."""
    path = os.path.join(app_folder(config), "index.html")
    try:
        key = (path, os.path.getmtime(path))
    except OSError:
        return {"units": []}
    with _lock:
        if _cache["key"] != key:
            _cache["codes"], _cache["key"] = _read_codes(path), key
        return _cache["codes"]
