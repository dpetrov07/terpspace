"""Photo-guided hard surfaces, modeled in inches before catalog normalization."""

from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
import trimesh


def finish(hex_color, roughness, opacity=1, texture=None):
    rgb = np.array([int(hex_color[i:i + 2], 16) for i in (0, 2, 4)]) / 255
    return trimesh.visual.material.PBRMaterial(
        baseColorFactor=[*np.rint(255 * rgb**2.2).astype(int), round(255 * opacity)],
        baseColorTexture=texture, roughnessFactor=roughness, metallicFactor=0,
        alphaMode="BLEND" if opacity < 1 else "OPAQUE",
    )


def ring(y, w, d, radius):
    radius = min(radius, w / 2, d / 2)
    corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    theta = np.deg2rad(np.arange(4)[:, None] * 90 + np.linspace(0, 90, 7))
    x, z = np.array(corners).T * np.array([[w / 2 - radius], [d / 2 - radius]])
    return np.column_stack(((x[:, None] + radius * np.cos(theta)).ravel(), np.full(theta.size, y),
                            (z[:, None] + radius * np.sin(theta)).ravel()))


def molded(profile, material, grain=None):
    rings = [ring(*level) for level in profile]
    n = len(rings[0])
    faces = []
    for k in range(len(rings) - 1):
        a = k * n + np.arange(n)
        b = k * n + (np.arange(n) + 1) % n
        faces.extend(np.vstack((np.column_stack((a, b, a + n)),
                                np.column_stack((b, b + n, a + n)))))
    # The two caps close the profile, including the inside floor of a hollow bin.
    for k in (0, len(rings) - 1):
        first = k * n
        faces.extend((first, first + i, first + i + 1) for i in range(1, n - 1))
    mesh = trimesh.Trimesh(vertices=np.vstack(rings), faces=faces)
    mesh.fix_normals()
    mesh.unmerge_vertices()
    coordinates = mesh.vertices
    uv = np.zeros((len(coordinates), 2))
    if grain:
        axes = mesh.face_normals.repeat(3, axis=0)
        top = abs(axes[:, 1]) > .65
        side = abs(axes[:, 0]) > abs(axes[:, 2])
        uv = np.column_stack((np.where(side, coordinates[:, 2], coordinates[:, 0]),
                              np.where(top, coordinates[:, 2], coordinates[:, 1]))) / [23, 19] + .5
        if grain == "vertical":
            uv[~top] = uv[~top, ::-1]
    # Keep the caps planar and smooth the molded corners and profile transitions.
    normals = mesh.face_normals.repeat(3, axis=0)
    curved = abs(normals[:, 1]) < .999
    if np.any(curved):
        shell = trimesh.Trimesh(vertices=coordinates.copy(), faces=mesh.faces.copy())
        lookup = {tuple(v): normal for v, normal in zip(shell.vertices, shell.vertex_normals)}
        normals[curved] = [lookup[tuple(v)] for v in coordinates[curved]]
    mesh.vertex_normals = normals
    mesh.visual = trimesh.visual.TextureVisuals(uv=uv, material=material)
    return mesh


def box(scene, material, center, size, radius=.05, grain=None):
    x, y, z = center
    w, h, d = size
    b = min(radius, w * .24, h * .24, d * .24)
    bottom, top = y - h / 2, y + h / 2
    mesh = molded([
        (bottom, w - b, d - b, b), (bottom + b / 2, w, d, b * 1.5),
        (top - b / 2, w, d, b * 1.5), (top, w - b, d - b, b),
    ], material, grain)
    scene.add_geometry(mesh.apply_translation([x, 0, z]))


def shell(scene, material, bottom, top, base, mouth, radius, rim=.18, wall=.10, center_z=0):
    a, b = base
    w, d = mouth
    shape = [
        (bottom, a - .18, b - .18, radius * .8),
        (bottom + .16, a, b, radius * .85),
        (top - rim, w - .36, d - .36, radius),
        (top - rim * .65, w, d, radius),
        (top, w, d, radius),
        (top, w - 2 * wall, d - 2 * wall, radius * .93),
        (bottom + .14, a - 2 * wall, b - 2 * wall, radius * .77),
    ]
    scene.add_geometry(molded(shape, material).apply_translation([0, 0, center_z]))


