"""Single-view CPU inference. Cache the field separately from mesh processing."""
from functools import cache
from pathlib import Path
import os
import sys

import numpy as np
from PIL import Image
import torch

CACHE = Path(__file__).resolve().parents[2] / "furniture/generated"
os.environ["HF_HOME"] = str(CACHE / "hf")
os.environ["HF_HUB_OFFLINE"] = "1"
sys.path.insert(0, str(CACHE / "TripoSR"))
from tsr.system import TSR


@cache
def model():
    torch.set_num_threads(4)
    net = TSR.from_pretrained(str(CACHE / "TripoSR-weights"), "config.yaml", "model.ckpt")
    net.renderer.set_chunk_size(32768)
    return net.eval()


@torch.inference_mode()
def infer(image, path, resolution=144):
    net = model()
    side = round(max(image.size) / .85)
    canvas = Image.new("RGB", (side, side), (128, 128, 128))
    canvas.paste(image, ((side-image.width)//2, (side-image.height)//2), image)
    scene = net([canvas], device="cpu")[0]
    axis = torch.linspace(-net.renderer.cfg.radius, net.renderer.cfg.radius, resolution)
    fields = []
    for slab in axis.split(4):
        xyz = torch.stack(torch.meshgrid(slab, axis, axis, indexing="ij"), -1)
        result = net.renderer.query_triplane(net.decoder, xyz, scene)
        fields.append(torch.cat([result["density_act"].clamp(max=60000), result["color"]], -1).half())
    np.save(path, torch.cat(fields).numpy())
