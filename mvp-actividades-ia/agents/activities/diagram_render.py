"""Convierte un diagrama ya validado en PNG: flujo/arquitectura y clases UML (por capas) y secuencia."""
import math

from .diagram_canvas import ACCENT, FILL, INK, LINE, SIZE, WHITE, Canvas, text_width, wrap
from .diagram_layout import layout

ROW = 30  # alto de un atributo o método


def _flow_size(node):
    lines = wrap(node["texto"], 250)
    width = max(max(text_width(line) for line in lines) + 44, 150)
    height = len(lines) * SIZE * 1.2 + 34
    if node["forma"] == "decision":
        return (width * 1.45, height * 1.7), lines
    return (width, height), lines


def _class_size(item):
    members = item["atributos"] + item["metodos"]
    width = max([text_width(item["nombre"], bold=True) + 40, 180] + [text_width(value, SIZE - 4) + 28 for value in members])
    body = sum(max(len(group), 1) * ROW + 12 for group in (item["atributos"], item["metodos"]))
    return width, 50 + body


def _border(center, size, shape, toward):
    """Punto del borde de la caja (o del rombo) en dirección a `toward`."""
    dx, dy = toward[0] - center[0], toward[1] - center[1]
    if not dx and not dy:
        return center
    half_w, half_h = size[0] / 2, size[1] / 2
    if shape == "decision":
        factor = 1 / (abs(dx) / half_w + abs(dy) / half_h)
    else:
        factor = min(half_w / abs(dx) if dx else 1e9, half_h / abs(dy) if dy else 1e9)
    return center[0] + dx * factor, center[1] + dy * factor


def _along(points, fraction):
    lengths = [math.dist(a, b) for a, b in zip(points, points[1:])]
    remaining = sum(lengths) * fraction
    for (a, b), length in zip(zip(points, points[1:]), lengths):
        if remaining <= length and length:
            return a[0] + (b[0] - a[0]) * remaining / length, a[1] + (b[1] - a[1]) * remaining / length
        remaining -= length
    return points[-1]


def _overlap(first, second):
    width = min(first[2], second[2]) - max(first[0], second[0])
    height = min(first[3], second[3]) - max(first[1], second[1])
    return width * height if width > 0 and height > 0 else 0


def _place_labels(canvas, labels, boxes):
    """Cada etiqueta se desliza sobre su línea hasta un punto donde no tape otra etiqueta ni una caja."""
    taken = list(boxes)
    for points, value in labels:
        half_w, half_h = text_width(value, SIZE - 4) / 2 + 8, (SIZE - 4) * 0.7

        def area(center):
            return (center[0] - half_w, center[1] - half_h, center[0] + half_w, center[1] + half_h)

        options = [_along(points, fraction) for fraction in (0.5, 0.38, 0.62, 0.27, 0.73, 0.18, 0.82)]
        best = min(options, key=lambda center: sum(_overlap(area(center), other) for other in taken))
        taken.append(area(best))
        canvas.label(*best, value)


def _connectors(canvas, links, routes, sizes, shapes, centers):
    """Cada enlace: (origen, destino, texto, punta_en_origen, punta_en_destino, punteada)."""
    labels = []
    pairs = {(source, target) for source, target, *_ in links}
    for (source, target, label, start_head, end_head, dashed), route in zip(links, routes):
        points = list(route)
        # Ida y vuelta entre las mismas cajas: se separan para que no queden una encima de otra.
        offset = (22 if str(source) < str(target) else -22) if (target, source) in pairs else 0
        points = [(x + offset, y) for x, y in points]
        start_center, end_center = (centers[source][0] + offset, centers[source][1]), (centers[target][0] + offset, centers[target][1])
        points[0] = _border(start_center, sizes[source], shapes.get(source), points[1])
        points[-1] = _border(end_center, sizes[target], shapes.get(target), points[-2])
        canvas.line(points, dashed=dashed)
        if start_head:
            canvas.head(points[0], points[1], start_head)
        if end_head:
            canvas.head(points[-1], points[-2], end_head)
        if label:
            labels.append((points, label))
    boxes = [(x - sizes[key][0] / 2, y - sizes[key][1] / 2, x + sizes[key][0] / 2, y + sizes[key][1] / 2)
             for key, (x, y) in centers.items()]
    _place_labels(canvas, labels, boxes)


def _extent(total, labels):
    """Margen lateral extra para que las etiquetas junto al borde no se corten."""
    return max([text_width(value, SIZE - 4) / 2 for value in labels] + [0])


def render_flow(spec) -> bytes:
    measured = {node["id"]: _flow_size(node) for node in spec["nodos"]}
    sizes = {key: value[0] for key, value in measured.items()}
    centers, routes, total = layout(sizes, [(link["de"], link["a"]) for link in spec["conexiones"]])
    pad = _extent(total, [link["texto"] for link in spec["conexiones"]])
    canvas = Canvas(total[0] + 2 * pad, total[1])
    centers = {key: (x + pad, y) for key, (x, y) in centers.items()}
    routes = [[(x + pad, y) for x, y in route] for route in routes]
    shapes = {node["id"]: node["forma"] for node in spec["nodos"]}
    _connectors(canvas, [(link["de"], link["a"], link["texto"], None, "flecha", False) for link in spec["conexiones"]],
                routes, sizes, shapes, centers)
    for node in spec["nodos"]:
        (x, y), (width, height) = centers[node["id"]], sizes[node["id"]]
        if node["forma"] == "decision":
            canvas.polygon([(x, y - height / 2), (x + width / 2, y), (x, y + height / 2), (x - width / 2, y)], outline=ACCENT)
        else:
            radius = {"inicio_fin": height / 2, "datos": 18}.get(node["forma"], 6)
            canvas.box(x - width / 2, y - height / 2, width, height, radius=radius,
                       outline=ACCENT if node["forma"] == "inicio_fin" else LINE)
        canvas.lines(x, y, measured[node["id"]][1])
    return canvas.png()