def wheel(scene, x, z, height, material, axle="x"):
    axis = [1, 0, 0] if axle == "x" else [0, 0, 1]
    for side in (-1, 1):
        center = np.array([x, height / 2, z]) + np.array(axis) * side * height * .16
        delta = np.array(axis) * height * .13
        mesh = trimesh.creation.cylinder(radius=height / 2, segment=[center - delta, center + delta], sections=20)
        mesh.visual = trimesh.visual.TextureVisuals(uv=np.zeros((len(mesh.vertices), 2)), material=material)
        scene.add_geometry(mesh)


def tote(scene, w, h, d, spec):
    body = finish(spec["body"], .29, spec.get("opacity", 1))
    lid = finish(spec["lid"], .32, spec.get("lidOpacity", 1))
    radius = spec.get("corner", 1.05)
    a, b = spec["bottom"]
    cap = spec.get("lidHeight", .55)
    shell(scene, body, 0, h - cap * .70, (a, b), (w - .50, d - .50), radius, rim=.35)
    edge = spec.get("lip", 1)
    recess = spec.get("recess", .27)
    scene.add_geometry(molded([
        (h - cap, w - .17, d - .17, radius),
        (h - cap + .10, w, d, radius),
        (h - .08, w, d, radius),
        (h, w - .18, d - .18, radius),
        (h, w - edge * 1.55, d - edge * 1.55, radius * .60),
        (h - recess, w - edge * 2, d - edge * 2, radius * .42),
    ], lid))
    if spec.get("reinforced"):
        for x in (-.28, -.10, .10, .28):
            for off in (-.21, 0, .21):
                box(scene, lid, (x * w + off, h - recess + .025, 0), (.14, .16, d - 2.65), .045)
        for side in (-1, 1):
            for x in (-.29, -.10, .10, .29):
                box(scene, lid, (x * w, h - recess + .12, side * (d / 2 - .98)),
                    (.53, .24, .72), .085)
                low = np.array([x * a, .28, side * (b / 2 - .10)])
                top = np.array([x * (w - .7), h - cap - .15, side * (d / 2 - .73)])
                rib = molded([(0, .70, .39, .17), (np.linalg.norm(top - low), .90, .43, .19)], body)
                rib.apply_transform(trimesh.geometry.align_vectors([0, 1, 0], top - low))
                scene.add_geometry(rib.apply_translation(low))
    if latch_color := spec.get("latch"):
        latch = finish(latch_color, .38)
        for side in (-1, 1):
            box(scene, latch, (side * (w / 2 - .12), h - cap * .85, 0),
                (.40, cap * 1.56, d * .23), .12)
            box(scene, latch, (side * (w / 2 - .42), h - .07, 0), (.78, .14, d * .23), .055)
    if spec.get("rollers"):
        rollers = finish("4d8790", .33, .88)
        for x in (-w / 2 + 2, w / 2 - 2):
            for z in (-b / 2 + .30, b / 2 - .30):
                wheel(scene, x, z, 1.30, rollers, axle="z")


def wood(natural=False):
    grain = Image.open(Path(__file__).resolve().parents[2] / "public/textures/honey-oak.webp")
    grain = ImageOps.autocontrast(grain.convert("L"), cutoff=2)
    low, high = ("c6a67b", "eed9b5") if natural else ("202022", "383839")
    grain = ImageOps.colorize(grain, "#" + low, "#" + high)
    grain.thumbnail((512, 512))
    grain.format = "JPEG"
    return finish("ffffff", .54, texture=grain)


def nightstand(scene, w, h, d):
    laminate = wood()
    grip = finish("252527", .49)
    panel = .70
    drawer_front = d / 2 - .38
    shelf = h * .12
    drawer_bottom = h * .64
    for side in (-1, 1):
        box(scene, laminate, (side * (w - panel) / 2, (h - panel) / 2, -.14),
            (panel, h - panel, d - .28), grain="vertical")
    box(scene, laminate, (0, h - panel / 2, 0), (w, panel, d), grain="horizontal")
    box(scene, laminate, (0, shelf - panel / 2, -.14), (w - 2 * panel, panel, d - .28), grain="horizontal")
    box(scene, laminate, (0, shelf / 2, d / 2 - .26), (w - 2 * panel, shelf, .5), grain="horizontal")
    box(scene, laminate, (0, h / 2, -d / 2 + .22), (w - 2 * panel, h - 2 * panel, .33), grain="vertical")
    drawer_top = h - panel - .12
    box(scene, laminate, (0, (drawer_top + drawer_bottom) / 2, drawer_front - .23),
        (w - 2 * panel - .15, drawer_top - drawer_bottom, .59), grain="horizontal")
    box(scene, grip, (0, drawer_top - .62, d / 2 - .10), (w * .68, .59, .20), .055)


