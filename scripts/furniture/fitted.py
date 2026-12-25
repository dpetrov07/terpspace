"""Photo-guided hard surfaces, modeled in inches before catalog normalization."""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps
import trimesh


def finish(hex_color, roughness, opacity=1, texture=None, metallic=0):
    rgb = np.array([int(hex_color[i:i + 2], 16) for i in (0, 2, 4)]) / 255
    return trimesh.visual.material.PBRMaterial(
        baseColorFactor=[*np.rint(255 * rgb**2.2).astype(int), round(255 * opacity)],
        baseColorTexture=texture, roughnessFactor=roughness, metallicFactor=metallic,
        alphaMode="BLEND" if opacity < 1 else "OPAQUE",
    )


def ring(y, w, d, radius):
    radius = min(radius, w / 2, d / 2)
    corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    theta = np.deg2rad(np.arange(4)[:, None] * 90 + np.linspace(0, 90, 7))
    x, z = np.array(corners).T * np.array([[w / 2 - radius], [d / 2 - radius]])
    return np.column_stack(((x[:, None] + radius * np.cos(theta)).ravel(), np.full(theta.size, y),
                            (z[:, None] + radius * np.sin(theta)).ravel()))


def molded(profile, material, grain=None, caps=True):
    rings = [ring(*level) for level in profile]
    n = len(rings[0])
    faces = []
    for k in range(len(rings) - 1):
        a = k * n + np.arange(n)
        b = k * n + (np.arange(n) + 1) % n
        faces.extend(np.vstack((np.column_stack((a, b, a + n)),
                                np.column_stack((b, b + n, a + n)))))
    # The two caps close the profile, including the inside floor of a hollow bin.
    for k in ((0, len(rings) - 1) if caps else ()):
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
    if spec.get("stacker"):
        for x in (-w * .22, w * .22):
            box(scene, lid, (x, h - recess + .07, 0), (.20, .14, d - 3.2), .035)
        for side in (-1, 1):
            for x in (-.34, .34):
                low = np.array([side * (a / 2 - .08), .28, x * b])
                high = np.array([side * (w / 2 - .43), h - cap - .14, x * (d - .5)])
                rib = molded([(0, .26, .53, .095), (np.linalg.norm(high - low), .34, .65, .11)], body)
                rib.apply_transform(trimesh.geometry.align_vectors([0, 1, 0], high - low))
                scene.add_geometry(rib.apply_translation(low))
    if spec.get("snapHandles"):
        for side in (-1, 1):
            box(scene, body, (side * (w / 2 - .54), h - cap - .21, 0),
                (.94, .55, d * .39), .17)
    if spec.get("clearRim"):
        top = h - cap
        scene.add_geometry(molded([
            (top - .51, w - 1.01, d - 1.01, radius),
            (top - .47, w - .80, d - .80, radius),
            (top + .04, w - .54, d - .54, radius),
            (top + .04, w - .80, d - .80, radius),
            (top - .51, w - 1.01, d - 1.01, radius),
        ], finish(spec["body"], .31, .37), caps=False))
    if latch_color := spec.get("latch"):
        latch = finish(latch_color, .38)
        drop = spec.get("latchDrop", cap * 1.56)
        offset = drop / 2 + .07 if "latchDrop" in spec else cap * .85
        width = d * (.29 if spec.get("stacker") else .23)
        for side in (-1, 1):
            box(scene, latch, (side * (w / 2 - .12), h - offset, 0), (.40, drop, width), .12)
            box(scene, latch, (side * (w / 2 - .42), h - .07, 0), (.78, .14, width), .055)
    if spec.get("rollers"):
        rollers = finish("4d8790", .33, .88)
        for x in (-w / 2 + 2, w / 2 - 2):
            for z in (-b / 2 + .30, b / 2 - .30):
                wheel(scene, x, z, 1.30, rollers, axle="z")


def wood(natural=False, tones=None):
    grain = Image.open(Path(__file__).resolve().parents[2] / "public/textures/honey-oak.webp")
    grain = ImageOps.autocontrast(grain.convert("L"), cutoff=2)
    low, high = tones or (("c6a67b", "eed9b5") if natural else ("202022", "383839"))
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
    wide = spec.get("wideCart")
    if wide:
        plastic = finish("e2e5e7", .32, .17)
        face = finish("e3e7e9", .29, .28)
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
    if wide:
        shell(scene, frame, h - deck, h, (w - .21, d - .21), (w, d), .38, rim=.14, wall=.31)
    else:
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
            if wide:
                z = d / 2 - .17
                lighter = finish("e7ebed", .34, .58)
                box(scene, lighter, (0, top - .65, z - .07), (w - 1.06, 1.10, .32), .13)
                box(scene, lighter, (0, top - 1.25, z), (w * .31, .42, .33), .15)
            elif not spec.get("wood"):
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


