import halls from "@/data/public-halls.json";

export const dynamic = "force-static";

export function generateStaticParams() {
  return halls.map(({ id }) => ({ hall: id }));
}

export async function GET(_: Request, { params }: { params: Promise<{ hall: string }> }) {
  const { hall } = await params;
  const data = halls.find(item => item.id === hall);
  return data ? Response.json(data) : new Response(null, { status: 404 });
}
