"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HallPhoto, Icon, PlanHeader } from "@/components/PlanHeader";
import { FurnitureThumbnail } from "@/components/FurnitureThumbnail";
import { RoomPreview, usePreview } from "@/components/RoomPreview";
import { furniture, type FurnitureId } from "@/data/furniture";
import type { Room } from "@/data/room";
import { roomBounds } from "@/data/room-geometry";
import { loadRoom, representativeRooms, residenceHalls } from "@/data/rooms";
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
  const beds = room.defaultLayout.furniture.filter(item => furniture[item.furnitureId].category === "bed").length;
  const occupancy = room.intendedOccupancy ?? (beds || (area >= 190 ? 2 : 1));
  return { bounds, area, occupancy, title: occupancy === 2 ? "Double Bedroom" : "Single Bedroom",
    dimensions: `${feet(bounds.width)} × ${feet(bounds.depth)}` };
}

function RoomType({ room }: { room: Room }) {
  const { bounds: b, title, area, dimensions } = roomInfo(room);
  return <>
    <svg aria-hidden="true" viewBox={`${b.centerX - b.width / 2 - .1} ${b.centerZ - b.depth / 2 - .1} ${b.width + .2} ${b.depth + .2}`}>
      <polygon points={room.walls.map(({ start }) => `${start.x},${start.z}`).join(" ")} fill="#e7d9c8" stroke="#897869" strokeWidth=".09" />
      {room.defaultLayout.furniture.map(item => {
        const f = furnitureFootprint(item);
        return <rect key={item.id} x={f.x - f.width / 2} y={f.z - f.depth / 2} width={f.width} height={f.depth} rx=".045"
          fill={furniture[item.furnitureId].category === "bed" ? "#fffdf7" : "#cd904c"} stroke="#a87748" strokeWidth=".04" />;
      })}
    </svg>
    <span><strong>{title}</strong>≈ {dimensions}<br />≈ {area} sq ft</span>
  </>;
}

function Furnishings({ room }: { room: Room }) {
  const counts = new Map<FurnitureId, number>();
  for (const { furnitureId } of room.defaultLayout.furniture) counts.set(furnitureId, (counts.get(furnitureId) ?? 0) + 1);
  return <section className="included">
    <h2><Icon name="bed" />Included Furniture</h2>
    <div>{Array.from(counts, ([id, count]) => <span key={id}><FurnitureThumbnail id={id} />{count} × {furniture[id].name}</span>)}</div>
    <p>{counts.size ? "Furniture is illustrative. Confirm what’s provided with your hall." : "Furniture information is unavailable for this room."}</p>
  </section>;
}

export function RoomSelection({ hallId, room, example }: { hallId: string; room?: string; example?: string }) {
  const hall = residenceHalls.find(item => item.id === hallId)!;
  const [exact, setExact] = useState(hall.rooms.some(item => item.id === room));
  const [roomId, setRoomId] = useState(room ?? hall.featuredRoomId);
  const [exampleId, setExampleId] = useState(example);
  const [types, setTypes] = useState<Room[]>();
  useEffect(() => {
    if (exact || types) return;
    representativeRooms(hall).then(ids => Promise.all(ids.map(loadRoom))).then(results => {
      setTypes(results.map(result => result.room));
      if (!results.length) setExact(true);
    });
  }, [hall, exact, types]);

  const selected = hall.rooms.find(item => item.id === roomId) ?? hall.rooms[0];
  const floors = [...new Set(hall.rooms.map(item => item.floor))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const onFloor = (floor: string) => hall.rooms.filter(item => item.floor === floor).sort((a, b) => a.number.localeCompare(b.number));
  const rooms = onFloor(selected.floor);
  const sample = types?.find(item => item.id === exampleId) ?? types?.[0];
  const actual = usePreview(exact ? selected.id : undefined);
  const preview = exact ? (actual?.id === selected.id ? actual : undefined) : sample;
  const info = preview && roomInfo(preview);
  const query = exact ? `room=${encodeURIComponent(selected.id)}` : `example=${encodeURIComponent(sample?.id ?? hall.featuredRoomId)}`;
  const planner = `/rooms?${query}`;
  useEffect(() => {
    if (preview && window.location.search !== `?${query}`) window.history.replaceState(null, "", `?${query}`);
  }, [preview, query]);

  return <main className="home-shell">
    <PlanHeader planner={planner} />
    <div className="selection">
      <section className="choices">
        <Link className="change-hall" href="/halls">← Change Building</Link>
        <div className="hall-heading">
          <HallPhoto id={hall.id} />
          <div><h1>{hall.name}</h1><p>{floors.length} floors · {hall.rooms.length} rooms</p></div>
        </div>
        <div className="choice-pair">
          <button disabled={types?.length === 0} aria-pressed={!exact} onClick={() => setExact(false)}><Icon name="design" /><span><strong>Explore Room Types</strong>Try a typical layout.</span></button>
          <button aria-pressed={exact} onClick={() => setExact(true)}><Icon name="search" /><span><strong>Find My Room</strong>Choose by floor and number.</span></button>
        </div>
        {exact ? <div className="choice-pair">
          <SearchMenu label="Floor" value={selected.floor} options={floors} select={floor => setRoomId(onFloor(floor)[0].id)} />
          <SearchMenu label="Room Number" value={selected.number} options={rooms.map(item => item.number)} select={number => setRoomId(rooms.find(item => item.number === number)!.id)} />
        </div> : <section>
          <h2>Choose a room type</h2>
          <p>Representative plans save separately from numbered rooms.</p>
          <div className="choice-pair room-types">
            {types?.map(type => <button key={type.id} aria-pressed={type.id === sample?.id} onClick={() => setExampleId(type.id)}><RoomType room={type} /></button>)}
          </div>
        </section>}
        {preview && <Furnishings room={preview} />}
        {preview && <Link className="home-start" href={planner}>Start Planning <span aria-hidden="true">→</span></Link>}
      </section>
      <div className="selection-preview">
        <RoomPreview room={preview ?? actual} label={exact ? `${hall.name} · Room ${selected.number}` : `${hall.name} · Representative layout`} />
        {info && <div className="room-stats" aria-live="polite">
          <strong>{exact ? `Room ${selected.number}` : info.title}</strong>
          <span>≈ {info.area} sq ft<small>≈ {info.dimensions}</small></span>
          <span>{info.occupancy} {info.occupancy === 1 ? "occupant" : "occupants"}{!preview?.intendedOccupancy && <small>Estimated</small>}</span>
        </div>}
      </div>
    </div>
  </main>;
}