def metal_mesh(scene, w, d, center, color, upright=False):
    # Tile open perforations at the same physical pitch on shelves and back panels.
    texture = Image.new("RGBA", (32, 32), "#ffffff")
    ImageDraw.Draw(texture).ellipse((6, 6, 25, 25), fill=(255, 255, 255, 0))
    material = finish(color, .47, texture=texture)
    material.alphaMode = "MASK"
    material.alphaCutoff = .5
    material.doubleSided = True
    vertices = [(-w / 2, 0, -d / 2), (-w / 2, 0, d / 2),
                (w / 2, 0, d / 2), (w / 2, 0, -d / 2)]
    mesh = trimesh.Trimesh(vertices=vertices, faces=[(0, 1, 2), (0, 2, 3)], process=False)
    mesh.visual = trimesh.visual.TextureVisuals(
        uv=np.array([(0, 0), (0, d), (w, d), (w, 0)]) / .29, material=material,
    )
    if upright:
        mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))
    scene.add_geometry(mesh.apply_translation(center))


def shelving(scene, w, h, d, spec):
    style = spec["style"]
    color = spec["frame"]
    steel = style == "galvanized"
    frame = finish(color, .44, metallic=.66 if steel else .12)
    levels = spec["levels"]
    post = spec["post"]
    thickness = spec["thickness"]
    if style == "walnut":
        deck = wood(tones=("5e4331", "a28060"))
    elif steel:
        rng = np.random.default_rng(30428326)
        speckle = np.clip(rng.normal(155, 13, (192, 192)), 0, 255).astype("uint8")
        deck = finish("ededed", .52, texture=Image.fromarray(speckle).convert("RGB"), metallic=.55)
    else:
        deck = frame
    for x in (-w / 2 + post / 2, w / 2 - post / 2):
        for z in (-d / 2 + post / 2, d / 2 - post / 2):
            if style == "walnut":
                x_in, z_in = x * .90, z * .90
                tube(scene, frame, (x_in, 0, z_in), (x_in, h - .06, z_in), post / 2)
            elif steel:
                # Galvanized angle uprights leave the inside of each shelf open.
                box(scene, frame, (x, (h - .06) / 2, z + np.sign(z) * (post - .09) / 2),
                    (post, h - .06, .09), .016)
                box(scene, frame, (x + np.sign(x) * (post - .09) / 2, (h - .06) / 2, z),
                    (.09, h - .06, post), .016)
                box(scene, finish("525456", .6), (x, .18, z), (post, .36, post), .05)
            else:
                box(scene, frame, (x, (h - .06) / 2, z), (post, h - .06, post), .11)
    for top in levels:
        if style == "mesh":
            for z in (-d / 2 + post / 2, d / 2 - post / 2):
                box(scene, frame, (0, top - thickness / 2, z), (w - post, thickness, post), .06)
            for x in (-w / 2 + post / 2, w / 2 - post / 2):
                box(scene, frame, (x, top - thickness / 2, 0), (post, thickness, d - post), .06)
            metal_mesh(scene, w - post, d - post, (0, top - .08, 0), color)
            box(scene, frame, (0, top - thickness / 2, 0),
                (.35, .30, d - post), .035)
        else:
            inset = 0 if style == "walnut" else .09
            box(scene, deck, (0, top - thickness / 2, 0), (w - inset, thickness, d - inset),
                .14 if style == "walnut" else .075,
                grain="horizontal" if style == "walnut" or steel else None)
    if style == "mesh":
        z = -d / 2 + post / 2
        lower, upper = levels[1:3]
        metal_mesh(scene, w * .32, upper - lower, (0, (lower + upper) / 2, z), color, upright=True)
        for x in (-w * .16, w * .16):
            box(scene, frame, (x, (lower + upper) / 2, z),
                (.14, upper - lower, .10), .02)


def tube(scene, material, bottom, top, radius, sections=24):
    mesh = trimesh.creation.cylinder(radius=radius, segment=[bottom, top], sections=sections)
    mesh.visual = trimesh.visual.TextureVisuals(uv=np.zeros((len(mesh.vertices), 2)), material=material)
    scene.add_geometry(mesh)


