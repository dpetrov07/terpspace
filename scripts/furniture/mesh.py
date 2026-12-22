"""Recover a textured, metre-scale, Y-up mesh from a TripoSR field and cutout."""
import numpy as np
from PIL import Image, ImageColor
from scipy import ndimage
from scipy.spatial.transform import Rotation
from shapely.geometry import box, Polygon
from skimage.measure import marching_cubes, approximate_polygon
import trimesh


def dimensions(product):
    d = product["dimensionsInches"]
    return np.array([d["length"], d["height"], d["depth"]]) * .0254


def normalize(mesh, size):
    if isinstance(mesh, trimesh.Scene):
        scale = size / mesh.extents
        transform = np.diag([*scale, 1])
        transform[:3, 3] = -mesh.bounds[0] * scale - size * [.5, 0, .5]
        mesh.apply_transform(transform)
        return
    mesh.apply_translation(-mesh.bounds[0])
    mesh.apply_scale(size / mesh.extents)
    mesh.apply_translation(-size * [.5, 0, .5])


def grid(density, threshold, settings):
    # Snap full-length panels to straight lines while retaining through holes.
    mask = (density > threshold).any(axis=0)
    mask = mask[ndimage.find_objects(mask.astype(int))[0]]
    size = list(mask.shape)
    gaps = []
    for axis in (1, 0):
        if "openings" in settings:
            gaps.append(np.array(settings["openings"][1-axis]) * size[1-axis])
            continue
        spans = np.flatnonzero(np.diff(np.r_[False, mask.mean(axis) < .7, False]))
        if cells := settings.get("cells"):
            # Repeat the detected cubby pitch, preserving both outer panels.
            pitch = np.median(np.diff(spans[::2]))
            count = cells[1-axis]
            size[1-axis] += (count - len(spans)//2) * pitch
            spans = spans[:2] + np.arange(count)[:, None] * pitch
        gaps.append(spans.reshape(-1, 2))
    holes = [box(l, b, r, t).exterior for l, r in gaps[0] for b, t in gaps[1]]
    profile = Polygon(box(0, 0, *size).exterior, holes)
    back = settings.get("back", 0)
    mesh = trimesh.creation.extrude_polygon(profile, height=1-back)
    if back:
        mesh.apply_translation([0, 0, back])
        mesh += trimesh.creation.extrude_polygon(box(0, 0, *size), height=back)
    mesh.unmerge_vertices()
    return mesh


def radial(image, settings):
    # A one-pixel stem can disappear in the network's downsampled field.
    radius = (np.asarray(image)[::-1, :, 3] > 200).sum(1) / 2
    radius = ndimage.median_filter(radius, 7)
    if "rim" in settings:
        bottom, end = settings["rim"]
        radius = radius[round(bottom*len(radius)):round(end*len(radius))]
    top = len(radius)-1 if settings.get("full") or "rim" in settings else np.argmax(radius > .94 * radius.max())
    profile = np.column_stack((radius[:top+1], np.arange(top+1)))
    profile = approximate_polygon(profile, tolerance=1.6)
    base = 2 if "rim" in settings else top*.95
    profile = np.vstack(([0, 0], profile, profile[-1] - [2, 0],
                         profile[profile[:, 1] > base][::-1][1:] - [2, -2], [0, base]))
    mesh = trimesh.creation.revolve(profile, sections=40)
    mesh.apply_transform(trimesh.transformations.rotation_matrix(-np.pi/2, [1, 0, 0]))
    return mesh


def surface(density, settings):
    threshold = settings.get("threshold", 25)
    if settings.get("fit") == "grid":
        return grid(density, threshold, settings)
    v, f, _, _ = marching_cubes(density, threshold, gradient_direction="ascent")
    # TripoSR sees the camera looking along -X, with Z up.
    rotation = Rotation.from_euler("xyz", settings.get("rotate", [0, 0, 0]), degrees=True)
    v = rotation.apply(v[:, [1, 2, 0]])
    mesh = trimesh.Trimesh(v, f)
    mesh = trimesh.util.concatenate([m for m in mesh.split(only_watertight=False)
                                     if len(m.faces) > len(f)*.003])
    trimesh.smoothing.filter_taubin(mesh, iterations=settings.get("smooth", 12))
    if settings.get("mirror"):
        x = mesh.bounds.mean(0)[0] + settings.get("offset", 0)
        half = mesh.slice_plane([x, 0, 0], [settings["mirror"], 0, 0])
        other = half.copy()
        other.apply_transform(trimesh.transformations.reflection_matrix([x,0,0], [1,0,0]))
        mesh = half + other
        mesh.merge_vertices()
    if settings.get("fit") == "front":
        # Reduce low-frequency ripples across the door and metal case.
        for i in range(3):
            t = (mesh.vertices[:, i] - mesh.bounds[0,i]) / mesh.extents[i]
            for end in (0, 1):
                if i == 1 and end == 0:
                    continue
                near = np.abs(t - end) < settings.get("seam", .04)
                mesh.vertices[near, i] += .78*(end-t[near])*mesh.extents[i]
    limit = settings.get("faces", 5000 if settings.get("fit") == "front" else 12000)
    if len(mesh.faces) > limit:
        mesh = mesh.simplify_quadric_decimation(face_count=limit)
    return mesh


def casters(gap, bottom):
    # Fit a rolling profile to each detected foot. Uneven neural tips otherwise float.
    gap.merge_vertices()
    parts = []
    for mount in gap.split(only_watertight=False):
        if len(mount.faces) < 20:
            continue
        x, _, z = mount.bounds.mean(0)
        radius = min(bottom*.34, mount.extents[0]*.5)
        mount.vertices[:, 1] = np.interp(mount.vertices[:, 1], mount.bounds[:,1], [radius, bottom+.004])
        wheel = trimesh.creation.revolve(np.array([
            [0,-.4], [.22,-.4], [.25,-.3], [.8,-.3], [.88,-.4], [1,-.32],
            [1,.32], [.88,.4], [.8,.3], [.25,.3], [.22,.4], [0,.4]
        ]) * radius, sections=20)
        wheel.apply_translation([x, radius, z])
        parts.extend([mount, wheel])
    return trimesh.util.concatenate(parts)


def tiers(mesh, size):
    # Fit identical open rims at the dense horizontal bands. Retain the inferred
    # wheels and supports in the sparse space between bands.
    width, height, depth = size
    y = mesh.vertices[:, 1]
    counts, edges = np.histogram(y, 100)
    dense = ndimage.gaussian_filter1d(counts.astype(float), 2) > len(y)*.007
    bands = [(edges[b.start], edges[b.stop]) for b, in ndimage.find_objects(ndimage.label(dense)[0])
             if b.stop-b.start > 10]
    radius = depth*.12
    outline = box(-width*.46+radius, -depth*.46+radius, width*.46-radius, depth*.46-radius).buffer(radius, 8)
    wall = outline.difference(outline.buffer(-depth*.016))
    base = trimesh.creation.extrude_polygon(outline, height=.006)
    rim = trimesh.creation.extrude_polygon(wall, height=np.median([b-a for a,b in bands])*.64)
    tray = trimesh.graph.smooth_shade(base + rim.apply_translation([0,0,.006]))
    tray.apply_transform(trimesh.transformations.rotation_matrix(-np.pi/2, [1,0,0]))
    parts = []
    last = 0
    for lo, hi in bands:
        bottom = lo + .2*(hi-lo)
        parts.append(tray.copy().apply_translation([0, bottom, 0]))
        if not last:
            gap = mesh.slice_plane([0, lo*.7, 0], [0,-1,0])
            gap.vertices[:,2] *= .85
            parts.append(casters(gap, bottom))
        else:
            gap = mesh.slice_plane([0, (last + lo)/2, 0], [0,1,0])
            gap = gap.slice_plane([0, lo - .02*height, 0], [0,-1,0])
            gap.vertices[:,2] -= gap.bounds.mean(0)[2]
            gap.vertices[:,0] *= .96
            gap.vertices[:,1] = np.interp(gap.vertices[:,1], gap.bounds[:,1], [last, bottom+.004])
            parts.append(gap)
        last = bottom + tray.extents[1] - .025
    return trimesh.util.concatenate(parts)


def texture(mesh, image, settings, color):
    fit = settings.get("fit")
    xyz = (mesh.vertices - mesh.bounds[0]) / mesh.extents
    x, y, z = xyz.T
    tex = image.convert("RGB")
    tex.thumbnail((1024, 1024))
    uv = xyz[:, :2].copy()
    if fit == "radial" and "swatch" not in settings:
        tex = tex.crop((tex.width//2-3, 0, tex.width//2+3, tex.height))
        uv[:, 0] = .5
    elif fit == "grid" and "swatch" not in settings:
        tex = tex.crop((6,0,14,tex.height))
        uv[:, 0] = .5
        uv[:, 1] = .05 + .9*y
    elif fit == "overhead":
        uv[:, 0] = .025 + .95*x
        uv[:, 1] = .025 + .95*z
    elif fit == "cylinder":
        # Project the grille onto the cap and repeat the perforations around the body.
        uv[:, 0] = .5 + .34*np.sin(2*np.arctan2(x-.5, z-.5))
        uv[:, 1] = .08 + .69*y
        cap = np.unique(mesh.faces[y[mesh.faces].min(1) >= .93 - 1e-6])
        uv[cap] = np.column_stack((.09 + .82*x[cap], .817 + .16*z[cap]))
    elif fit == "front":
        # Keep front labels off the sides and rear, splitting only the UV seam.
        front = z[mesh.faces].min(1) >= 1 - settings.get("projection", settings.get("seam", .042)) - 1e-6
        ids = np.unique(mesh.faces[~front])
        atlas = Image.new("RGB", (tex.width+64, tex.height), settings.get("case", color))
        atlas.paste(tex, mask=image.getchannel("A").resize(tex.size) if settings.get("mask") else None)
        uv[:, 0] = (.01 + .98*x)*tex.width/atlas.width
        uv[:, 1] = .01 + .98*y
        uv[ids] = [1-32/atlas.width, .5]
        tex = atlas
    elif "swatch" in settings:
        tex = tex.crop(tuple(round(i*n) for i,n in zip(settings["swatch"], tex.size*2)))
        if fit == "perforated":
            uv[:, 0] = x*settings["repeat"]
            uv[:, 1] = np.where(y > .72, y*12, z*9)
        else:
            uv[:, 0] = x*settings.get("repeat", 1)
            uv[:, 1] = (y-.5*z)*settings.get("repeat", 1)
    else:
        tex = Image.new("RGB", (1,1), "white")
    if settings.get("neutral"):
        tex = tex.getchannel("R").convert("RGB")
    if "tint" in settings:
        target = np.array(ImageColor.getrgb(settings["tint"]))
        values = np.asarray(tex).astype(float)
        tex = Image.fromarray(np.clip(values*target/np.maximum(values.mean((0,1)),1), 0,255).astype("uint8"))
    tex.format = "JPEG"
    material = trimesh.visual.material.PBRMaterial(baseColorTexture=tex,
        metallicFactor=settings.get("metal", .05), roughnessFactor=settings.get("roughness", .6))
    mesh.visual = trimesh.visual.TextureVisuals(uv=uv, material=material)
    if "trim" in settings:
        rgba = np.ones((len(y),4))
        rgba[y < settings["trim"], :3] = .022
        if fit == "tiers":
            rgba[y < settings["trim"], :3] = .4 if "tint" not in settings else .035
        mesh.visual.vertex_attributes["color"] = (rgba*255).astype("uint8")


def build(field, image, product):
    settings = product.get("settings", {})
    fit = settings.get("fit")
    mesh = radial(image, settings) if fit == "radial" else surface(field[..., 0], settings)
    # Interpolate appearance from the original neural field before rescaling.
    if not fit and "swatch" not in settings:
        rotation = Rotation.from_euler("xyz", settings.get("rotate", [0,0,0]), degrees=True)
        coords = rotation.inv().apply(mesh.vertices)[:, [2,0,1]].T
        rgb = np.column_stack([ndimage.map_coordinates(channel, coords, order=1)
                               for channel in np.moveaxis(field[..., 1:], -1, 0)])
    if fit == "front":
        seam = [0, 0, mesh.bounds[1,2] - settings.get("projection", settings.get("seam", .042))*mesh.extents[2]]
        mesh = mesh.slice_plane(seam, [0, 0, 1]) + mesh.slice_plane(seam, [0, 0, -1])
    if fit == "cylinder":
        seam = [0, mesh.bounds[1,1] - .07*mesh.extents[1], 0]
        mesh = mesh.slice_plane(seam, [0, 1, 0]) + mesh.slice_plane(seam, [0, -1, 0])
    if fit == "tiers":
        size = dimensions(product)
        normalize(mesh, size)
        mesh = tiers(mesh, size)
    floor = mesh.bounds[0,1] + settings.get("floor", 0)*mesh.extents[1]
    mesh.vertices[:,1] = np.maximum(mesh.vertices[:,1], floor)
    mesh.update_faces(mesh.nondegenerate_faces())
    texture(mesh, image, settings, product["colorHex"])
    if not fit and "swatch" not in settings:
        mesh.visual.vertex_attributes["color"] = trimesh.visual.color.to_rgba(rgb**2.2)
    if "seatHeight" in settings:
        # Move the seating surface without changing the back height or the footprint.
        x, y, z = ((mesh.vertices - mesh.bounds[0]) / mesh.extents).T
        seat = (abs(x-.5) < .35) & (abs(z-.63) < .2) & (y < .65)
        level = np.percentile(y[seat], 95)
        target = settings["seatHeight"] / product["dimensionsInches"]["height"]
        mesh.vertices[:, 1] = np.interp(y, [0, level, 1], [0, target, 1])
    if settings.get("flatTop"):
        mesh.vertices[:, 1] = np.minimum(mesh.vertices[:, 1], mesh.bounds[1, 1] - settings.get("topTrim", .005)*mesh.extents[1])
    mesh.remove_unreferenced_vertices()
    return mesh
