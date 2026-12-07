from rest_framework.views import exception_handler


def _first_message(value):
    if isinstance(value, dict):
        for nested in value.values():
            message = _first_message(nested)
            if message:
                return message
    elif isinstance(value, (list, tuple)):
        for nested in value:
            message = _first_message(nested)
            if message:
                return message
    elif value:
        return str(value)
    return "La solicitud no pudo procesarse."


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        details = response.data
        response.data = {
            "error": _first_message(details),
            "details": details,
        }
    return response
