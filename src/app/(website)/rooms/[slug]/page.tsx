import { notFound } from "next/navigation";
import { CURATED_ROOMS, getCuratedRoom } from "@/lib/rooms";
import { ThemedRoomView } from "@/website/components/themed-room-view";

export function generateStaticParams() {
  return CURATED_ROOMS.map((room) => ({ slug: room.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const room = getCuratedRoom(slug);
  if (!room) return { title: "Room not found · Same Page" };
  return {
    title: `${room.name} · Same Page`,
    description: room.tagline,
  };
}

export default async function ThemedRoomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const room = getCuratedRoom(slug);
  if (!room) notFound();
  return <ThemedRoomView room={room} />;
}
