import Image from "next/image";

const photos: Record<string, string> = {
  "pyon-chen": "/hall-photos/pyon-chen.png",
  "johnson-whittle": "/hall-photos/johnson-whittle.jpg",
};

export function HallPhoto({ hall, decorative }: { hall: { id: string; name: string }; decorative?: boolean }) {
  const photo = photos[hall.id];
  if (!photo) return null;

  return <span className="hall-photo">
    <Image src={photo} alt={decorative ? "" : `Exterior of ${hall.name}`} fill unoptimized />
  </span>;
}
