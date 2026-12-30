import { RoomEditor } from "@/components/editor/RoomEditor";
import { exactRooms, roomIndex } from "@/data/rooms";

export const metadata = {
  title: "3D room planner",
  description: "Arrange dorm furniture, customize your space and save your layout on this device.",
};

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ room?: string; example?: string }> }) {
  const { room, example } = await searchParams;
  const id = roomIndex.find(item => item.id === (exactRooms ? room ?? example : example))?.id ?? roomIndex[0].id;
  const sample = !exactRooms || example === id;
  return <RoomEditor key={`${id}-${sample}`} roomId={id} example={sample} />;
}