def tray_table(scene, w, h, d):
    steel = finish("252526", .39, metallic=.21)
    r = w / 2
    profile = [(0, h - .73), (r - .29, h - .73), (r - .13, h - .64),
               (r - .05, h - .18), (r, h - .05), (r - .03, h),
               (r - .11, h - .01), (r - .22, h - .57), (0, h - .57)]
    tray = trimesh.creation.revolve(profile, sections=96)
    tray.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0]))
    tray.fix_normals()
    tray.visual = trimesh.visual.TextureVisuals(uv=np.zeros((len(tray.vertices), 2)), material=steel)
    scene.add_geometry(tray)
    s = r * .66
    for x, z in ((s, s), (-s, -s), (s, -s), (-s, s)):
        box(scene, steel, (x, (h - .71) / 2, z), (.52, h - .71, .52), .12)
    for direction in (1, -1):
        tube(scene, steel, (s, 1.45, direction * s), (-s, 1.45, -direction * s), .13)
        tube(scene, steel, (s, h - .89, direction * s), (-s, h - .89, -direction * s), .16)


def brimnes(scene, w, h, d):
    white = finish("f1f0ed", .49)
    glass = finish("e4e8e6", .26)
    panel = .63
    for x in (-w / 2 + panel / 2, w / 2 - panel / 2):
        box(scene, white, (x, (h - panel) / 2, 0), (panel, h - panel, d - .18))
    box(scene, white, (0, h - panel / 2, 0), (w, panel, d))
    box(scene, white, (0, h / 2, -d / 2 + .2), (w - 2 * panel, h - 2 * panel, .32))
    box(scene, white, (0, .83, 0), (w - 2 * panel, panel, d - .24))
    split = h * .52
    box(scene, white, (0, split - panel / 2, 0), (w - 2 * panel, panel, d - .22))
    face_h = split - 1.7
    face_w = w - 2 * panel - .12
    z = d / 2 - .45
    box(scene, white, (0, .99 + face_h / 2, z), (face_w, face_h, .62))
    box(scene, glass, (0, .99 + face_h / 2, z + .32), (face_w - 1.28, face_h - 1.28, .10))
    box(scene, white, (0, split - 1.31, d / 2 - .30), (4.6, .51, .57), .15)


def fabric_drawers(scene, w, h, d, spec):
    steel = finish("27282a", .45)
    laminate = wood(tones=spec.get("woodTones"))
    count = spec.get("count", 2)
    gap = spec.get("openHeight", 0)
    cloth = Image.new("RGB", (12, 12), "#747577")
    weave = ImageDraw.Draw(cloth)
    for x in (0, 4, 8):
        weave.line((x, 0, x, 11), fill="#68696b")
    for y in (1, 5, 9):
        weave.line((0, y, 11, y), fill="#828385")
    weave_tile = Image.fromarray(np.tile(np.asarray(cloth), (80, 80, 1)))
    fabric = finish("ffffff", .94, texture=weave_tile)
    for x in (-w / 2 + .30, w / 2 - .30):
        for z in (-d / 2 + .36, d / 2 - .36):
            box(scene, steel, (x, h / 2, z), (.60, h, .62), .055)
        box(scene, steel, (x, h - .30, 0), (.60, .60, d), .05)
    box(scene, laminate, (0, h - .30, 0), (w - 1.20, .60, d), .05, grain="horizontal")
    box(scene, steel, (0, 1.48, d / 2 - .35), (w - 1.2, .50, .59), .055)
    if gap:
        box(scene, laminate, (0, h - gap - .90, 0), (w - 1.2, .6, d - .26), grain="horizontal")
        box(scene, steel, (w * .23, h, -d * .18), (3.2, .04, 1.3))
    pitch = (h - 2.3 - gap) / count
    for row in range(count):
        y = 1.48 + row * pitch
        for x in (-w / 2 + .48, w / 2 - .48):
            box(scene, steel, (x, y, 0), (.65, .45, d - .40), .05)
        box(scene, fabric, (0, y + pitch / 2, -.19), (w - 1.52, pitch - .58, d - .56),
            .18, grain="horizontal")
        handle_y = y + pitch * .54
        for x in (-2.12, 2.12):
            tube(scene, steel, (x, handle_y, d / 2 - .49), (x, handle_y, d / 2 - .12), .14)
        tube(scene, steel, (-2.12, handle_y, d / 2 - .12),
             (2.12, handle_y, d / 2 - .12), .14)


