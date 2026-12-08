"""Read CAD stroke-font room numbers using a few reviewed vector glyph samples."""
import json
import hashlib
import math
from pathlib import Path

import pymupdf


def stroke_points(page, drawing):
    points = []
    for item in drawing['items']:
        if item[0] == 'l':
            points.extend(point * page.rotation_matrix for point in item[1:3])
        elif item[0] == 'c':
            control = [point * page.rotation_matrix for point in item[1:5]]
            for step in range(17):
                t = step / 16
                weights = ((1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3)
                points.append(pymupdf.Point(sum(weight * point.x for weight, point in zip(weights, control)),
                                            sum(weight * point.y for weight, point in zip(weights, control))))
    return points


def bitmap(page, drawings):
    segments = []
    for drawing in drawings:
        for item in drawing['items']:
            if item[0] == 'l':
                a, b = (point * page.rotation_matrix for point in item[1:3])
                segments.append(((a.x, a.y), (b.x, b.y)))
            elif item[0] == 'c':
                control = [point * page.rotation_matrix for point in item[1:5]]
                samples = []
                for step in range(17):
                    t = step / 16
                    weights = ((1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3)
                    samples.append((sum(weight * point.x for weight, point in zip(weights, control)),
                                    sum(weight * point.y for weight, point in zip(weights, control))))
                segments.extend(zip(samples, samples[1:]))
    xs = [point[0] for segment in segments for point in segment]
    ys = [point[1] for segment in segments for point in segment]
    if not segments or max(ys) == min(ys):
        return set()
    x0, y0, height = min(xs), min(ys), max(ys) - min(ys)
    pixels = set()
    for a, b in segments:
        steps = max(1, round(math.dist(a, b) / height * 30))
        for index in range(steps + 1):
            t = index / steps
            pixels.add((round(((1 - t) * a[0] + t * b[0] - x0) / height * 20),
                        round(((1 - t) * a[1] + t * b[1] - y0) / height * 20)))
    return pixels


def templates(sample_path):
    sample = json.loads(Path(sample_path).read_text())
    result = {}
    for source in [sample, *sample.get('additional', [])]:
        if source.get('sha256') and hashlib.sha256(Path(source['pdf']).read_bytes()).hexdigest() != source['sha256']:
            raise ValueError(f"{source['pdf']}: vector font source changed; review glyph path IDs")
        page = pymupdf.open(source['pdf'])[source.get('page', 1) - 1]
        drawings = page.get_drawings()
        for digit, indices in source['glyphs'].items():
            result.setdefault(digit, []).append(bitmap(page, [drawings[index] for index in indices]))
    return result


def similarity(a, b):
    """Allow one raster cell of CAD drafting/scale rounding without rotating glyphs."""
    near_a = {(x + dx, y + dy) for x, y in a for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    near_b = {(x + dx, y + dy) for x, y in b for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    return (sum(pixel in near_b for pixel in a) / len(a) + sum(pixel in near_a for pixel in b) / len(b)) / 2


def stroke_glyphs(page):
    paths = []
    for index, drawing in enumerate(page.get_drawings()):
        if drawing['type'] != 's' or not all(item[0] in ('l', 'c') for item in drawing['items']):
            continue
        points = stroke_points(page, drawing)
        if not points:
            continue
        bounds = pymupdf.Rect(min(point.x for point in points), min(point.y for point in points),
                              max(point.x for point in points), max(point.y for point in points))
        width = drawing['width'] or 0
        if (0.18 < width < 0.4 and bounds.width <= 6 and bounds.height <= 6 and max(bounds.width, bounds.height) >= 2):
            paths.append((index, bounds, drawing))
    glyphs = []
    current = []
    for path in paths:
        if current and (path[0] != current[-1][0] + 1 or abs(path[1].y0 - current[0][1].y0) > 0.2 or
                        path[1].x0 > max(item[1].x1 for item in current) - 0.05):
            glyphs.append(current)
            current = []
        current.append(path)
    if current:
        glyphs.append(current)
    return glyphs


def vector_labels(page, font, floor=None):
    glyphs = stroke_glyphs(page)
    runs = []
    current = []
    for glyph in glyphs:
        if current and (glyph[0][0] != current[-1][-1][0] + 1 or
                        abs(glyph[0][1].y0 - current[0][0][1].y0) > 0.2 or
                        glyph[0][1].x0 - max(item[1].x1 for item in current[-1]) > 4):
            if len(current) >= 4:
                runs.append(current)
            current = []
        current.append(glyph)
    if len(current) >= 4:
        runs.append(current)
    result = []
    for run in runs:
        recognized = []
        for glyph in run[:4]:
            pixels = bitmap(page, [item[2] for item in glyph])
            scores = sorted(((max(len(pixels & sample) / len(pixels | sample) for sample in samples), digit)
                             for digit, samples in font.items() if digit.isdigit()), reverse=True)
            if scores[0][0] < 0.68 or scores[0][0] - scores[1][0] < 0.12:
                scores = sorted(((max(similarity(pixels, sample) for sample in samples), digit)
                                 for digit, samples in font.items() if digit.isdigit()), reverse=True)
                if scores[0][0] < 0.87 or scores[0][0] - scores[1][0] < 0.08:
                    break
            recognized.append(scores[0])
        if len(recognized) != 4:
            continue
        room = ''.join(digit for _, digit in recognized)
        if len(run) > 4 and 'A' in font:
            suffix = bitmap(page, [item[2] for glyph in run[4:] for item in glyph])
            if max(similarity(suffix, sample) for sample in font['A']) >= 0.85:
                room += 'A'
        if floor and room[0] != floor:
            continue
        bounds = [min(item[1].x0 for glyph in run[:4] for item in glyph),
                  min(item[1].y0 for glyph in run[:4] for item in glyph),
                  max(item[1].x1 for glyph in run[:4] for item in glyph),
                  max(item[1].y1 for glyph in run[:4] for item in glyph)]
        result.append({'room': room, 'point': [round((bounds[0] + bounds[2]) / 2, 2), round((bounds[1] + bounds[3]) / 2, 2)],
                       'source': 'pdf-vector-glyph', 'confidence': round(min(score for score, _ in recognized), 3)})
    return result
