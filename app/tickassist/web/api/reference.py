"""The Reference page: Planmeca Service Reference, its documents and its
error code tables (services/reference.py)."""

from ...services import reference
from ..http import Response
from ..pages import serve_file
from ..router import Routes

routes = Routes()


@routes.get(r"/pmref/src/(.+)")
def reference_app(app, req, rel_path):
    return serve_file(req, reference.app_folder(app.config), rel_path)


@routes.get(r"/pmref/docs/([^/\\]+)")
def reference_doc(app, req, name):
    found = reference.find_doc(app.config, name)
    if not found:
        return Response.error("That document is not in the reference documents folder.", 404)
    return serve_file(req, *found)


@routes.get("/api/reference/codes")
def reference_codes(app, req):
    return reference.error_codes(app.config)