def drawers(scene, w, h, d, spec):
    frame = finish("f3f1e8" if spec.get("wood") else "f4f5f7", .34)
    plastic = finish("cdd9df", .28, .24 if spec["count"] == 3 else .56)
    face = finish("dbe2e8", .34, .32 if spec["count"] == 3 else .52)
    tire = finish("222326", .55)
    tire_height = spec.get("caster", 0)
    floor = tire_height + (.17 if tire_height else .20)
    deck = .62 if spec.get("wood") else .42
    rail = .58
    count = spec["count"]
    pitch = (h - deck - floor) / count
    for x in (-w / 2 + .70, w / 2 - .70):
        for z in (-d / 2 + .92, d / 2 - .92):
            if tire_height:
                wheel(scene, x, z, tire_height * .76, tire)
                box(scene, tire, (x, tire_height * .81, z), (.72, tire_height * .40, .62), .12)
            box(scene, frame, (x, (h - deck + tire_height) / 2, z),
                (.84, h - deck - tire_height, .94), .09)
    box(scene, wood(natural=True) if spec.get("wood") else frame, (0, h - deck / 2, 0),
        (w, deck, d), .10, grain="horizontal" if spec.get("wood") else None)
    for row in range(count):
        y = floor + row * pitch
        box(scene, frame, (0, y + rail / 2, 0), (w - .20, rail, d - .10), .13)
        a, b = w - 2.10, d - 1.53
        top = y + pitch - .22
        shell(scene, plastic, y + rail + .09, top, (a - .55, b - .26), (a, b),
              .39, rim=.27, center_z=-.03)
        if count == 1:
            for side in (-1, 1):
                box(scene, frame, (side * (w / 2 - .32), (h - deck + floor) / 2, 0),
                    (.50, h - deck - floor, d - .20), .055)
            box(scene, face, (0, (top + y + rail) / 2, d / 2 - .34),
                (w - 1.40, top - y - rail, .16), .11)
        else:
            front = (w - .90, top - y - rail - .20, .16)
            box(scene, face, (0, (top + y + rail) / 2, d / 2 - .35), front, .13)
            box(scene, plastic, (0, top - .50, d / 2 - .36), (a + .33, .48, .55), .11)
            if not spec.get("wood"):
                pull_z = d / 2 - .19
                # Follow the shallow arch across the front of the molded drawer.
                xs = np.linspace(-a / 2 + .2, a / 2 - .2, 25)
                ys = top - 1.85 + .64 * np.exp(-(xs / (a * .24))**2)
                strip = trimesh.Trimesh(
                    vertices=np.vstack((np.column_stack((xs, ys -.035, np.full(xs.size, pull_z))),
                                        np.column_stack((xs, ys +.035, np.full(xs.size, pull_z))))),
                    faces=[face for i in range(xs.size - 1)
                           for face in ((i, i + 1, i + xs.size), (i + 1, i + 1 + xs.size, i + xs.size))],
                    process=False,
                )
                strip.visual = trimesh.visual.TextureVisuals(uv=np.zeros((len(strip.vertices), 2)),
                                                            material=finish("d3dce0", .42, .72))
                scene.add_geometry(strip)


def fit_product(product):
    size = product["dimensionsInches"]
    spec = product["settings"]
    scene = trimesh.Scene()
    w, h, d = (size[key] for key in ("length", "height", "depth"))
    if spec["fit"] == "tote":
        tote(scene, w, h, d, spec)
    elif spec["fit"] == "drawers":
        drawers(scene, w, h, d, spec)
    elif spec["fit"] == "nightstand":
        nightstand(scene, w, h, d)
    else:
        raise ValueError(f"Unknown fitted product shape: {spec['fit']}")
    return scene