def render_classes(spec) -> bytes:
    sizes = {item["id"]: _class_size(item) for item in spec["clases"]}
    links, edges = [], []
    for link in spec["relaciones"]:
        source, target, kind = link["de"], link["a"], link["tipo"]
        if kind == "herencia":  # la superclase va arriba; el triángulo apunta a ella
            links.append((target, source, link["texto"], "triangulo", None, False))
        else:
            start = {"composicion": "rombo_lleno", "agregacion": "rombo"}.get(kind)
            end = "abierta" if kind == "dependencia" else None
            links.append((source, target, link["texto"], start, end, kind == "dependencia"))
        edges.append((links[-1][0], links[-1][1]))
    centers, routes, total = layout(sizes, edges, gap_y=100)
    pad = _extent(total, [link["texto"] for link in spec["relaciones"]])
    canvas = Canvas(total[0] + 2 * pad, total[1])
    centers = {key: (x + pad, y) for key, (x, y) in centers.items()}
    routes = [[(x + pad, y) for x, y in route] for route in routes]
    _connectors(canvas, links, routes, sizes, {}, centers)
    for item in spec["clases"]:
        (x, y), (width, height) = centers[item["id"]], sizes[item["id"]]
        left, top = x - width / 2, y - height / 2
        canvas.box(left, top, width, height, fill=WHITE, radius=4)
        canvas.box(left, top, width, 50, fill=FILL, radius=4)
        canvas.text(x, top + 25, item["nombre"], bold=True)
        cursor = top + 50
        for group in (item["atributos"], item["metodos"]):
            canvas.line([(left, cursor), (left + width, cursor)])
            for index, value in enumerate(group):
                canvas.text(left + 12, cursor + 6 + ROW * index + ROW / 2, value, SIZE - 4, color=INK, anchor="lm")
            cursor += max(len(group), 1) * ROW + 12
    return canvas.png()


def render_sequence(spec) -> bytes:
    people = spec["participantes"]
    index = {item["id"]: position for position, item in enumerate(people)}
    names = {item["id"]: wrap(item["nombre"], 190, bold=True) for item in people}
    widths = [max(max(text_width(line, bold=True) for line in names[item["id"]]) + 36, 140) for item in people]
    gaps = [(widths[i] + widths[i + 1]) / 2 + 40 for i in range(len(people) - 1)]
    for message in spec["mensajes"]:
        low, high = sorted((index[message["de"]], index[message["a"]]))
        needed = text_width(message["texto"], SIZE - 4) + 44
        if low == high:
            if low < len(gaps):
                gaps[low] = max(gaps[low], needed + 50)
            continue
        missing = needed - sum(gaps[low:high])
        if missing > 0:
            gaps[low:high] = [gap + missing / (high - low) for gap in gaps[low:high]]
    xs = [widths[0] / 2]
    for gap in gaps:
        xs.append(xs[-1] + gap)
    head = max(len(value) for value in names.values()) * SIZE * 1.2 + 26
    steps, cursor = [], head + 56
    for message in spec["mensajes"]:
        steps.append(cursor)
        cursor += 96 if message["de"] == message["a"] else 62
    last = spec["mensajes"][-1]
    overflow = text_width(last["texto"], SIZE - 4) + 80 if any(m["de"] == m["a"] == people[-1]["id"] for m in spec["mensajes"]) else 0
    canvas = Canvas(max(xs[-1] + widths[-1] / 2, xs[-1] + overflow), cursor)
    for item, x, width in zip(people, xs, widths):
        canvas.line([(x, head), (x, cursor)], dashed=True, width=1)
        canvas.box(x - width / 2, 0, width, head)
        canvas.lines(x, head / 2, names[item["id"]], bold=True)
    for message, y in zip(spec["mensajes"], steps):
        start, end = xs[index[message["de"]]], xs[index[message["a"]]]
        style = "abierta" if message["retorno"] else "flecha"
        if start == end:
            path = [(start, y - 10), (start + 46, y - 10), (start + 46, y + 30), (start, y + 30)]
            canvas.line(path, dashed=message["retorno"])
            canvas.head(path[-1], path[-2], style)
            canvas.text(start + 58, y + 10, message["texto"], SIZE - 4, anchor="lm")
            continue
        canvas.line([(start, y), (end, y)], dashed=message["retorno"])
        canvas.head((end, y), (start, y), style)
        canvas.text((start + end) / 2, y - 17, message["texto"], SIZE - 4)
    return canvas.png()


def suggested_size(width_px: int) -> str:
    """Tamaño en el documento para que la letra del diagrama quede legible sin verse gigante (≈0,12 mm por píxel)."""
    return "pequena" if width_px <= 560 else "mediana" if width_px <= 950 else "completa"


def render_diagram(spec: dict) -> bytes:
    return {"flujo": render_flow, "clases": render_classes, "secuencia": render_sequence}[spec["tipo"]](spec)
