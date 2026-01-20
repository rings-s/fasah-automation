from django.urls import path
from . import views

urlpatterns = [
    path("", views.dashboard, name="dashboard"),

    path("trucks/", views.truck_list, name="truck_list"),
    path("trucks/new/", views.truck_create, name="truck_create"),
    path("trucks/<int:pk>/edit/", views.truck_edit, name="truck_edit"),
    path("trucks/<int:pk>/delete/", views.truck_delete, name="truck_delete"),

    path("drivers/", views.driver_list, name="driver_list"),
    path("drivers/new/", views.driver_create, name="driver_create"),
    path("drivers/<int:pk>/edit/", views.driver_edit, name="driver_edit"),
    path("drivers/<int:pk>/delete/", views.driver_delete, name="driver_delete"),

    path("appointments/", views.appointment_list, name="appointment_list"),
    path("appointments/new/", views.appointment_create, name="appointment_create"),
    path("appointments/<int:appt_id>/retry/", views.appointment_retry, name="appointment_retry"),
    path("appointments/retry-failed/", views.appointment_retry_failed, name="appointment_retry_failed"),

    # Extension API
    path("api/appointments/next/", views.api_next_appointment, name="api_next_appointment"),
    path("api/appointments/<int:appt_id>/sent/", views.api_mark_sent, name="api_mark_sent"),
    path("api/appointments/<int:appt_id>/failed/", views.api_mark_failed, name="api_mark_failed"),
]
