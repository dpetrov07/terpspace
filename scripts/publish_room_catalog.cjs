// Publish a compact, browser-ready catalog from the geometry pipeline's generated catalog.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require.extensions['.ts'] = (module, filename) => {
  let source = fs.readFileSync(filename, 'utf8');
  source = source.replace(/^import \{ geometry as (\w+) \} from "(.*?)";/gm,
    (_, name, target) => `const ${name} = require("${target}").geometry;`);
  source = source.replace(/^import type .*;$/gm, '').replace(/: PlanGeometry =/g, ' =');
  source = source.replace(/export const (\w+) =/g, 'exports.$1 =').replace(/ as const;/g, ';');
  module._compile(source, filename);
};
const building = process.argv[2];
if (!/^[a-z0-9-]+$/.test(building || '')) throw new Error('Expected building ID');
const generated = path.resolve('src/data/generated');
const catalogPath = path.join(generated, building === 'pyon-chen' ? 'room-catalog.ts' : `${building}-room-catalog.ts`);
const { roomCatalog } = require(catalogPath);
const families = {};
const rooms = roomCatalog.map(({ geometry, notes }) => {
  const number = notes.roomLabel || notes.room;
  const base = Object.fromEntries(['walls', 'interiorWalls', 'fixtures', 'attachedSpaces'].filter(key => geometry[key] !== undefined).map(key => [key, geometry[key]]));
  const attachedRoomNumbers = building === 'johnson-whittle' ? base.attachedSpaces?.map(space => space.roomNumber) : undefined;
  if (attachedRoomNumbers) base.attachedSpaces = base.attachedSpaces.map(space => ({ ...space, roomNumber: '' }));
  const key = crypto.createHash('sha256').update(JSON.stringify(base)).digest('hex').slice(0, 16);
  families[key] ||= base;
  return { id: `${building}-${number}-outline`, number, floor: number[0], family: key,
    openings: geometry.openings, reportedArea: geometry.reportedArea, ...(attachedRoomNumbers ? { attachedRoomNumbers } : {}), notes };
});
const out = path.resolve('private/room-data');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, `${building}.json`), JSON.stringify({ buildingId: building, families, rooms }) + '\n');
const indexPath = path.join(out, 'index.json');
const index = fs.existsSync(indexPath) ? JSON.parse(fs.readFileSync(indexPath)) : { buildings: [] };
const name = building === 'pyon-chen' ? 'Pyon-Chen Hall' : building === 'johnson-whittle' ? 'Johnson-Whittle Hall' : building.replace(/(^|-)(\w)/g, (_, _dash, letter) => letter.toUpperCase());
const entry = { id: building, name, featuredRoomId: rooms.find(r => r.number === (building === 'pyon-chen' ? '4136' : '2235'))?.id || rooms[0].id,
  rooms: rooms.map(({ id, number, floor }) => ({ id, number, floor })) };
index.buildings = [...index.buildings.filter(b => b.id !== building), entry].sort((a, b) => a.id === 'pyon-chen' ? -1 : b.id === 'pyon-chen' ? 1 : a.id.localeCompare(b.id));
fs.writeFileSync(indexPath, JSON.stringify(index) + '\n');
console.log(`${building}: ${rooms.length} rooms, ${Object.keys(families).length} canonical geometries`);

if (process.argv.includes('--clean-intermediates')) {
  for (const file of fs.readdirSync(generated)) {
    if (file === path.basename(catalogPath) || file.startsWith(`${building}-`) && file.endsWith('.ts'))
      fs.unlinkSync(path.join(generated, file));
  }
}
