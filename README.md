# UMD Dorm Room Planner

First prototype of a scaled Pyon-Chen double room in Next.js, React Three Fiber, and Three.js.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Drag to orbit, right drag to pan, and scroll to zoom.

All scene distances are inches. The temporary room dimensions, openings, and furniture placements are in `src/data/pyon-chen-double.ts`. Furniture footprint dimensions are in `src/data/furniture.ts`. To add a room, add another `Room` data file and pass it to `RoomViewer`; the renderer builds the floor, walls, openings, and furniture from that data.
