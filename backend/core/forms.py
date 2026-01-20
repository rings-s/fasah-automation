from django import forms
from django.utils.translation import gettext_lazy as _

from .models import Truck, Driver, Appointment

class BaseStyledForm(forms.ModelForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        for name, field in self.fields.items():
            widget = field.widget
            existing = widget.attrs.get("class", "")
            widget.attrs["class"] = (existing + " glass-input w-full").strip()

class TruckForm(BaseStyledForm):
    class Meta:
        model = Truck
        exclude = ("created_by", "created_at")
        labels = {
            "owner_name": _("Owner name"),
            "plate_symbol": _("Plate symbol"),
            "plate_number": _("Plate number"),
            "plate_city": _("Plate city"),
            "plate_color": _("Plate color"),
            "serial_number": _("Serial number"),
            "chassis_number": _("Chassis number"),
            "cabin_number": _("Cabin number"),
            "rfid_number": _("RFID number"),
            "vehicle_model": _("Vehicle model"),
            "manufacture_year": _("Manufacture year"),
        }

class DriverForm(BaseStyledForm):
    class Meta:
        model = Driver
        exclude = ("created_by", "created_at")
        labels = {
            "name_ar": _("Name (Arabic)"),
            "name_en": _("Name (English)"),
            "license_number": _("License number"),
            "passport_number": _("Passport number"),
            "mobile": _("Mobile"),
            "license_expiry": _("License expiry"),
        }


class AppointmentForm(BaseStyledForm):
    class Meta:
        model = Appointment
        fields = (
            "truck", "driver",
            "purpose_text", "transit_type_text", "arrival_port_text", "declaration_number",
        )
        labels = {
            "truck": _("Truck"),
            "driver": _("Driver"),
            "purpose_text": _("Purpose"),
            "transit_type_text": _("Transit type"),
            "arrival_port_text": _("Arrival port"),
            "declaration_number": _("Declaration number"),
        }

class Tab2Form(forms.Form):
    carrier_name = forms.CharField(label=_("Carrier name"), required=False)
    shipment_name = forms.CharField(label=_("Shipment name"), required=False)
    confirm_checkbox = forms.BooleanField(label=_("Confirm"), required=False)
    item_code = forms.CharField(label=_("Item code"), required=False)  # مثال: أول item / أو dropdown value
