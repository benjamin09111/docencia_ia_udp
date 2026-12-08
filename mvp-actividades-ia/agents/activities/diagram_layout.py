"""Ubicación por capas de un grafo dirigido (de arriba hacia abajo). Lógica pura, sin dibujo.

Pasos: invertir las aristas que cierran ciclos, asignar capas, crear puntos intermedios para las aristas largas,
ordenar cada capa para reducir cruces y acercar cada caja a sus vecinas.
"""
GAP_X = 56
DUMMY_WIDTH = 24


def _break_cycles(ids, edges):
    """Devuelve las aristas sin ciclos como (arriba, abajo, invertida)."""
    outgoing = {node: [] for node in ids}
    for index, (source, target) in enumerate(edges):
        outgoing[source].append((target, index))
    state, reversed_edges, order = {}, set(), []

    def visit(node):
        state[node] = "open"
        order.append(node)
        for target, index in outgoing[node]:
            if state.get(target) == "open":
                reversed_edges.add(index)
            elif target not in state:
                visit(target)
        state[node] = "done"

    incoming = {target for _, target in edges}
    for node in [item for item in ids if item not in incoming] + list(ids):
        if node not in state:
            visit(node)
    flat = [(target, source, True) if index in reversed_edges else (source, target, False)
            for index, (source, target) in enumerate(edges)]
    return flat, order


def _layers(ids, flat):
    layer = {node: 0 for node in ids}
    for _ in range(len(ids)):
        for upper, lower, _flag in flat:
            layer[lower] = max(layer[lower], layer[upper] + 1)
    return layer


def _order(rows, neighbours):
    for sweep in range(6):
        sequence = rows[1:] if sweep % 2 == 0 else rows[-2::-1]
        for row in sequence:
            position = {node: index for other in rows for index, node in enumerate(other)}

            def weight(node):
                linked = [position[item] for item in neighbours[node][sweep % 2]]
                return sum(linked) / len(linked) if linked else position[node]

            row.sort(key=weight)


def _horizontal(rows, neighbours, width):
    x = {}
    for row in rows:
        cursor = 0
        for node in row:
            x[node] = cursor + width[node] / 2
            cursor += width[node] + GAP_X

    def separate(row, wanted):
        left, right = list(wanted), list(wanted)
        for index in range(1, len(row)):
            minimum = (width[row[index - 1]] + width[row[index]]) / 2 + GAP_X
            left[index] = max(left[index], left[index - 1] + minimum)
        for index in range(len(row) - 2, -1, -1):
            minimum = (width[row[index + 1]] + width[row[index]]) / 2 + GAP_X
            right[index] = min(right[index], right[index + 1] - minimum)
        return [(a + b) / 2 for a, b in zip(left, right)]

    for sweep in range(8):
        for row in (rows if sweep % 2 == 0 else rows[::-1]):
            wanted = []
            for node in row:
                linked = [x[item] for item in neighbours[node][sweep % 2] or neighbours[node][1 - sweep % 2]]
                wanted.append(sum(linked) / len(linked) if linked else x[node])
            for node, value in zip(row, separate(row, wanted)):
                x[node] = value
    return x


def layout(sizes: dict, edges: list, gap_y: int = 90):
    """`sizes`: {id: (ancho, alto)}; `edges`: [(origen, destino)]. Devuelve centros, rutas y tamaño total."""
    ids = list(sizes)
    flat, discovery = _break_cycles(ids, edges)
    layer = _layers(ids, flat)
    rows = [[] for _ in range(max(layer.values()) + 1)]
    for node in discovery:
        rows[layer[node]].append(node)
    width = {node: size[0] for node, size in sizes.items()}
    neighbours = {node: ([], []) for node in ids}  # (de la capa superior, de la capa inferior)
    chains = []
    for index, (upper, lower, flipped) in enumerate(flat):
        chain = [upper]
        for level in range(layer[upper] + 1, layer[lower]):
            dummy = ("punto", index, level)
            rows[level].append(dummy)
            width[dummy], neighbours[dummy] = DUMMY_WIDTH, ([], [])
            chain.append(dummy)
        chain.append(lower)
        for first, second in zip(chain, chain[1:]):
            neighbours[second][0].append(first)
            neighbours[first][1].append(second)
        chains.append((chain, flipped))
    _order(rows, neighbours)
    x = _horizontal(rows, neighbours, width)
    shift = min(x[node] - width[node] / 2 for node in x)
    centers, top = {}, 0
    for row in rows:
        height = max((sizes[node][1] for node in row if node in sizes), default=0)
        for node in row:
            centers[node] = (x[node] - shift, top + height / 2)
        top += height + gap_y
    routes = []
    for chain, flipped in chains:
        points = [centers[node] for node in chain]
        routes.append(points[::-1] if flipped else points)
    total_width = max(centers[node][0] + width[node] / 2 for node in centers)
    return {node: centers[node] for node in ids}, routes, (total_width, top - gap_y)
