from django.contrib import admin
from .models import Truck, Driver, Appointment


@admin.register(Truck)
class TruckAdmin(admin.ModelAdmin):
    list_display = ("id", "plate_symbol", "plate_number", "plate_city", "owner_name", "created_by", "created_at")
    list_filter = ("plate_city", "plate_color", "created_by")
    search_fields = ("plate_number", "plate_symbol", "chassis_number", "serial_number", "owner_name")
    date_hierarchy = "created_at"


@admin.register(Driver)
class DriverAdmin(admin.ModelAdmin):
    list_display = ("id", "name_ar", "name_en", "license_number", "mobile", "created_by", "created_at")
    list_filter = ("created_by",)
    search_fields = ("name_ar", "name_en", "license_number", "passport_number", "mobile")
    date_hierarchy = "created_at"


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ("id", "status", "truck", "driver", "declaration_number", "created_by", "created_at")
    list_filter = ("status", "created_by")
    search_fields = ("declaration_number", "fasah_reference")
    date_hierarchy = "created_at"
    readonly_fields = ("fasah_reference", "last_proof", "attempts", "started_at", "sent_at")
