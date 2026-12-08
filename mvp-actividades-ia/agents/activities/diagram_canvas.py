"""Lienzo de los diagramas (Pillow): dibuja al doble de tamaño y reduce, para que líneas y letras salgan suaves."""
import io
import math

from PIL import Image, ImageDraw, ImageFont

from .pdf_base import ASSETS

SCALE, MARGIN = 2, 28
INK, LINE, FILL, ACCENT, WHITE = (28, 28, 28), (70, 70, 70), (247, 247, 248), (183, 28, 28), (255, 255, 255)
SIZE = 26


def font(size: int = SIZE, bold: bool = False):
    name = "Bold" if bold else "Regular"
    return ImageFont.truetype(str(ASSETS / "fonts" / f"LiberationSans-{name}.ttf"), size * SCALE)


def text_width(value: str, size: int = SIZE, bold: bool = False) -> float:
    return font(size, bold).getlength(value) / SCALE


def wrap(value: str, width: float, size: int = SIZE, bold: bool = False) -> list[str]:
    lines = [""]
    for word in value.split():
        candidate = f"{lines[-1]} {word}".strip()
        if text_width(candidate, size, bold) <= width or not lines[-1]:
            lines[-1] = candidate
        else:
            lines.append(word)
    return lines


class Canvas:
    def __init__(self, width: float, height: float):
        self.image = Image.new("RGB", (int((width + 2 * MARGIN) * SCALE), int((height + 2 * MARGIN) * SCALE)), WHITE)
        self.draw = ImageDraw.Draw(self.image)

    def point(self, x, y):
        return ((x + MARGIN) * SCALE, (y + MARGIN) * SCALE)

    def line(self, points, color=LINE, width=2, dashed=False):
        if not dashed:
            self.draw.line([self.point(*item) for item in points], fill=color, width=width * SCALE, joint="curve")
            return
        for (x1, y1), (x2, y2) in zip(points, points[1:]):
            length = math.hypot(x2 - x1, y2 - y1) or 1
            for start in range(0, int(length), 14):
                end = min(start + 8, length)
                self.line([(x1 + (x2 - x1) * start / length, y1 + (y2 - y1) * start / length),
                           (x1 + (x2 - x1) * end / length, y1 + (y2 - y1) * end / length)], color, width)

    def polygon(self, points, fill=FILL, outline=LINE, width=2):
        scaled = [self.point(*item) for item in points]
        self.draw.polygon(scaled, fill=fill)
        self.draw.line(scaled + scaled[:2], fill=outline, width=width * SCALE, joint="curve")

    def box(self, left, top, width, height, fill=FILL, outline=LINE, radius=6):
        self.draw.rounded_rectangle([self.point(left, top), self.point(left + width, top + height)], radius=radius * SCALE,
                                    fill=fill, outline=outline, width=2 * SCALE)

    def text(self, x, y, value, size=SIZE, bold=False, color=INK, anchor="mm"):
        self.draw.text(self.point(x, y), value, font=font(size, bold), fill=color, anchor=anchor)

    def lines(self, x, y, values, size=SIZE, bold=False):
        step = size * 1.2
        for index, value in enumerate(values):
            self.text(x, y + (index - (len(values) - 1) / 2) * step, value, size, bold)

    def label(self, x, y, value, size=SIZE - 4):
        half = text_width(value, size) / 2 + 6
        self.draw.rectangle([self.point(x - half, y - size * 0.65), self.point(x + half, y + size * 0.65)], fill=WHITE)
        self.text(x, y, value, size)

    def head(self, tip, origin, style="flecha"):
        """Punta en `tip`, orientada desde `origin`: flecha llena o abierta, triángulo hueco o rombo."""
        angle = math.atan2(tip[1] - origin[1], tip[0] - origin[0])

        def at(back, side):
            return (tip[0] - back * math.cos(angle) - side * math.sin(angle), tip[1] - back * math.sin(angle) + side * math.cos(angle))

        if style == "flecha":
            self.polygon([tip, at(16, 7), at(16, -7)], fill=LINE, width=1)
        elif style == "abierta":
            self.line([at(15, 8), tip, at(15, -8)])
        elif style == "triangulo":
            self.polygon([tip, at(20, 12), at(20, -12)], fill=WHITE)
        elif style in ("rombo", "rombo_lleno"):
            self.polygon([tip, at(13, 8), at(26, 0), at(13, -8)], fill=LINE if style == "rombo_lleno" else WHITE)

    def png(self) -> bytes:
        small = self.image.resize((self.image.width // SCALE, self.image.height // SCALE), Image.LANCZOS)
        buffer = io.BytesIO()
        small.save(buffer, "PNG", optimize=True)
        return buffer.getvalue()
