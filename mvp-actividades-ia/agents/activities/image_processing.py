"""Reprocesa toda imagen antes de guardarla: valida el formato real, la achica, quita metadatos y la comprime.

Solo salen JPEG o PNG porque la librería de Word no admite WebP.
"""
import io

from PIL import Image, ImageOps, UnidentifiedImageError

from .guards import ValidationError

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 40_000_000
MAX_SIDE = 1600
PNG_LIMIT = 500_000


def process_image(data: bytes) -> dict:
    if not data or len(data) > MAX_UPLOAD_BYTES:
        raise ValidationError("La imagen debe pesar como máximo 8 MB.")
    try:
        with Image.open(io.BytesIO(data), formats=["PNG", "JPEG", "WEBP"]) as source:
            if source.width * source.height > MAX_PIXELS:
                raise ValidationError("La imagen tiene demasiada resolución.")
            if getattr(source, "is_animated", False):
                raise ValidationError("No se admiten imágenes animadas.")
            original_format = source.format
            upright = ImageOps.exif_transpose(source).convert("RGBA")
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError) as error:
        if isinstance(error, ValidationError):
            raise
        raise ValidationError("El archivo no es una imagen PNG, JPG o WebP válida.") from None
    upright.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    # Lienzo nuevo y blanco: aplana transparencias (los documentos son blancos) y descarta EXIF y demás metadatos.
    clean = Image.new("RGB", upright.size, (255, 255, 255))
    clean.paste(upright, mask=upright.getchannel("A"))

    content, extension = _encode(clean, "PNG"), "png"
    if original_format != "PNG" or len(content) > PNG_LIMIT:
        content, extension = _encode(clean, "JPEG"), "jpg"
    return {"content": content, "extension": extension, "contentType": "image/png" if extension == "png" else "image/jpeg",
            "width": clean.width, "height": clean.height}


def _encode(image: Image.Image, image_format: str) -> bytes:
    buffer = io.BytesIO()
    options = {"optimize": True} if image_format == "PNG" else {"quality": 85, "optimize": True}
    image.save(buffer, image_format, **options)
    return buffer.getvalue()
