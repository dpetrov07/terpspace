#!/bin/sh
set -eu
cd "$(dirname "$0")/../../furniture"
mkdir -p generated
cd generated
if [ ! -d TripoSR ]; then
  git clone https://github.com/VAST-AI-Research/TripoSR.git
  git -C TripoSR checkout 107cefdc244c39106fa830359024f6a2f1c78871
fi
# We supply cutouts and extract the surface with scikit-image on CPU.
sed -i.bak '/^import rembg$/d' TripoSR/tsr/utils.py
sed -i.bak '/^from torchmcubes import marching_cubes$/d' TripoSR/tsr/models/isosurface.py
mkdir -p TripoSR-weights
for file in config.yaml model.ckpt; do
  if [ ! -s "TripoSR-weights/$file" ]; then
    curl -fL "https://huggingface.co/stabilityai/TripoSR/resolve/main/$file" -o "$file.tmp"
    mv "$file.tmp" "TripoSR-weights/$file"
  fi
done
HF_HOME="$PWD/hf" python -c 'from huggingface_hub import hf_hub_download; hf_hub_download("facebook/dino-vitb16", "config.json")'
