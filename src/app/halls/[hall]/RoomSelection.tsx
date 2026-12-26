"use client";

import { track, roomContext } from "@/lib/analytics";
import { useEffect, useState } from "react";
import Link from "next/link";
import { HallPhoto } from "@/components/HallPhoto";
import { Icon, PlanHeader } from "@/components/PlanHeader";
import { RoomPreview, usePreview } from "@/components/RoomPreview";
import { furniture } from "@/data/furniture";
import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { exactRooms, loadRoom, representativeRooms, residenceHalls, roomTypeLabel } from "@/data/rooms";
import { furnitureFootprint } from "@/lib/furniture-placement";
import { SearchMenu } from "./SearchMenu";

function feet(meters: number) {
  const inches = Math.round(meters / 0.0254);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
}

function roomInfo(room: Room) {
  const bounds = roomBounds({ ...room, attachedSpaces: undefined });
  const area = room.reportedArea?.squareFeet ?? Math.round(Math.abs(room.walls.reduce((sum, { start, end }) =>
    sum + start.x * end.z - end.x * start.z, 0)) / 2 / 0.3048 ** 2);
  return { bounds, area,
    dimensions: `${feet(bounds.width)} × ${feet(bounds.depth)}` };
}

function RoomType({ room }: { room: Room }) {
  const { area, dimensions } = roomInfo(room);
  const b = roomBounds(room);
  const attached = room.attachedSpaces ?? [];
  const suite = attached.some(space => space.kind === "bedroom");
  return <>
    <svg aria-hidden="true" viewBox={`${b.centerX - b.width / 2 - .1} ${b.centerZ - b.depth / 2 - .1} ${b.width + .2} ${b.depth + .2}`}>
      {attached.map(space => <polygon key={space.roomNumber} points={space.walls.map(({ start }) => `${start.x},${start.z}`).join(" ")}
        fill={space.kind === "bathroom" ? "#c4d0d0" : "#e7d9c8"} stroke="#897869" strokeWidth=".09" />)}
      <polygon points={room.walls.map(({ start }) => `${start.x},${start.z}`).join(" ")} fill="#e7d9c8" stroke="#897869" strokeWidth=".09" />
      {[...room.fixtures, ...attached.flatMap(space => space.fixtures)].map(closet => <rect key={closet.id} x={closet.x - closet.width / 2} y={closet.z - closet.depth / 2}
        width={closet.width} height={closet.depth} fill="#cdbda9" stroke="#897869" strokeWidth=".035" />)}
      {room.interiorWalls?.map(wall => <line key={wall.id} x1={wall.start.x} y1={wall.start.z} x2={wall.end.x} y2={wall.end.z} stroke="#897869" strokeWidth=".09" />)}
      {room.defaultLayout.furniture.map(item => {
        const f = furnitureFootprint(item);
        return <rect key={item.id} x={f.x - f.width / 2} y={f.z - f.depth / 2} width={f.width} height={f.depth} rx=".045"
          fill={furniture[item.furnitureId].category === "bed" ? "#fffdf7" : "#cd904c"} stroke="#a87748" strokeWidth=".04" />;
      })}
    </svg>
    <span><strong>{roomTypeLabel(room)}</strong>≈ {dimensions}<br />≈ {area} sq ft{suite && <> per bedroom<br />Two bedrooms with shared bathroom access</>}</span>
  </>;
}

export function RoomSelection({ hallId, room, example }: { hallId: string; room?: string; example?: string }) {
  const hall = residenceHalls.find(item => item.id === hallId)!;
  const hasNumberedRooms = exactRooms && hall.rooms.some(item => item.floor);
  const [exact, setExact] = useState(hasNumberedRooms && hall.rooms.some(item => item.id === room));
  const [roomId, setRoomId] = useState(room ?? hall.featuredRoomId);
  const [exampleId, setExampleId] = useState(example);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [types, setTypes] = useState<Room[]>();
  useEffect(() => {
    if (exact || types) return;
    let active = true;
    setFailed(false);
    representativeRooms(hall).then(ids => Promise.all(ids.map(loadRoom))).then(results => {
      if (!active) return;
      setTypes(results.map(result => result.room));
      if (hasNumberedRooms && !results.length) setExact(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [hall, exact, types, hasNumberedRooms, attempt]);

  const selected = hall.rooms.find(item => item.id === roomId) ?? hall.rooms[0];
  const floors = [...new Set(hall.rooms.map(item => item.floor))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const onFloor = (floor: string) => hall.rooms.filter(item => item.floor === floor).sort((a, b) => a.number.localeCompare(b.number));
  const rooms = onFloor(selected.floor);
  const sample = types?.find(item => item.id === exampleId) ?? types?.[0];
  const { room: actual, failed: exactFailed } = usePreview(exact ? selected.id : undefined, attempt);
  const preview = exact ? (actual?.id === selected.id ? actual : undefined) : sample;
  const query = exact ? `room=${encodeURIComponent(selected.id)}` : `example=${encodeURIComponent(sample?.id ?? hall.featuredRoomId)}`;
  const planner = `/rooms?${query}`;
  useEffect(() => {
    if (preview && window.location.search !== `?${query}`) window.history.replaceState(null, "", `?${query}`);
  }, [preview, query]);

  useEffect(() => {
    if (failed || exactFailed) track("load_failure", { stage: "preview", hall: hallId });
  }, [failed, exactFailed, hallId]);
  useEffect(() => {
    if (sample && !exampleId && !exact) track("room_type", { ...roomContext(sample, roomTypeLabel(sample)), source: "default" });
  }, [sample, exampleId, exact]);

  return <main className="home-shell">
    <PlanHeader planner={planner} backHref="/halls" />
    <div className="selection">
      <section className="choices">
        <div className="hall-heading">
          <h1>{hall.name}</h1>
          <HallPhoto hall={hall} />
        </div>
        {hasNumberedRooms && <div className="choice-pair">
          <button disabled={types?.length === 0} aria-pressed={!exact} onClick={() => setExact(false)}><Icon name="design" /><strong>Explore Room Types</strong></button>
          <button aria-pressed={exact} onClick={() => setExact(true)}><Icon name="search" /><strong>Find My Room</strong></button>
        </div>}
        {exact ? <section>
          <div className="choice-pair">
            <SearchMenu label="Floor" value={selected.floor} options={floors} select={floor => setRoomId(onFloor(floor)[0].id)} />
            <SearchMenu label="Room Number" value={selected.number} options={rooms.map(item => item.number)} select={number => setRoomId(rooms.find(item => item.number === number)!.id)} />
          </div>
          {preview && <p>≈ {roomInfo(preview).dimensions}</p>}
        </section> : <section>
          <h2>Room type</h2>
          <p>These examples represent typical rooms. Your room’s dimensions and furnishings may vary.</p>
          <div className="choice-pair room-types">
            {types?.map(type => <button key={type.id} aria-pressed={type.id === sample?.id} onClick={() => {
              if (type.id !== sample?.id) track("room_type", { ...roomContext(type, roomTypeLabel(type)), source: "selected" });
              setExampleId(type.id);
            }}><RoomType room={type} /></button>)}
          </div>
        </section>}
        {preview && <Link className="home-start" href={planner} onClick={() => track("editor_launch", { source: "hall", ...roomContext(preview, roomTypeLabel(preview)) })}>Start Planning <span aria-hidden="true">→</span></Link>}
      </section>
      <RoomPreview room={preview} retry={(exact ? exactFailed : failed) ? () => { track("retry", { stage: "preview", hall: hallId }); setAttempt(n => n + 1); } : undefined} />
    </div>
  </main>;
}
