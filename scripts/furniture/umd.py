"""Photo-guided UMD furniture, dimensioned in inches per the shared furnishings diagram."""
from collections import defaultdict
import os
import subprocess
import sys

import numpy as np
from PIL import Image
import trimesh

from pathlib import Path

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "public"

OUT = PUBLIC / "university-models"
oak = Image.open(PUBLIC / "textures/honey-oak.webp")
oak.thumbnail((512, 512))
oak.format = "JPEG"
parts = defaultdict(list)


def material(color, roughness, metal=0, texture=None):
    return trimesh.visual.material.PBRMaterial(baseColorFactor=[*np.round(255*(np.array(color)/255)**2.2).astype(int), 255],
        baseColorTexture=texture, metallicFactor=metal, roughnessFactor=roughness)


materials = {
    "oak": material((233, 174, 80), .53, texture=oak),
    "steel": material((28, 26, 23), .44, .26),
    "shell": material((32, 33, 35), .48),
    "mattress": material((208, 210, 206), .91),
    "welt": material((155, 158, 157), .78),
    "pin": material((136, 124, 100), .4, .5),
}


def panel(kind, center, size, radius=.075, grain=0, bend=None):
    # Project a face grid onto rounded edges, keeping planar faces and continuous normals.
    half = np.array(size) / 2
    inner = half - radius
    axes = [np.r_[-h, np.linspace(-r, r, 12 if bend else 2), h] for h,r in zip(half, inner)]
    for axis in range(3):
        i, j = (axis+1)%3, (axis+2)%3
        for sign in (-1, 1):
            a, b = np.meshgrid(axes[i], axes[j])
            v = np.empty((a.size, 3))
            v[:,axis], v[:,i], v[:,j] = sign*half[axis], a.ravel(), b.ravel()
            core = np.clip(v, -inner, inner)
            v = core + trimesh.unitize(v-core)*radius
            if bend:
                bend(v)
            idx = np.arange(a.size).reshape(a.shape)[:-1,:-1].ravel()
            w = a.shape[1]
            faces = np.vstack([idx[:,None]+offset for offset in ([0,1,w+1], [0,w+1,w])])
            u = grain if grain != axis else i
            uv = v[:, [u, j if u == i else i]] / [37, 20] + [.5, .137*sum(center)]
            parts[kind].append((v + center, faces[:,::sign], uv))


def tube(kind, start, end, radius):
    m = trimesh.creation.cylinder(radius, segment=[start, end], sections=12)
    parts[kind].append((m.vertices, m.faces, np.zeros((len(m.vertices),2))))


def desk():
    panel("oak", (0,29.55,0), (42,.9,26), .11)
    panel("oak", (0,55.58,-7), (42,.84,12))
    panel("oak", (0,45,-7), (39,.75,11.6))
    for side in (-1, 1):
        x = side*20
        for z in (-12, 12):
            panel("steel", (x,14.55,z), (1.15,29.1,1.15))
        panel("steel", (x,.55,0), (1.15,1.1,23))
        panel("steel", (x,28.55,0), (1.15,1.1,23))
        for z in (-12.2, -1.8):
            panel("steel", (x,42.58,z), (1.15,25.16,1.15))
        panel("steel", (x,44.6,-7), (1.15,1.2,10))
    for h in (28.35, 45.9, 54.5):
        panel("steel", (0,h,-12.15), (39,1.3,1))


def dresser():
    panel("oak", (0,38.6,0), (30,.8,24))
    for x in (-14.6,14.6):
        panel("oak", (x,19.1,0), (.8,38.2,24), grain=1)
    panel("oak", (0,19,-11.6), (28.4,38,.8), grain=1)
    panel("oak", (0,.86,9.6), (28.4,1.72,.8))
    panel("steel", (0,19.9,10.7), (28.4,36.6,.25))
    for row in range(4):
        y = 1.6 + row*9.12
        panel("oak", (0,y+4.42,11.5), (28.18,8.72,1), .105)
        panel("oak", (0,y+8.77,11.12), (28.12,.35,.6))


def bed():
    for end in (-1,1):
        x = 41.5*end
        for z in (-18.5,18.5):
            panel("oak", (x,17.65,z), (2,35.3,2), .13, grain=1)
            tube("pin", (x,35.3,z), (x,36,z), .44)
            panel("steel", (x-end*.95,18,z), (.1,30,.55), .035)
        for y in (10,21,32):
            panel("steel", (x,y,0), (1.05,2.65,35))
    panel("lift-oak", (0,29.55,0), (81,.9,36))
    for z in (-18.75,18.75):
        panel("lift-steel", (0,28.625,z), (81,2.75,1.5))
    panel("lift-mattress", (0,33,0), (79.94,5.3,35.94), .48)
    for y in (30.32,35.68):
        panel("lift-mattress", (0,y,0), (79.9,.64,35.9), .31)
    for y in (30.65,35.35):
        panel("lift-welt", (0,y,0), (80,.15,36), .07)


def chair():
    def seat(v):
        x, y, z = v.T
        y += .45*(x/9)**2 - .55*(z/8)**6
        x *= 1 - .095*(z/8)**6

    def back(v):
        x, y, z = v.T
        z += 1.55*(x/9)**2 - .14*y
        x *= 1 - .075*(y/6)**6

    panel("shell", (0,17.65,1), (18,.7,17), .32, bend=seat)
    panel("shell", (0,26,-9.35), (18,12,.48), .23, bend=back)
    for s in (-1,1):
        for z in (-10,10):
            tube("steel", (s*9,.32,z), (s*7.75,16.9,z*.72), .41)
            tube("shell", (s*9,0,z), (s*9,.5,z), .5)
        tube("steel", (s*7.75,16.9,-7.2), (s*7.75,16.9,7.2), .42)
        tube("steel", (s*7.75,16.9,-7.2), (s*7.75,26,-8.6), .39)
    for z in (-6,6):
        tube("steel", (-7.75,16.75,z), (7.75,16.75,z), .4)


def export(model):
    parts.clear()
    model()
    scene = trimesh.Scene()
    for name, group in parts.items():
        vertices, faces, uv = zip(*group)
        mesh = trimesh.Trimesh(*trimesh.util.append_faces(vertices, faces), process=False)
        mesh.apply_scale(.0254)
        mesh.visual = trimesh.visual.TextureVisuals(uv=np.vstack(uv), material=materials[name.split("-")[-1]])
        scene.add_geometry(mesh, node_name=name, geom_name=name)
    path = OUT / f"{model.__name__}.glb"
    scene.export(path, include_normals=True)
    print(path.name, scene.extents/.0254, path.stat().st_size)
    subprocess.run([os.environ.get("BLENDER_PYTHON", sys.executable), HERE / "render.py",
                    path, path.with_suffix(".png"), "256", ".55"], check=True, stdout=subprocess.DEVNULL)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for model in (bed, desk, dresser, chair):
        if not sys.argv[1:] or model.__name__ in sys.argv[1:]:
            export(model)
