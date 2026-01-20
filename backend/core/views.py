import json
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse, HttpResponseBadRequest
from django.shortcuts import render, redirect, get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from .models import Truck, Driver, Appointment
from .forms import TruckForm, DriverForm, AppointmentForm


# -------------------------
# UI
# -------------------------
@login_required
def dashboard(request):
    qs = Appointment.objects.filter(created_by=request.user)

    pending = qs.filter(status=Appointment.STATUS_PENDING).order_by("created_at")
    in_progress = qs.filter(status=Appointment.STATUS_IN_PROGRESS).order_by("started_at")
    sent = qs.filter(status=Appointment.STATUS_SENT).order_by("-sent_at")[:50]
    failed = qs.filter(status=Appointment.STATUS_FAILED).order_by("-created_at")[:50]

    return render(request, "pages/dashboard.html", {
        "pending": pending,
        "in_progress": in_progress,
        "sent": sent,
        "failed": failed,
    })

@login_required
def truck_list(request):
    q = (request.GET.get("q") or "").strip()
    qs = Truck.objects.filter(created_by=request.user).order_by("-created_at")
    if q:
        qs = qs.filter(plate_number__icontains=q) | qs.filter(plate_symbol__icontains=q) | qs.filter(chassis_number__icontains=q)
    return render(request, "pages/trucks/list.html", {"trucks": qs, "q": q})

@login_required
def truck_create(request):
    form = TruckForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        obj = form.save(commit=False)
        obj.created_by = request.user
        obj.save()
        return redirect("truck_list")
    return render(request, "pages/trucks/form.html", {"form": form, "title": "Create Truck"})

@login_required
def truck_edit(request, pk: int):
    obj = get_object_or_404(Truck, pk=pk, created_by=request.user)
    form = TruckForm(request.POST or None, instance=obj)
    if request.method == "POST" and form.is_valid():
        form.save()
        return redirect("truck_list")
    return render(request, "pages/trucks/form.html", {"form": form, "title": "Edit Truck"})

@login_required
@require_http_methods(["POST"])
def truck_delete(request, pk: int):
    obj = get_object_or_404(Truck, pk=pk, created_by=request.user)
    obj.delete()
    return redirect("truck_list")


@login_required
def driver_list(request):
    q = (request.GET.get("q") or "").strip()
    qs = Driver.objects.filter(created_by=request.user).order_by("-created_at")
    if q:
        qs = qs.filter(name_ar__icontains=q) | qs.filter(name_en__icontains=q) | qs.filter(license_number__icontains=q) | qs.filter(mobile__icontains=q)
    return render(request, "pages/drivers/list.html", {"drivers": qs, "q": q})

@login_required
def driver_create(request):
    form = DriverForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        obj = form.save(commit=False)
        obj.created_by = request.user
        obj.save()
        return redirect("driver_list")
    return render(request, "pages/drivers/form.html", {"form": form, "title": "Create Driver"})

@login_required
def driver_edit(request, pk: int):
    obj = get_object_or_404(Driver, pk=pk, created_by=request.user)
    form = DriverForm(request.POST or None, instance=obj)
    if request.method == "POST" and form.is_valid():
        form.save()
        return redirect("driver_list")
    return render(request, "pages/drivers/form.html", {"form": form, "title": "Edit Driver"})

@login_required
@require_http_methods(["POST"])
def driver_delete(request, pk: int):
    obj = get_object_or_404(Driver, pk=pk, created_by=request.user)
    obj.delete()
    return redirect("driver_list")


@login_required
def appointment_list(request):
    q = (request.GET.get("q") or "").strip()
    status = (request.GET.get("status") or "").strip()

    qs = Appointment.objects.filter(created_by=request.user).select_related("truck", "driver").order_by("-created_at")

    if q:
        qs = qs.filter(declaration_number__icontains=q) | qs.filter(fasah_reference__icontains=q)
    if status:
        qs = qs.filter(status=status)

    return render(request, "pages/appointments/list.html", {
        "appointments": qs[:100],
        "q": q,
        "status": status,
    })


@login_required
def appointment_create(request):
    form = AppointmentForm(request.POST or None)
    form.fields["truck"].queryset = Truck.objects.filter(created_by=request.user).order_by("-created_at")
    form.fields["driver"].queryset = Driver.objects.filter(created_by=request.user).order_by("-created_at")

    if request.method == "POST" and form.is_valid():
        obj = form.save(commit=False)
        obj.created_by = request.user
        obj.status = Appointment.STATUS_PENDING
        obj.save()
        return redirect("dashboard")

    return render(request, "pages/appointments/form.html", {"form": form, "title": "Create Appointment"})

