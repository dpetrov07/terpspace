#!/usr/bin/env python3
"""Turn strong PDF room proposals into an illustrative building catalog."""
import argparse
import copy
import contextlib
import hashlib
import io
import json
import subprocess
from pathlib import Path
from types import SimpleNamespace

import pymupdf

from draft_trace import draft
from geometry_templates import transformed_geometry, transformed_template_groups
from plan_geometry import convert, write_geometry
from space_discovery import drawing_lines
from building_config import load


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config')
    parser.add_argument('--floors', nargs='+', required=True)
    args = parser.parse_args()
    root = Path(args.config).parent
    generated = Path('src/data/generated')
    config = load(args.config)
    building = config['buildingId']
    ledger_path = Path(config.get('ledger', root / 'generated/space-ledger.json'))
    ledger = json.loads(ledger_path.read_text())
    decisions = config.get('reviewedSpaces', {})
    repeated = config.get('reviewedFamilies', {})
    recovered = set(config.get('recoveredRooms', []))
    floor_boundaries = {floor['floor']: {item['room'][1:]: item for item in floor['spaces'] if item['room'] and item['boundary']}
                        for floor in ledger['floors']}
    models, traces, rejected = {}, {}, {}
    trace_dir = root / 'generated/traces'
    trace_dir.mkdir(parents=True, exist_ok=True)
    model_dir = root / 'generated/models'
    model_dir.mkdir(parents=True, exist_ok=True)
    drafted = converted = 0
    for floor in ledger['floors']:
        if floor['floor'] not in args.floors:
            continue
        page = None
        for space in floor['spaces']:
            room = space['room']
            source_floor = config.get('recoverFromFloor', {}).get(floor['floor'])
            source = floor_boundaries.get(source_floor, {}).get(room[1:]) if room else None
            nearby = (source and abs(space['center'][0] - source['center'][0]) <= 8 and
                      abs(space['center'][1] - source['center'][1]) <= 8 and
                      abs((space['facilitiesSquareFeet'] or 0) - (source['facilitiesSquareFeet'] or 0)) <= 25)
            recovery = bool(source and (room in recovered or (not space['boundary'] and nearby)))
            if recovery:
                boundary = source['boundary']
                if len(boundary) > 4:
                    x0, y0, x1, y1 = source['bounds']
                    boundary = [[x0, y1], [x0, y0], [x1, y0], [x1, y1]]
                space = {**space, 'boundary': boundary, 'bounds': source['bounds']}
            reviewed = root / 'reviewed' / f'{room}.json' if room else None
            seed = repeated.get(room[1:]) if room and floor['floor'] in config.get('reviewedFamilyFloors', args.floors) else None
            family_trace = root / 'reviewed' / f'{seed}.json' if seed and room != seed else None
            use = decisions.get(room, {}).get('use') if room else None
            if not room or (use and use != 'bedroom') or (not space['boundary'] and not reviewed.exists() and not (family_trace and family_trace.exists())):
                continue
            if space['facilitiesUse'] != '900 RESIDENTIAL' or not 120 <= (space['facilitiesSquareFeet'] or 0) <= 350:
                continue
            try:
                trace_path = trace_dir / f'{room}.json'
                sources = [ledger_path, Path(floor['pdf']), Path('scripts/draft_trace.py')]
                if reviewed.exists():
                    sources.append(reviewed)
                if family_trace and family_trace.exists():
                    sources.append(family_trace)
                if reviewed.exists():
                    trace = json.loads(reviewed.read_text())
                elif family_trace and family_trace.exists():
                    trace = copy.deepcopy(json.loads(family_trace.read_text()))
                    trace['pdf'] = floor['pdf']
                    trace['sha256'] = hashlib.sha256(Path(floor['pdf']).read_bytes()).hexdigest()
                    trace['roomLabel'] = room
                    trace['drawing'] = trace['drawing'].replace(seed[0], room[0], 1)
                    for attached in trace.get('attachedSpaces', []):
                        attached['roomNumber'] = room + attached['roomNumber'][len(seed):]
                    if 'reportedArea' in trace:
                        trace['reportedArea']['squareFeet'] = space['facilitiesSquareFeet']
                elif (trace_path.exists() and trace_path.stat().st_mtime >= max(source.stat().st_mtime for source in sources)
                      and json.loads(trace_path.read_text()).get('recoveredFrom') == (source_floor if recovery else None)):
                    trace = json.loads(trace_path.read_text())
                else:
                    if page is None:
                        page = pymupdf.open(floor['pdf'])[floor['page'] - 1]
                        horizontal, vertical = drawing_lines(page, 3)
                        drawings = page.get_drawings()
                    trace = draft(config, floor, space, page, horizontal, vertical, drawings)
                    if recovery:
                        trace['recoveredFrom'] = source_floor
                    drafted += 1
                kinds = sorted(opening['kind'] for opening in trace['openings'])
                if kinds != ['door', 'window'] and not (family_trace or reviewed.exists() or
                                                       (recovery and kinds.count('door') == 1 and kinds.count('window') >= 1 and trace['fixtures'])):
                    rejected[room] = 'needs one clear door and exterior window'
                    continue
                content = json.dumps(trace, indent=2) + '\n'
                if not trace_path.exists() or trace_path.read_text() != content:
                    trace_path.write_text(content)
                output = generated / f'{building}-{room}.ts'
                model_path = model_dir / f'{room}.json'
                dependencies = [trace_path, Path(floor['pdf']), Path('scripts/plan_geometry.py')]
                if family_trace and family_trace.exists():
                    dependencies.append(family_trace)
                if model_path.exists() and model_path.stat().st_mtime >= max(source.stat().st_mtime for source in dependencies):
                    model = json.loads(model_path.read_text())
                    write_geometry(output, model)
                else:
                    with contextlib.redirect_stdout(io.StringIO()):
                        model = convert(SimpleNamespace(trace=str(trace_path), out=str(output), preview=None))
                    model_path.write_text(json.dumps(model) + '\n')
                    converted += 1
                difference = abs(model['areaCheck'].get('differencePercent', 0))
                if difference > 12:
                    rejected[room] = f'area differs by {difference:.1f}%'
                    continue
                models[room], traces[room] = model, trace
            except (ValueError, KeyError, IndexError) as error:
                rejected[room] = str(error)
    preferred = [room for room in sorted(models) if room == '1251' or room[0] != '1']
    groups = transformed_template_groups(models, preferred=preferred)
    shared = {room: (seed, match) for seed, members in groups for room, match in members.items() if room != seed}
    imports, rows = [], []
    for room in sorted(models):
        geometry = models[room]
        if room in shared:
            seed, match = shared[room]
            geometry = transformed_geometry(models[seed], geometry, match)
            area = models[seed]['areaCheck'].copy()
            reported = models[room].get('reportedArea', {}).get('squareFeet')
            if reported:
                area.update(reportedSquareFeet=reported,
                            differenceSquareFeet=round(area['tracedSquareFeet'] - reported, 4),
                            differencePercent=round((area['tracedSquareFeet'] - reported) / reported * 100, 4))
            geometry['areaCheck'] = area
        imports.append(f'import {{ geometry as room{room} }} from "./{building}-{room}";')
        if room in shared:
            # The raw module remains available; the app receives the canonical family shape.
            row_geometry = json.dumps({key: geometry[key] for key in ('walls', 'openings', 'fixtures', 'areaCheck')
                                       if key in geometry} | ({'interiorWalls': geometry['interiorWalls']} if 'interiorWalls' in geometry else {}))
            expression = f'{{ ...room{room}, ...{row_geometry} }}'
        else:
            expression = f'room{room}'
        trace = traces[room]
        notes = {'room': room, 'pdf': trace['pdf'], 'drawing': trace['drawing'],
                 'family': shared[room][0] if room in shared else room,
                 'description': trace['description'], 'boundaryNotes': trace['boundaryNotes'],
                 'limitations': trace['limitations']}
        rows.append(f'  {{ geometry: {expression}, notes: {json.dumps(notes)} }}')
    catalog = generated / f'{building}-room-catalog.ts'
    content = '// Generated by scripts/generate_auto_rooms.py; do not edit.\n' + '\n'.join(imports) + '\nexport const roomCatalog = [\n' + ',\n'.join(rows) + '\n] as const;\n'
    if not catalog.exists() or catalog.read_text() != content:
        catalog.write_text(content)
    queue = root / 'generated/room-review.json'
    facilities = json.loads(Path(config['facilities']).read_text())['rooms']
    missing = [room for room in ledger['facilitiesWithoutEnclosure'] if room[0] in args.floors]
    possible_bedrooms = [room for room in missing if room not in models and
                         decisions.get(room, {}).get('use') != 'support' and
                         facilities[room]['roomUse'] == '900 RESIDENTIAL' and
                         120 <= facilities[room]['squareFeet'] <= 350]
    queue.write_text(json.dumps({'included': sorted(models), 'rejectedClosedRooms': rejected,
                                 'possibleBedroomsWithoutEnclosure': possible_bedrooms,
                                 'facilitiesWithoutEnclosure': missing,
                                 'families': {seed: sorted(members) for seed, members in groups}}, indent=2) + '\n')
    subprocess.run(['node', 'scripts/publish_room_catalog.cjs', building, '--clean-intermediates'], check=True)
    print(f'{len(models)} rooms on floors {", ".join(args.floors)}, {len(groups)} shared families, {len(rejected)} closed-room rejections; '
          f'{drafted} traces drafted, {converted} geometries converted; review: {queue}')


if __name__ == '__main__':
    main()
