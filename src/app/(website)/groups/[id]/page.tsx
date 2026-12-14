import { GroupRoomScreen } from "@/website/components/group-room-screen";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <GroupRoomScreen id={id} />; }
