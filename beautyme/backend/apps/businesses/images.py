"""Turns an upload into a clean WebP, or rejects it."""

import hashlib
import warnings
from io import BytesIO

from django.core.files.base import ContentFile
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError

MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 50_000_000
MAX_SIDE = 2000
MIN_SIDE = {"LOGO": 128, "COVER": 640, "INTERIOR": 480, "PORTFOLIO": 480}


def _reject(code: str, message: str):
    raise ValidationError({"image": message}, code=code)


def process_image(upload, kind: str) -> tuple[ContentFile, str]:
    """Re-encoding drops metadata such as GPS, and anything hidden in the file."""
    if upload.size > MAX_BYTES:
        _reject("image_too_large", "The file is larger than 10 MB.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(upload, formats=["JPEG", "PNG", "WEBP"])
            if image.width * image.height > MAX_PIXELS:  # Known before decoding.
                _reject("image_too_large", "The photo has too many pixels.")
            image = ImageOps.exif_transpose(image)
            image = image.convert("RGBA" if image.has_transparency_data else "RGB")
    except ValidationError:
        raise
    except Exception:
        _reject("image_invalid", "Use a JPEG, PNG or WebP photo.")
    if min(image.size) < MIN_SIDE[kind]:
        _reject("image_too_small", f"The shorter side must be at least {MIN_SIDE[kind]} px.")
    image.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
    checksum = hashlib.sha256(f"{image.size}{image.mode}".encode() + image.tobytes()).hexdigest()
    output = BytesIO()
    image.save(output, "WEBP", quality=82)
    return ContentFile(output.getvalue(), name="photo.webp"), checksum
