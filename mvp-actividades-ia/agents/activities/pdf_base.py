"""Base común de todos los PDF: hoja UDP (logo, facultad, línea, numeración), tipografía y bloques reutilizables."""
import io
import json
import re
from pathlib import Path

from fpdf import FPDF
from fpdf.enums import MethodReturnValue
from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "assets"
INSTITUTION = json.loads((Path(__file__).resolve().parent.parent / "catalog" / "institution.json").read_text(encoding="utf-8"))
INK, MUTED, RULE, CODE_BG, RED = (0, 0, 0), (110, 110, 110), (170, 170, 170), (242, 241, 234), (200, 0, 0)
KEY_COLOR, COMMENT_COLOR, STRING_COLOR, NUMBER_COLOR = (214, 0, 120), (0, 140, 0), (150, 30, 200), (0, 90, 200)
FENCE = re.compile(r"```[\w+#.-]*[ \t]*\n?(.*?)```", re.DOTALL)
LIST_ITEM = re.compile(r"^\s*(?:[-*•▪]|\d+[.)])\s+(.*)$")
KEYWORDS = set("""abstract assert boolean break byte case catch char class const continue default do double else enum extends
final finally float for if implements import instanceof int interface long new null package private protected public
return short static super switch this throw throws try void volatile while True False None and or not def lambda from
with yield pass elif except del global var let function async await struct typedef include""".split())
TOKEN = re.compile(r"(//.*|#.*|/\*.*?\*/)|(\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*')|\b([A-Za-z_]\w*)\b|(\b\d+(?:\.\d+)?\b)")


IMAGE_WIDTHS = {"pequena": 0.4, "mediana": 0.65, "completa": 1.0}
MAX_IMAGE_HEIGHT = 170  # mm: los diagramas de flujo son altos


def image_box(content: bytes, size: str, available_width: float) -> tuple[float, float]:
    """Ancho y alto en mm de una imagen, respetando su proporción (lo comparten el PDF y el Word)."""
    with Image.open(io.BytesIO(content)) as image:
        ratio = image.height / image.width
    width = available_width * IMAGE_WIDTHS[size]
    if width * ratio > MAX_IMAGE_HEIGHT:
        width = MAX_IMAGE_HEIGHT / ratio
    return width, width * ratio


LOGO_WIDTH, LOGO_HEIGHT = 52, 16  # mm: caja del logo en el encabezado


def logo_box(content: bytes) -> tuple[float, float]:
    """Un logo propio de cualquier proporción cabe en la misma caja que el de la institución."""
    with Image.open(io.BytesIO(content)) as image:
        ratio = image.height / image.width
    width = min(LOGO_WIDTH, LOGO_HEIGHT / ratio)
    return width, width * ratio


def figure_caption(number: int, caption: str | None) -> str:
    """«Figura 2. Texto»: numerar permite que las preguntas citen la figura correcta."""
    rest = re.sub(r"^\s*figura\s*\d*\s*[.:\-]?\s*", "", caption or "", flags=re.IGNORECASE)
    return f"Figura {number}. {rest}" if rest else f"Figura {number}"


def fmt(value) -> str:
    """Número en formato chileno: 7 · 3,5 · 0,35."""
    return f"{round(float(value), 2):g}".replace(".", ",")