def melamine_case(scene, w, h, d, drawers):
    white = finish("eeede8", .49)
    panel = .62
    for side in (-1, 1):
        box(scene, white, (side * (w - panel) / 2, (h - panel) / 2, 0), (panel, h - panel, d))
    box(scene, white, (0, h - panel / 2, 0), (w, panel, d))
    box(scene, white, (0, h / 2, -d / 2 + .20), (w - 2 * panel, h - .65, .26))
    if drawers:
        box(scene, white, (0, .43, 0), (w - 2 * panel, .86, d - .33))
        pitch = (h - panel - .95) / 2
        for row in range(2):
            y = .95 + row * pitch
            # Recess the top finger pull into the full width of each drawer.
            box(scene, white, (0, y + (pitch - .58) / 2, d / 2 - .43),
                (w - 2 * panel - .10, pitch - .58, .69))
            box(scene, white, (0, y + pitch - .35, d / 2 - .82),
                (w - 2 * panel - .10, .65, .32))
    else:
        for top in (.95, 11.57, 22.24):
            box(scene, white, (0, top - panel / 2, 0), (w - 2 * panel, panel, d - .18))


def monitor_stand(scene, w, h, d):
    steel = finish("eeeee9", .45)
    bamboo = wood(tones=("ad7e49", "e3bf85"))
    for side in (-1, 1):
        x = side * (w / 2 - .043)
        box(scene, steel, (x, h / 2, 0), (.086, h, d), .027)
        box(scene, steel, (x - side * .13, 1.93, 0), (.30, .08, d - .40), .018)
        box(scene, steel, (side * (w / 4 + .45), h - .24, -d / 2 + .075),
            (w / 2 - .90, .44, .15), .042)
    box(scene, steel, (0, h - .045, 0), (w - .01, .09, d - .01), .029)
    box(scene, steel, (0, h - .245, d / 2 - .072), (w - .18, .43, .144), .048)

    top, bottom = h - .54, 2.02
    drawer_w = w - .24
    z = d / 2 - .36
    # The drawer pull is a cutout through the face, with the keyboard bay open below.
    arc = np.linspace(-1, 1, 21)
    xs = np.r_[-drawer_w / 2, arc * .35, drawer_w / 2]
    ys = np.r_[top, top - .53 * np.sqrt(np.maximum(0, 1 - arc**2)), top]
    vertices = np.vstack((np.column_stack((xs, np.full(len(xs), bottom))), np.column_stack((xs, ys))))
    n = len(xs)
    faces = [(a, b, c) for j in range(n - 1)
             for a, b, c in ((j, j + 1, j + n), (j + 1, j + n + 1, j + n))]
    front = trimesh.creation.extrude_triangulation(vertices, faces, .28)
    front.visual = trimesh.visual.TextureVisuals(uv=front.vertices[:, :2] / [19, 12] + .5, material=bamboo)
    scene.add_geometry(front.apply_translation([0, 0, z]))
    for x in (-drawer_w / 2 + .12, drawer_w / 2 - .12):
        box(scene, bamboo, (x, (top + bottom) / 2, -.10),
            (.24, top - bottom, d - .59), grain="horizontal")
    box(scene, bamboo, (0, bottom + .10, -.10), (drawer_w - .18, .20, d - .59), grain="horizontal")
    box(scene, bamboo, (0, (top + bottom) / 2, -d / 2 + .28),
        (drawer_w - .36, top - bottom, .24), grain="horizontal")


def rug(scene, w, h, d, product):
    color = product["colorHex"].lstrip("#")
    spec = product["settings"]
    rng = np.random.default_rng(104)
    fleck = rng.normal(0, 15 if spec.get("shag") else 10, (192, 192))
    tuft = Image.fromarray(np.uint8(rng.integers(175, 250, (48, 48)))).resize((192, 192), Image.Resampling.BICUBIC)
    fiber = np.asarray(tuft, dtype=float) + fleck
    texture = Image.fromarray(np.uint8(np.clip(fiber, 0, 255))).convert("RGB")
    face = finish(color, .98, texture=texture)
    dv, du = np.gradient(fiber)
    normals = np.stack((-du * .020, -dv * .020, np.ones_like(fiber)), axis=-1)
    normals /= np.linalg.norm(normals, axis=-1, keepdims=True)
    face.normalTexture = Image.fromarray(np.uint8(np.rint(127.5 + 127.5 * normals)))
    unpadded = min(.13, h * .30)
    backing = finish(spec.get("backing", "80786a"), .92)
    box(scene, backing, (0, unpadded / 2, 0), (w - .14, unpadded, d - .14), .04)
    mesh = molded([
        (unpadded, w - .10, d - .10, .31),
        (h * .82, w, d, .34),
        (h, w - .10, d - .10, .37),
    ], face)
    mesh.visual.uv = mesh.vertices[:, [0, 2]] / (6 if spec.get("shag") else 4)
    scene.add_geometry(mesh)


