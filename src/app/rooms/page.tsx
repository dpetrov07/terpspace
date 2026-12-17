import { RoomEditor } from "@/components/editor/RoomEditor";
import { roomIndex } from "@/data/rooms";

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ room?: string; example?: string }> }) {
  const { room, example } = await searchParams;
  const id = roomIndex.find(item => item.id === (room ?? example))?.id ?? roomIndex[0].id;
  return <RoomEditor key={`${id}-${example === id}`} roomId={id} example={example === id} />;
}
