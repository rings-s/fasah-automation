"""
Context processors for the core app.
Provides global template variables like APP_NAME and EXECUTION_WINDOW_LABEL.
"""


def app_shell(request):
    """
    Provide app-wide template context variables.
    """
    return {
        "APP_NAME": "Fasah Automation",
        "EXECUTION_WINDOW_LABEL": "08:00 - 16:00 (Riyadh)",
    }