def wire_deck(scene, material, w, d, top, thickness):
    radius = .056
    y = top - radius
    for z in np.linspace(-d / 2 + radius, d / 2 - radius, round(d / .82) + 1):
        tube(scene, material, (-w / 2, y, z), (w / 2, y, z), radius, 8)
    for x in np.linspace(-w / 2 + radius, w / 2 - radius, max(3, round(w / 7) + 1)):
        tube(scene, material, (x, y - .12, -d / 2), (x, y - .12, d / 2), radius, 8)
    for length, span, swap in ((w, d, False), (d, w, True)):
        ends = np.linspace(-length / 2 + radius, length / 2 - radius, round(length / 1.25) + 1)
        for edge in (radius - span / 2, span / 2 - radius):
            points = [(edge, v, u) if swap else (u, v, edge)
                      for u, v in zip(ends, [y, top - thickness + radius] * len(ends))]
            for a, b in ((points[0], (points[-1][0], y, points[-1][2])),
                         ((points[0][0], top - thickness + radius, points[0][2]),
                          (points[-1][0], top - thickness + radius, points[-1][2])),
                         *zip(points, points[1:])):
                tube(scene, material, a, b, radius, 8)


def rack(scene, spec):
    frame = finish(spec["frame"], .38, metallic=spec.get("metal", .12))
    deck = wood(tones=spec["woodTones"]) if "woodTones" in spec else frame
    solids = []
    for x, z, w, d, bottom, top, shape in spec["parts"]:
        height = top - bottom
        center = (x, (top + bottom) / 2, z)
        if shape == "post":
            tube(scene, frame, (x, bottom, z), (x, top, z), w / 2, 16)
        elif shape == "rail":
            rail = finish(spec["railColor"], .38, metallic=.2) if "railColor" in spec else frame
            tube(scene, rail, (x - w / 2, center[1], z), (x + w / 2, center[1], z), d / 2, 16)
        elif shape == "glass":
            box(scene, finish("c5e0db", .16, opacity=.34), center, (w, height, d))
        elif shape == "tray":
            shell(scene, frame, bottom, top, (w, d), (w, d), d / 2)
        elif shape in ("wire", "basket"):
            piece = trimesh.Scene()
            if shape == "wire":
                wire_deck(piece, frame, w, d, top, height)
            else:
                wire_deck(piece, frame, w - 1.3, d - 1.3, bottom + .24, .24)
                for length, span, swap in ((w, d, False), (d, w, True)):
                    for side in (-1, 1):
                        edge = side * span / 2
                        def point(u, v, s):
                            return (s, v, u) if swap else (u, v, s)
                        tube(piece, frame, point(-length / 2, top - .07, edge),
                             point(length / 2, top - .07, edge), .068, 8)
                        for u in np.linspace(-length / 2 + .65, length / 2 - .65, round(length / .88)):
                            tube(piece, frame, point(u, bottom + .21, edge - side * .65),
                                 point(u, top - .07, edge), .042, 8)
            mesh = piece.to_geometry()
            scene.add_geometry(mesh.apply_translation([x, 0, z]))
        elif shape == "screen":
            piece = trimesh.Scene()
            metal_mesh(piece, d, height, (0, 0, 0), spec["frame"], upright=True)
            panel = piece.to_geometry()
            panel.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [0, 1, 0]))
            scene.add_geometry(panel.apply_translation(center))
        elif shape == "slats":
            gap = .14
            pitch = d / 5
            for row in range(5):
                box(scene, deck, (x, center[1], z - d / 2 + pitch * (row + .5)), (w, height, pitch - gap), .06,
                    grain="horizontal")
        elif shape == "wheel":
            wheel(scene, x, z, top, frame)
        else:
            box(scene, deck if shape in ("board", "upright") else frame, center, (w, height, d), .035,
                grain="vertical" if shape == "upright" else "horizontal" if shape == "board" else None)
        if shape == "tray":
            solids.append([x, z, w - d, d, bottom, bottom + .14])
            for side in (-1, 1):
                solids.append([x, z + side * (d / 2 - .1), w - d, .2, bottom + .14, top])
                for start, end in zip(np.linspace(0, np.pi / 2, 7)[:-1], np.linspace(0, np.pi / 2, 7)[1:]):
                    inner, outer = d / 2 * np.sin([start, end])
                    near, far = d / 2 * np.cos([end, start])
                    cx = x + side * (w / 2 - d / 2 + (inner + outer) / 2)
                    solids.append([cx, z, outer - inner, far * 2, bottom, bottom + .14])
                    for edge in (-1, 1):
                        solids.append([cx, z + edge * (near + far) / 2, outer - inner, far - near + .2, bottom + .14, top])
            continue
        if shape == "basket":
            solids.append([x, z, w - 1.3, d - 1.3, bottom, bottom + .24])
            for side in (-1, 1):
                solids.append([x + side * (w / 2 - .33), z, .66, d, bottom + .24, top])
                solids.append([x, z + side * (d / 2 - .33), w, .66, bottom + .24, top])
        else:
            solids.append([x, z, w, d, bottom, top])
    scene.metadata["placement"] = {"solids": solids, "surfaces": spec["surfaces"]}
    if spec.get("fridgeSupport"):
        scene.metadata["placement"]["fridgeSupport"] = True


