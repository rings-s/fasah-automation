from django.contrib.auth import login
from django.contrib.auth.views import LoginView, LogoutView
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST
from django.shortcuts import render, redirect
from .forms import RegisterForm, EmailAuthForm

class EmailLoginView(LoginView):
    template_name = "pages/auth/login.html"
    authentication_form = EmailAuthForm

class EmailLogoutView(LogoutView):
    pass

def register_view(request):
    if request.user.is_authenticated:
        return redirect("dashboard")

    form = RegisterForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        user = form.save()
        login(request, user)
        return redirect("dashboard")

    return render(request, "pages/auth/register.html", {"form": form})

@login_required
def api_key_view(request):
    profile = request.user.profile
    return render(
        request,
        "pages/settings/api_key.html",
        {"masked": profile.masked_key(), "has_key": bool(profile.api_key)},
    )

@login_required
@require_POST
def api_key_rotate(request):
    profile = request.user.profile
    new_key = profile.rotate_api_key()
    # show full key only once
    return render(request, "pages/settings/api_key_revealed.html", {"api_key": new_key})
