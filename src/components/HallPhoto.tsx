import Image from "next/image";

const photos: Record<string, { file: string; position?: string }> = {
  "pyon-chen": { file: "pyon-chen.png" },
  "johnson-whittle": { file: "johnson-whittle.jpg" },
  cumberland: { file: "cumberland.webp", position: "50% 8%" },
  easton: { file: "easton.webp", position: "50% 65%" },
  centreville: { file: "centreville.webp", position: "50% 40%" },
  hagerstown: { file: "hagerstown.webp", position: "50% 75%" },
  "prince-frederick": { file: "prince-frederick.webp", position: "50% 80%" },
  oakland: { file: "oakland.webp", position: "50% 38%" },
};

export function HallPhoto({ hall, decorative }: { hall: { id: string; name: string }; decorative?: boolean }) {
  const photo = photos[hall.id];
  if (!photo) return null;

  return <span className="hall-photo">
    <Image
      src={`/hall-photos/${photo.file}`}
      alt={decorative ? "" : `Exterior of ${hall.name}`}
      style={{ objectPosition: photo.position }}
      fill
      unoptimized
    />
  </span>;
}