def utility_cart(scene, w, h, d):
    plastic = finish("efefed", .49)
    tire = finish("242426", .49)
    solids = []
    for x in (-1, 1):
        for z in (-1, 1):
            wheel(scene, x * (w / 2 - .50), z * (d / 2 - .82), 1.625, tire)
            tube(scene, plastic, (x * (w / 2 - .46), 1.42, z * (d / 2 - .70)),
                 (x * (w / 2 - 1.15), 5.9, z * (d / 2 - 1.3)), .44)
            box(scene, plastic, (x * (w / 2 - 1.15), 16.1, z * (d / 2 - 1.3)), (.88, 23.4, .88), .22)
            solids.append([x * (w / 2 - 1.15), z * (d / 2 - 1.3), .88, .88, 4.4, 27.8])
    levels = [h, 19.6, 7.0]
    for top in levels:
        shell(scene, plastic, top - 3.05, top, (w - 1.25, d - 1.5), (w, d), .88, rim=.32, wall=.15)
        solids.append([0, 0, w - 1.25, d - 1.5, top - 3.05, top - 2.91])
        for side in (-1, 1):
            solids.append([side * (w / 2 - .4), 0, .8, d, top - 2.91, top])
            solids.append([0, side * (d / 2 - .45), w, .9, top - 2.91, top])
    scene.metadata["placement"] = {"solids": solids, "surfaces": [[0, 0, w - 1.55, d - 1.8, y - 2.91] for y in levels]}


def hamper(scene, w, h, d):
    canvas = finish("c8bbad", .93)
    bamboo = wood(natural=True, tones=("ad8753", "e5c693"))
    handle = finish("967653", .85)
    scene.add_geometry(molded([(0, w - .81, d - .81, .82), (.35, w - .53, d - .53, .85),
                              (h - .65, w, d, .87)], canvas))
    box(scene, bamboo, (0, h - .39, 0), (w, .60, d), .12, grain="horizontal")
    for x in (-w / 4, w / 4):
        box(scene, canvas, (x, h - .04, 0), (w / 2 - .4, .09, d - .64), .03)
        box(scene, handle, (x, h - .02, d / 2 - 1.03), (1.04, .04, .61), .017)


def cloth(color):
    noise = np.random.default_rng(27).normal(0, 9, (96, 96))
    rows, columns = np.indices(noise.shape)
    weave = 225 + noise + 9 * ((rows + columns) % 2)
    return finish(color, .96, texture=Image.fromarray(np.uint8(np.clip(weave, 0, 255))).convert("RGB"))


