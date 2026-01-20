from django.urls import path
from .views import EmailLoginView, EmailLogoutView, register_view, api_key_view, api_key_rotate

urlpatterns = [
    path("register/", register_view, name="register"),
    path("login/", EmailLoginView.as_view(), name="login"),
    path("logout/", EmailLogoutView.as_view(), name="logout"),

    path("api-key/", api_key_view, name="api_key"),
    path("api-key/rotate/", api_key_rotate, name="api_key_rotate"),
]
