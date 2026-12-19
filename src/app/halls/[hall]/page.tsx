import { notFound } from "next/navigation";
import { residenceHalls } from "@/data/rooms";
import { RoomSelection } from "./RoomSelection";

export async function generateMetadata({ params }: { params: Promise<{ hall: string }> }) {
  const { hall } = await params;
  return { title: residenceHalls.find(item => item.id === hall)?.name };
}

export default async function HallPage({ params, searchParams }: {
  params: Promise<{ hall: string }>;
  searchParams: Promise<{ room?: string; example?: string }>;
}) {
  const { hall } = await params;
  if (!residenceHalls.some(item => item.id === hall)) notFound();
  const { room, example } = await searchParams;
  return <RoomSelection key={hall} hallId={hall} room={room} example={example} />;
}