@login_required
@require_http_methods(["POST"])
def appointment_retry(request, appt_id: int):
    appt = get_object_or_404(Appointment, id=appt_id, created_by=request.user)
    appt.status = Appointment.STATUS_PENDING
    appt.last_error = ""
    appt.started_at = None
    appt.sent_at = None
    appt.save(update_fields=["status", "last_error", "started_at", "sent_at"])
    return redirect(request.META.get("HTTP_REFERER", "dashboard"))

@login_required
@require_http_methods(["POST"])
def appointment_retry_failed(request):
    (
        Appointment.objects
        .filter(created_by=request.user, status=Appointment.STATUS_FAILED)
        .update(status=Appointment.STATUS_PENDING, last_error="", started_at=None, sent_at=None)
    )
    return redirect(request.META.get("HTTP_REFERER", "dashboard"))


# -------------------------
# Extension API (per-user key)
# -------------------------
def _extension_authorized(request) -> bool:
    got = request.headers.get("X-APP-KEY", "")
    if not got:
        return False
    profile = getattr(request.user, "profile", None)
    if not profile or not profile.api_key:
        return False
    return got == profile.api_key

@csrf_exempt
@login_required
def api_next_appointment(request):
    if not _extension_authorized(request):
        return JsonResponse({"ok": False, "error": "unauthorized"}, status=401)

    from django.db import transaction

    with transaction.atomic():
        appt = (
            Appointment.objects
            .select_for_update(skip_locked=True)
            .select_related("truck", "driver")
            .filter(created_by=request.user, status=Appointment.STATUS_PENDING)
            .order_by("created_at")
            .first()
        )

        if not appt:
            return JsonResponse({"ok": True, "appointment": None})

        # Mark as in-progress
        appt.status = Appointment.STATUS_IN_PROGRESS
        appt.started_at = timezone.now()
        appt.attempts = appt.attempts + 1
        appt.save(update_fields=["status", "started_at", "attempts"])

    truck = appt.truck
    driver = appt.driver

    # Return ALL fields as per models.py - field names preserved for FASAH platform
    payload = {
        "id": appt.id,

        # Truck fields (all)
        "truck": {
            "id": truck.id,
            "owner_name": truck.owner_name,
            "plate_city": truck.plate_city,
            "plate_color": truck.plate_color,
            "plate_symbol": truck.plate_symbol,
            "plate_number": truck.plate_number,
            "serial_number": truck.serial_number,
            "chassis_number": truck.chassis_number,
            "cabin_number": truck.cabin_number,
            "rfid_number": truck.rfid_number,
            "vehicle_model": truck.vehicle_model,
            "manufacture_year": truck.manufacture_year,
        },

        # Driver fields (all)
        "driver": {
            "id": driver.id,
            "license_number": driver.license_number,
            "name_ar": driver.name_ar,
            "name_en": driver.name_en,
            "passport_number": driver.passport_number,
            "mobile": driver.mobile,
            "license_expiry": str(driver.license_expiry) if driver.license_expiry else None,
        },

        # Appointment fields (all)
        "purpose_text": appt.purpose_text,
        "transit_type_text": appt.transit_type_text,
        "arrival_port_text": appt.arrival_port_text,
        "declaration_number": appt.declaration_number,
        "tab2_payload": appt.tab2_payload or {},
    }
    return JsonResponse({"ok": True, "appointment": payload})

@csrf_exempt
@login_required
def api_mark_sent(request, appt_id: int):
    if not _extension_authorized(request):
        return JsonResponse({"ok": False, "error": "unauthorized"}, status=401)

    appt = get_object_or_404(Appointment, id=appt_id, created_by=request.user)
    appt.status = Appointment.STATUS_SENT
    appt.sent_at = timezone.now()
    appt.last_error = ""
    appt.save(update_fields=["status", "sent_at", "last_error"])
    return JsonResponse({"ok": True})

@csrf_exempt
@login_required
def api_mark_failed(request, appt_id: int):
    if not _extension_authorized(request):
        return JsonResponse({"ok": False, "error": "unauthorized"}, status=401)

    appt = get_object_or_404(Appointment, id=appt_id, created_by=request.user)
    try:
        body = json.loads(request.body.decode("utf-8") or "{}")
    except Exception:
        return HttpResponseBadRequest("invalid json")

    appt.status = Appointment.STATUS_FAILED
    appt.last_error = (body.get("error") or "")[:2000]
    appt.save(update_fields=["status", "last_error"])
    return JsonResponse({"ok": True})
