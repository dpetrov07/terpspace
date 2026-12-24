#!/usr/bin/env python3
"""Generate a building's space ledger and any reviewed room catalog."""
import argparse
import json
import subprocess
import sys
from pathlib import Path
from building_config import load

def summary(config, ledger):
    from collections import Counter
    spaces = [space for floor in ledger['floors'] for space in floor['spaces']]
    families = Counter(space['familyCandidate'] for space in spaces if space.get('suggestedUse') == 'bedroom-candidate' and space.get('familyCandidate'))
    representatives = {space['familyCandidate']: space['room'] for space in spaces if space.get('room') and space['familyCandidate'] in families}
    print(f"{config['buildingId']}: {len(spaces)} proposals, {sum(space['boundary'] is not None for space in spaces)} enclosures, "
          f"{len(ledger['facilitiesWithoutEnclosure'])} Facilities rooms without enclosure")
    print('Largest bedroom leads: ' + ', '.join(f'{family} ({count}, e.g. {representatives.get(family)})' for family, count in families.most_common(8)))
    queue = Path(config.get('ledger', Path('floor_plans') / config['buildingId'] / 'generated/space-ledger.json')).with_name('room-review.json')
    if queue.exists():
        review = json.loads(queue.read_text())
        print(f"Catalog: {len(review['included'])} included, {len(review['rejectedClosedRooms'])} rejected closed rooms, "
              f"{len(review['possibleBedroomsWithoutEnclosure'])} bedroom leads without enclosure, {len(review['families'])} families")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config')
    parser.add_argument('--partial', action='store_true', help='Build reviewed rooms while unresolved bedroom candidates remain in the ledger')
    parser.add_argument('--publish', action='store_true', help='Publish using the configured generation mode')
    parser.add_argument('--summary', action='store_true', help='Print a compact summary from cached extraction results')
    parser.add_argument('--refresh', action='store_true', help='Recompute discovery despite a fresh cache')
    args = parser.parse_args()
    path = Path(args.config)
    config = load(path)
    output = Path(config.get('ledger', path.parent / 'generated/space-ledger.json'))
    if args.summary:
        if config.get('generation') == 'reviewed':
            from collections import Counter
            rooms = json.loads(Path(config['inventory']).read_text())['rooms']
            counts = Counter(room['roomUse']['status'] for room in rooms)
            print(f"{config['buildingId']}: {len(rooms)} reviewed decisions; " + ', '.join(f'{status} {count}' for status, count in counts.items()))
            print(f"Geometry: {sum('template' in room for room in rooms)} translated family members, "
                  f"{sum('trace' in room and 'template' not in room for room in rooms)} source traces")
        else:
            summary(config, json.loads(output.read_text()))
        return
    if args.publish and config.get('generation') == 'reviewed':
        subprocess.run([sys.executable, 'scripts/room_pipeline.py', '--config', str(path), 'build', '--no-preview'], check=True)
        return
    from space_discovery import discover
    output.parent.mkdir(parents=True, exist_ok=True)
    sources = [path, Path('scripts/space_discovery.py'), Path('scripts/vector_labels.py')]
    if config.get('facilities'):
        sources.append(Path(config['facilities']))
    sources += [Path(floor['pdf']) for floor in config['floors']]
    if config.get('vectorFontSamples'):
        sources.append(Path(config['vectorFontSamples']))
    if config.get('reviews'):
        sources.append(Path(config['reviews']))
    cached = output.exists() and not args.refresh and output.stat().st_mtime >= max(source.stat().st_mtime for source in sources)
    if cached:
        ledger = json.loads(output.read_text())
    else:
        ledger = discover(config)
        output.write_text(json.dumps(ledger, indent=2) + '\n')
    enclosed = sum(space['boundary'] is not None for floor in ledger['floors'] for space in floor['spaces'])
    candidates = [space for floor in ledger['floors'] for space in floor['spaces'] if space.get('suggestedUse') == 'bedroom-candidate']
    print(f"{config['buildingId']}: {enclosed} enclosures, {len(candidates)} bedroom leads, "
          f"{len(ledger['facilitiesWithoutPlanLabel'])} Facilities IDs without a plan label, "
          f"{len(ledger['facilitiesWithoutEnclosure'])} without a closed region; {'cached' if cached else 'updated'} ledger: {output}")
    if args.publish and config.get('generation') == 'representative':
        from publish_representative_rooms import publish
        publish(config, path)
        return
    if args.publish and config.get('generation') == 'assisted':
        subprocess.run([sys.executable, 'scripts/generate_auto_rooms.py', str(path), '--floors', *config['catalogFloors']], check=True)
        return
    if not config.get('inventory'):
        print('No reviewed inventory configured; discovery only. Room use and geometry remain in the ledger.')
        return
    inventory = json.loads(Path(config['inventory']).read_text())['rooms']
    reviewed = {entry['room']: entry for entry in inventory}
    pending = sorted({space['room'] or space['id'] for space in candidates
                      if not space['room'] or space['room'] not in reviewed or
                      reviewed[space['room']]['roomUse']['status'] not in ('likely-bedroom', 'excluded', 'attached-auxiliary')})
    if pending and not args.partial:
        raise SystemExit(f"Review likely bedrooms before catalog generation ({len(pending)}): {', '.join(pending[:20])}"
                         + (' ...' if len(pending) > 20 else ''))
    subprocess.run([sys.executable, 'scripts/room_pipeline.py', '--config', str(path), 'build', '--no-preview'], check=True)
    if pending:
        print(f'Partial catalog: {len(pending)} bedroom leads still need review; see {output}')


if __name__ == '__main__':
    main()
