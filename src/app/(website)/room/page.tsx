import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RoomScreen } from "@/website/components/room-screen";

export default async function Page() {
  const supabase = await createClient();
  if (supabase) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: room } = await supabase
        .from("rooms")
        .select("status")
        .in("status", ["active", "reveal", "closed"])
        .or(`user_a.eq.${user.id},user_b.eq.${user.id}`)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      // The room UI only exists while the server says the room is live.
      if (!room) redirect("/waiting");
      if (room.status === "reveal") redirect("/reveal");
      if (room.status !== "active") redirect("/waiting");
    }
  }
  return <RoomScreen />;
}
