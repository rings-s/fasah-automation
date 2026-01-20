from django.conf import settings
from django.db import models

class Truck(models.Model):
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="trucks")
    created_at = models.DateTimeField(auto_now_add=True)

    owner_name = models.CharField(max_length=255, blank=True)

    plate_city = models.CharField(max_length=50, blank=True)     # e.g. دبي
    plate_color = models.CharField(max_length=50, blank=True)    # e.g. أبيض
    plate_symbol = models.CharField(max_length=10, blank=True)   # letters/symbols
    plate_number = models.CharField(max_length=20, blank=True)

    serial_number = models.CharField(max_length=100, blank=True)
    chassis_number = models.CharField(max_length=100, blank=True)
    cabin_number = models.CharField(max_length=100, blank=True)
    rfid_number = models.CharField(max_length=100, blank=True)

    vehicle_model = models.CharField(max_length=100, blank=True)
    manufacture_year = models.CharField(max_length=4, blank=True)

    def __str__(self):
        main = f"{self.plate_symbol}-{self.plate_number}".strip("-")
        return main or f"Truck #{self.id}"

class Driver(models.Model):
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="drivers")
    created_at = models.DateTimeField(auto_now_add=True)

    license_number = models.CharField(max_length=100, blank=True)         # broker:Driver_License_ID
    name_ar = models.CharField(max_length=255, blank=True)                # broker:Driver_NameAR
    name_en = models.CharField(max_length=255, blank=True)                # broker:Driver_NameEN
    passport_number = models.CharField(max_length=100, blank=True)        # broker:passport_Number
    mobile = models.CharField(max_length=20, blank=True)                  # رقم الجوال
    license_expiry = models.DateField(null=True, blank=True)              # date_8

    def __str__(self):
        return self.name_ar or self.name_en or self.license_number or f"Driver #{self.id}"


class Appointment(models.Model):
    STATUS_PENDING = "PENDING"
    STATUS_IN_PROGRESS = "IN_PROGRESS"
    STATUS_SENT = "SENT"
    STATUS_FAILED = "FAILED"

    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_SENT, "Sent"),
        (STATUS_FAILED, "Failed"),
    ]

    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="appointments")
    created_at = models.DateTimeField(auto_now_add=True)

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    sent_at = models.DateTimeField(null=True, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)   # متى بدأ التنفيذ
    last_error = models.TextField(blank=True)

    attempts = models.PositiveIntegerField(default=0)          # عدد المحاولات
    fasah_reference = models.CharField(max_length=64, blank=True)  # TAS... إن وجد
    last_proof = models.JSONField(default=dict, blank=True)        # proof من extension

    # العلاقات
    truck = models.ForeignKey("Truck", on_delete=models.PROTECT)
    driver = models.ForeignKey("Driver", on_delete=models.PROTECT)

    # Tab 1
    purpose_text = models.CharField(max_length=80, blank=True)
    transit_type_text = models.CharField(max_length=80, blank=True)
    arrival_port_text = models.CharField(max_length=150, blank=True)
    declaration_number = models.CharField(max_length=120, blank=True)

    # Tab 2 (خليها مرنة لأن حقول Fasah ممكن تتغير)
    tab2_payload = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f"Appointment #{self.id} ({self.status})"