class UdpPdf(FPDF):
    def __init__(self, orientation: str = "P", logo: bytes | None = None):
        super().__init__(orientation=orientation, format="A4")
        for style, name in (("", "Regular"), ("B", "Bold"), ("I", "Italic"), ("BI", "BoldItalic")):
            self.add_font("Sans", style, str(ASSETS / "fonts" / f"LiberationSans-{name}.ttf"))
        for style, name in (("", "Regular"), ("B", "Bold")):
            self.add_font("Mono", style, str(ASSETS / "fonts" / f"LiberationMono-{name}.ttf"))
        self.set_margins(20, 36, 20)
        self.set_auto_page_break(auto=True, margin=18)
        self.set_text_color(*INK)
        self.figures = 0
        self.logo = logo

    # ----- hoja institucional -----
    def header(self):
        if self.logo:
            width, height = logo_box(self.logo)
            self.image(io.BytesIO(self.logo), x=20, y=9, w=width, h=height)
        else:
            self.image(str(ASSETS / INSTITUTION["logos"][0]["archivo"]), x=20, y=9, w=LOGO_WIDTH)
        self.set_font("Sans", size=10)
        self.set_text_color(*INK)
        self.set_xy(self.l_margin, 15)
        self.cell(self.epw, 6, INSTITUTION["facultad"], align="R")
        self.set_draw_color(*RULE)
        self.set_line_width(0.3)
        self.line(self.l_margin, 27, self.w - self.r_margin, 27)
        self.set_y(36)

    def footer(self):
        self.set_y(-13)
        self.set_font("Sans", size=9)
        self.set_text_color(*MUTED)
        self.cell(0, 5, str(self.page_no()), align="C")
        self.set_text_color(*INK)

    # ----- imágenes -----
    def pictures(self, references: list[dict], contents: dict):
        for reference in references:
            content = contents.get(reference["id"])
            if not content:
                continue
            width, height = image_box(content, reference["tamano"], self.epw)
            self.figures += 1
            caption = figure_caption(self.figures, reference.get("leyenda"))
            extra = 12
            room = self.page_break_trigger - self.get_y() - extra
            if height > room:
                if room >= height * 0.8:  # cabe achicándola un poco: mejor que dejar media hoja en blanco
                    width, height = width * room / height, room
                else:
                    self.add_page()
            self.ln(2)
            top = self.get_y()
            self.image(io.BytesIO(content), x=self.l_margin + (self.epw - width) / 2, y=top, w=width, h=height,
                       alt_text=reference["descripcion"])
            self.set_y(top + height + 1.5)
            self.text_block(caption, size=9, style="I", align="C", color=MUTED, line=4.5)
            self.ln(2)

    # ----- texto -----
    def text_block(self, value: str, size: float = 11, style: str = "", align: str = "J", line: float = 5.3,
                   color=INK, indent: float = 0):
        self.set_font("Sans", style, size)
        self.set_text_color(*color)
        self.set_x(self.l_margin + indent)
        self.multi_cell(self.epw - indent, line, value, align=align, new_x="LMARGIN", new_y="NEXT")
        self.set_text_color(*INK)

    def heading(self, value: str, size: float = 12, style: str = "B", align: str = "L", space: float = 3):
        self.ln(space)
        self.text_block(value, size=size, style=style, align=align, line=6)
        self.ln(1.5)

    def list_items(self, items: list[str], marker: str = "●", numbered: bool = False, size: float = 11, indent: float = 6):
        for number, item in enumerate(items, start=1):
            label = f"{number}.-" if numbered else marker
            gap = 8 if numbered else 6
            self.set_font("Sans", size=size)
            self.set_x(self.l_margin + indent)
            top = self.get_y()
            self.cell(gap, 5.3, label)
            self.set_xy(self.l_margin + indent + gap, top)
            self.multi_cell(self.epw - indent - gap, 5.3, item, align="J", new_x="LMARGIN", new_y="NEXT")
            self.ln(1.6)

    def rich(self, value: str, size: float = 11, color=INK):
        """Texto del entregable: párrafos, listas con viñeta y bloques de código entre triple acento grave."""
        position = 0
        for match in FENCE.finditer(value):
            self._prose(value[position:match.start()], size, color)
            self.code(match.group(1).strip("\n"))
            position = match.end()
        self._prose(value[position:], size, color)

    def _prose(self, value: str, size: float, color):
        for paragraph in re.split(r"\n\s*\n", value.strip("\n")):
            lines = [line for line in paragraph.split("\n") if line.strip()]
            if not lines:
                continue
            if all(LIST_ITEM.match(line) for line in lines):
                self.set_text_color(*color)
                self.list_items([LIST_ITEM.match(line).group(1) for line in lines], size=size)
            elif len(lines) == 1 and lines[0].rstrip().endswith(":") and len(lines[0]) <= 70:
                self.text_block(lines[0], size=size, style="B", align="L", color=color)
                self.ln(1.2)
            else:
                self.text_block("\n".join(lines), size=size, color=color)
                self.ln(2.2)

    # ----- código con numeración y colores -----
    def code(self, block: str):
        size, height = 8, 4.1
        self.set_font("Mono", size=size)
        width = self.epw - 9
        columns = max(20, int(width / self.get_string_width("M")))
        self.ln(1)
        number = 0
        for source in block.split("\n"):
            number += 1
            indent = len(source) - len(source.lstrip(" "))
            chunks = [source[:columns]] + [" " * (indent + 2) + source[start:start + columns - indent - 2]
                                           for start in range(columns, len(source), columns - indent - 2)]
            for chunk_number, chunk in enumerate(chunks):
                self._code_line(str(number) if chunk_number == 0 else "", chunk, height, size)
        self.set_font("Sans", size=11)
        self.ln(3)

    def _code_line(self, label: str, line: str, height: float, size: float):
        if self.get_y() + height > self.page_break_trigger:
            self.add_page()
        top = self.get_y()
        self.set_fill_color(*CODE_BG)
        self.rect(self.l_margin, top, self.epw, height, style="F")
        self.set_font("Mono", size=6)
        self.set_text_color(*MUTED)
        self.set_xy(self.l_margin, top)
        self.cell(6, height, label, align="R")
        self.set_font("Mono", size=size)
        self.set_xy(self.l_margin + 9, top)
        position = 0
        for match in TOKEN.finditer(line):
            if match.start() > position:
                self._code_piece(line[position:match.start()], INK, height)
            comment, string, word, number = match.groups()
            if comment or string or number or word in KEYWORDS:
                color = COMMENT_COLOR if comment else STRING_COLOR if string else NUMBER_COLOR if number else KEY_COLOR
                self._code_piece(match.group(0), color, height)
            else:
                self._code_piece(match.group(0), INK, height)
            position = match.end()
        if position < len(line):
            self._code_piece(line[position:], INK, height)
        self.set_text_color(*INK)
        self.set_xy(self.l_margin, top + height)

    def _code_piece(self, piece: str, color, height: float):
        self.set_text_color(*color)
        self.write(height, piece)

    # ----- recuadro (ejemplos) -----
    def measure(self, value: str, width: float, size: float, line: float, style: str = "") -> float:
        self.set_font("Sans", style, size)
        return self.multi_cell(width, line, value, dry_run=True, output=MethodReturnValue.HEIGHT, align="J")

    def box(self, rows: list[tuple[str, str]], size: float = 10.5, line: float = 5):
        """Recuadro con filas (texto, estilo): las filas se mantienen juntas en la misma página cuando caben."""
        inner, pad = self.epw - 6, 3
        heights = [self.measure(text, inner, size, line, style) + 2.4 for text, style in rows]
        total = sum(heights) + 2 * pad - 2.4
        if self.get_y() + total > self.page_break_trigger and total < self.h - 80:
            self.add_page()
        top = self.get_y()
        self.set_y(top + pad)
        for (text, style), height in zip(rows, heights):
            self.set_x(self.l_margin + 3)
            self.set_font("Sans", style, size)
            self.multi_cell(inner, line, text, align="J", new_x="LMARGIN", new_y="NEXT")
            self.ln(2.4)
        bottom = self.get_y() - 2.4 + pad
        self.set_draw_color(*INK)
        self.set_line_width(0.4)
        self.rect(self.l_margin, top, self.epw, max(bottom - top, 6))
        self.set_y(bottom + 3)

    def rule(self, space: float = 2):
        self.ln(space)
        self.set_draw_color(*INK)
        self.set_line_width(0.3)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.ln(space)