def skubb(scene, w, h, d, color):
    fabric = cloth(color)
    binding = finish(color, .94)
    thread = finish("bdbbb5" if color == "efeee9" else "363639", .9)
    zipper = finish("a9a8a4" if color == "efeee9" else "303034", .65)
    depth = d - .22
    center = -.11
    side_handle = w == 25.5
    if side_handle:
        w -= .22
    box(scene, fabric, (0, (h - .18) / 2, center), (w, h - .18, depth), .16, "horizontal")
    box(scene, fabric, (0, h - .11, center), (w - .7, .22, depth - .7), .12, "horizontal")
    box(scene, binding, (0, h - .16, center), (w - .08, .22, depth - .08), .12)
    for panel in scene.geometry.values():
        panel.visual.uv *= 6
    for y in (.18, .72, h - .92, h - .25):
        scene.add_geometry(molded([
            (y - .035, w - .04, depth - .04, .24),
            (y, w + .015, depth + .015, .25),
            (y + .035, w - .04, depth - .04, .24),
        ], thread, caps=False).apply_translation([0, 0, center]))
    # Recessed zipper tape and a pull at each end of the lid.
    for inset in (.36, .56):
        scene.add_geometry(molded([
            (h - .09, w - inset, depth - inset, .42),
            (h, w - inset - .06, depth - inset - .06, .39),
            (h - .09, w - inset - .12, depth - inset - .12, .36),
        ], zipper, caps=False).apply_translation([0, 0, center]))
    for side in (-1, 1):
        x = side * (w / 2 - .35)
        box(scene, zipper, (x, h - .08, -d / 2 + 1), (.32, .16, .58), .05)
        box(scene, binding, (x, h - .055, -d / 2 + 1.55), (.22, .08, .65))
    for x in ([-w / 4, w / 4] if w > 30 else [0]):
        box(scene, fabric, (x, h / 2, d / 2 - .065), (1.4, h - 1.5, .13), .04, "vertical")
        for side in (-1, 1):
            box(scene, thread, (x + side * .58, h / 2, d / 2 - .01), (.035, h - 1.6, .02))
            box(scene, binding, (x, h / 2 + side * (h - 1.9) / 2, d / 2 - .14), (1.4, .4, .16))
    if side_handle:
        box(scene, binding, (w / 2 + .055, h / 2, center), (.13, h - 1.5, 1.4), .04)
        for side in (-1, 1):
            box(scene, thread, (w / 2 + .12, h / 2, center + side * .58), (.02, h - 1.6, .035))


def futon(scene, w, h, d, color):
    upholstery = cloth(color)
    base = finish("45464a", .9)
    legs = finish("232325", .55)
    for x in (-w / 2 + 3, 0, w / 2 - 3):
        for z in (-d / 2 + 3.7, d / 2 - 3.7):
            foot = molded([(0, 1.06, 1.06, .49), (9.9, 1.65, 1.65, .78)], legs)
            foot.vertices[:, 0] -= np.sign(x) * foot.vertices[:, 1] * .07
            foot.vertices[:, 2] -= np.sign(z) * foot.vertices[:, 1] * .06
            scene.add_geometry(foot.apply_translation([x, 0, z]))
    box(scene, base, (0, 9.7, 0), (w - .54, 1.4, d - .5), .18)
    for x in (-w / 4, w / 4):
        box(scene, upholstery, (x, 12.76, 1.82), (w / 2 - .16, 5, d - 3.64), .45, grain="horizontal")
        # Keep the thin depressions between the upholstered back panels.
        panel_w = (w / 2 - .16) / 4
        back = trimesh.Scene()
        box(back, upholstery, (0, 7.9, -1), (w / 2 - .16, 15.8, 3.15), .38, grain="vertical")
        for column in range(4):
            box(back, upholstery, ((column - 1.5) * panel_w, 7.9, .46),
                (panel_w + .06, 15.7, 1.25), .26, grain="vertical")
        lean = trimesh.transformations.rotation_matrix(np.deg2rad(-13), [1, 0, 0])
        lean[:3, 3] = [x, h - 15.5, -10.1]
        for mesh in back.geometry.values():
            scene.add_geometry(mesh.apply_transform(lean))


def ottoman(scene, w, h, d, color):
    cloth_finish = cloth(color)
    box(scene, cloth_finish, (0, (h - 2.65) / 2, 0), (w - .67, h - 2.65, d - .67), .23, grain="vertical")
    box(scene, cloth_finish, (0, h - 1.4, 0), (w, 2.8, d), .62, grain="horizontal")
    # Shallow quilt dimples across the otherwise flat lid.
    stitch = finish("4f5055", .94)
    for z, n in ((-3.4, 5), (0, 4), (3.4, 5)):
        for x in np.linspace(-n * 2.42 + 2.42, n * 2.42 - 2.42, n):
            box(scene, stitch, (x, h - .015, z), (.18, .036, .18), .02)


