import Image from "next/image";

const photos: Record<string, { file: string; position?: string }> = {
  "johnson-whittle": { file: "johnson-whittle.jpg" },
};

export function HallPhoto({ hall, decorative }: { hall: { id: string; name: string }; decorative?: boolean }) {
  const photo = photos[hall.id];
  if (!photo) return <span className="hall-photo" aria-hidden="true" />;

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
