import { notFound } from "next/navigation";
import { residenceHalls } from "@/data/rooms";
import { RoomSelection } from "./RoomSelection";

export default async function HallPage({ params, searchParams }: {
  params: Promise<{ hall: string }>;
  searchParams: Promise<{ room?: string; example?: string }>;
}) {
  const { hall } = await params;
  if (!residenceHalls.some(item => item.id === hall)) notFound();
  const { room, example } = await searchParams;
  return <RoomSelection key={hall} hallId={hall} room={room} example={example} />;
}