def saucer(scene, w, h, d, spec):
    frame = finish(spec["frame"], .38, metallic=.53 if spec.get("chrome") else .17)
    pillow = cloth(spec["color"])
    ray = np.linspace(0, 2 * np.pi, 80, endpoint=False)
    nr = 26
    tilt = np.deg2rad(42)
    up = np.array([0, np.cos(tilt), -np.sin(tilt)])
    normal = np.array([0, np.sin(tilt), np.cos(tilt)])
    tufts = [(0, 0), *[(.48 * np.cos(a), .48 * np.sin(a)) for a in ray[::16]]]
    vertices, uv = [], []
    # Close the padded dish with a thinner underside behind the round front rim.
    for ratio, front in [(r, True) for r in np.linspace(.008, 1, nr)] + [(r, False) for r in np.linspace(.98, .008, nr)]:
        s, t = ratio * np.cos(ray), ratio * np.sin(ray)
        puff = .89 * np.sqrt(1 - ratio**6) if front else -.62 * np.sqrt(1 - ratio**6)
        groove = sum(.57 * np.exp(-((s - a)**2 + (t - b)**2) / .011) for a, b in tufts) if front else 0
        cup = 4.1 * ratio**1.8 + puff - groove
        pts = np.column_stack((s * w / 2, np.full_like(s, 16.2), np.full_like(s, -1.9)))
        vertices.extend(pts + t[:, None] * 14.4 * up + np.broadcast_to(cup, s.shape)[:, None] * normal)
        uv.extend(np.column_stack((s * 3.5, t * 3.5)))
    count = len(ray)
    faces = []
    for ring_index in range(nr * 2 - 1):
        for j in range(count):
            a, b = ring_index * count + j, ring_index * count + (j + 1) % count
            faces.extend(((a, b, a + count), (b, b + count, a + count)))
    for end in (0, (nr * 2 - 1) * count):
        faces.extend((end, end + j, end + j + 1) for j in range(1, count - 1))
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    for ring_index in (0, nr * 2 - 1):
        # Closed ends keep the center dimples shaded smoothly.
        mesh.vertices[ring_index * count:(ring_index + 1) * count, 0] *= .85
    mesh.fix_normals()
    mesh.visual = trimesh.visual.TextureVisuals(uv=uv, material=pillow)
    scene.add_geometry(mesh)
    for lower_z, upper_z, lower_x, upper_x, upper_y in (
        (d / 2 - .62, -4.5, w * .34, w * .34, 22.7),
        (-d / 2 + .62, 6.4, w * .27, w * .325, 11.5),
    ):
        points = [(-upper_x, upper_y, upper_z), (-lower_x, 1.08, lower_z - .6 * np.sign(lower_z)),
                  (-lower_x + .83, .43, lower_z), (lower_x - .83, .43, lower_z),
                  (lower_x, 1.08, lower_z - .6 * np.sign(lower_z)), (upper_x, upper_y, upper_z)]
        for start, stop in zip(points, points[1:]):
            tube(scene, frame, start, stop, .43, 16)
    fastener = finish("383838", .48, metallic=.35)
    for side in (-1, 1):
        x = side * w * .327
        tube(scene, fastener, (x - .48, 9.75, .13), (x + .48, 9.75, .13), .47, 16)


def fit_product(product):
    size = product["dimensionsInches"]
    spec = product["settings"]
    scene = trimesh.Scene()
    w, h, d = (size[key] for key in ("length", "height", "depth"))
    if spec["fit"] == "skubb":
        skubb(scene, w, h, d, product["colorHex"].lstrip("#"))
    elif spec["fit"] == "tote":
        tote(scene, w, h, d, spec)
    elif spec["fit"] == "drawers":
        drawers(scene, w, h, d, spec)
    elif spec["fit"] == "nightstand":
        nightstand(scene, w, h, d)
    elif spec["fit"] == "shelving":
        shelving(scene, w, h, d, spec)
    elif spec["fit"] == "tray":
        tray_table(scene, w, h, d)
    elif spec["fit"] == "brimnes":
        brimnes(scene, w, h, d)
    elif spec["fit"] == "fabric-drawers":
        fabric_drawers(scene, w, h, d, spec)
    elif spec["fit"] == "rug":
        rug(scene, w, h, d, product)
    elif spec["fit"] == "rack":
        rack(scene, spec)
    elif spec["fit"] == "utility-cart":
        utility_cart(scene, w, h, d)
    elif spec["fit"] == "hamper":
        hamper(scene, w, h, d)
    elif spec["fit"] == "futon":
        futon(scene, w, h, d, product["colorHex"].lstrip("#"))
    elif spec["fit"] == "ottoman":
        ottoman(scene, w, h, d, product["colorHex"].lstrip("#"))
    elif spec["fit"] == "saucer":
        saucer(scene, w, h, d, spec)
    elif spec["fit"] == "monitor-stand":
        monitor_stand(scene, w, h, d)
    elif spec["fit"] == "melamine-case":
        melamine_case(scene, w, h, d, spec.get("drawers", False))
    else:
        raise ValueError(f"Unknown fitted product shape: {spec['fit']}")
    return scene
