from rest_framework.views import exception_handler


def _flatten(detail, path=""):
    if isinstance(detail, dict):
        for key, value in detail.items():
            yield from _flatten(value, f"{path}.{key}" if path else str(key))
    elif isinstance(detail, list):
        for index, value in enumerate(detail):
            # A list of messages belongs to the field; a list of items has positions.
            nested = isinstance(value, dict | list)
            yield from _flatten(value, f"{path}.{index}" if nested else path)
    else:
        yield {"field": path, "code": detail.code, "message": str(detail)}


def handle(error, context):
    """Gives every error a machine-readable code, so the site can translate it."""
    response = exception_handler(error, context)
    if response is None:
        return None
    detail = getattr(error, "detail", None)
    if isinstance(detail, dict | list):
        response.data = {"code": "invalid", "errors": list(_flatten(detail))}
    else:
        response.data = {"code": getattr(detail, "code", "not_found"), "errors": []}
    if getattr(error, "wait", None) is not None:
        response.data["retry_after"] = int(error.wait) + 1
    return response
