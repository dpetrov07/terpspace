"""Load a building's small durable configuration and room-use decisions."""
import json
from pathlib import Path


def load(path):
    config = json.loads(Path(path).read_text())
    if config.get('reviews'):
        config['reviewedSpaces'] = json.loads(Path(config['reviews']).read_text())
    return config
