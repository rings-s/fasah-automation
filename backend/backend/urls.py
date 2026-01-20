from django.contrib import admin
from django.urls import path, include
from django.views.i18n import set_language

urlpatterns = [
    path("admin/", admin.site.urls),

    # i18n language switch endpoint
    path("i18n/setlang/", set_language, name="set_language"),

    # apps
    path("auth/", include("accounts.urls")),
    path("", include("core.urls")),
]
