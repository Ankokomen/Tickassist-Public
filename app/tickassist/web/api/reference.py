"""The Reference page: Planmeca Service Reference, its documents and its
error code tables (services/reference.py)."""

from urllib.parse import unquote

from ...services import reference
from ..http import Response
from ..pages import serve_file
from ..router import Routes

routes = Routes()


# The paths arrive as sent: "Planmeca%20technical%20guide.pdf". Nearly every
# document has spaces in its name, so they are decoded before being looked up.
@routes.get(r"/pmref/src/(.+)")
def reference_app(app, req, rel_path):
    return serve_file(req, reference.app_folder(app.config), unquote(rel_path))


@routes.get(r"/pmref/docs/([^/\\]+)")
def reference_doc(app, req, name):
    name = unquote(name)
    if "/" in name or "\\" in name or name in (".", ".."):   # an encoded slash: not a document name
        return Response.error("That document is not in the reference documents folder.", 404)
    found = reference.find_doc(app.config, name)
    if not found:
        return Response.error("That document is not in the reference documents folder.", 404)
    return serve_file(req, *found)


@routes.get("/api/reference/codes")
def reference_codes(app, req):
    return reference.error_codes(app.config)
