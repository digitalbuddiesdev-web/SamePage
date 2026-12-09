import { ThreadScreen } from "@/components/thread-screen";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ThreadScreen id={id} />;
}
