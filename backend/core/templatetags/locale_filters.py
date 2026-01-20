from django import template
from django.utils.translation import get_language

register = template.Library()

_ARABIC_DIGIT_MAP = str.maketrans(
    "0123456789",
    "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669",
)


@register.filter
def localize_digits(value, lang=None):
    if value is None:
        return ""
    lang = (lang or get_language() or "").lower()
    if not lang.startswith("ar"):
        return value
    return str(value).translate(_ARABIC_DIGIT_MAP)
