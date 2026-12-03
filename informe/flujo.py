# Genera flujogramas SVG (formato estándar: terminal, proceso, decisión, entrada/salida).
# Uso: from flujo import chart; chart([...]) -> str con <svg>
import html, textwrap

CX = 200          # centro de la columna principal
BW = 300          # ancho de cajas principales
SX, SW = 440, 230 # caja lateral
LANE0 = 700       # carriles de retorno
GAP = 34
LH = 17           # alto de línea de texto


def wrap(t, n):
    out = []
    for part in t.split('\n'):
        out += textwrap.wrap(part, n) or ['']
    return out


def text(lines, x, ymid, cls='t'):
    y0 = ymid - (len(lines) - 1) * LH / 2 + 4.5
    spans = ''.join(f'<tspan x="{x}" y="{y0 + i * LH:.1f}">{html.escape(l)}</tspan>' for i, l in enumerate(lines))
    return f'<text class="{cls}" text-anchor="middle">{spans}</text>'


def chart(nodes, label='Flujograma'):
    """nodes: lista de dicts {k: start|end|proc|io|dec, t: texto, main: 'Sí', side: {'label','t','to'(índice o None),'kind'}}"""
    parts = []
    y = 16
    geo = []
    for n in nodes:
        k = n['k']
        if k == 'dec':
            lines = wrap(n['t'], 24)
            h = max(84, 34 + LH * len(lines))
        else:
            lines = wrap(n['t'], 38 if k != 'io' else 34)
            h = 20 + LH * len(lines)
            if k in ('start', 'end'):
                h = max(h, 38)
        geo.append({'y': y, 'h': h, 'lines': lines})
        y += h + GAP
    total_h = y - GAP + 16

    # cajas laterales (se calculan antes para saber el alto total)
    side_boxes = []
    for i, n in enumerate(nodes):
        if n['k'] == 'dec' and n.get('side'):
            g = geo[i]
            sl = wrap(n['side']['t'], 30)
            sh = 20 + LH * len(sl)
            sy = g['y'] + g['h'] / 2 - sh / 2
            side_boxes.append((i, sy, sh, sl))
            total_h = max(total_h, sy + sh + 16)

    lane = 0
    width = LANE0 + 20
    defs = ('<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
            '<path d="M0,0 L10,5 L0,10 z" class="ah"/></marker></defs>')
    # conectores principales
    for i in range(len(nodes) - 1):
        a, b = geo[i], geo[i + 1]
        y1 = a['y'] + a['h']
        y2 = b['y']
        parts.append(f'<line class="ln" x1="{CX}" y1="{y1}" x2="{CX}" y2="{y2 - 1}" marker-end="url(#ah)"/>')
        if nodes[i]['k'] == 'dec':
            parts.append(f'<text class="lb" x="{CX + 8}" y="{y1 + 16}">{html.escape(nodes[i].get("main", "No"))}</text>')

    # nodos
    for n, g in zip(nodes, geo):
        k, y0, h, lines = n['k'], g['y'], g['h'], g['lines']
        x0 = CX - BW / 2
        if k in ('start', 'end'):
            w = min(BW, max(140, 16 + 7.4 * max(len(l) for l in lines)))
            parts.append(f'<rect class="n-term" x="{CX - w / 2}" y="{y0}" width="{w}" height="{h}" rx="{h / 2}"/>')
            parts.append(text(lines, CX, y0 + h / 2, 't t-term'))
        elif k == 'proc':
            parts.append(f'<rect class="n-proc" x="{x0}" y="{y0}" width="{BW}" height="{h}" rx="4"/>')
            parts.append(text(lines, CX, y0 + h / 2))
        elif k == 'io':
            s = 16
            pts = f'{x0 + s},{y0} {x0 + BW},{y0} {x0 + BW - s},{y0 + h} {x0},{y0 + h}'
            parts.append(f'<polygon class="n-io" points="{pts}"/>')
            parts.append(text(lines, CX, y0 + h / 2))
        elif k == 'dec':
            pts = f'{CX},{y0} {x0 + BW},{y0 + h / 2} {CX},{y0 + h} {x0},{y0 + h / 2}'
            parts.append(f'<polygon class="n-dec" points="{pts}"/>')
            parts.append(text(lines, CX, y0 + h / 2))

    # ramas laterales
    for (i, sy, sh, sl) in side_boxes:
        n, g = nodes[i], geo[i]
        sd = n['side']
        ym = g['y'] + g['h'] / 2
        x_right = CX + BW / 2
        parts.append(f'<line class="ln" x1="{x_right}" y1="{ym}" x2="{SX - 1}" y2="{ym}" marker-end="url(#ah)"/>')
        parts.append(f'<text class="lb" x="{x_right + 10}" y="{ym - 7}">{html.escape(sd.get("label", "Sí"))}</text>')
        cls = 'n-err' if sd.get('to') is None and sd.get('kind') != 'ok' else 'n-proc'
        parts.append(f'<rect class="{cls}" x="{SX}" y="{sy}" width="{SW}" height="{sh}" rx="4"/>')
        parts.append(text(sl, SX + SW / 2, sy + sh / 2))
        to = sd.get('to')
        if to is not None:
            lx = LANE0 + lane * 14
            lane += 1
            width = max(width, lx + 20)
            tg = geo[to]
            ty = tg['y'] - 12
            parts.append(f'<polyline class="ln" points="{SX + SW},{ym} {lx},{ym} {lx},{ty} {CX + 3},{ty}" marker-end="url(#ah)"/>')
    svg = (f'<svg class="flow" viewBox="0 0 {width} {total_h:.0f}" role="img" aria-label="{html.escape(label)}">'
           f'{defs}{"".join(parts)}</svg>')
    return svg
