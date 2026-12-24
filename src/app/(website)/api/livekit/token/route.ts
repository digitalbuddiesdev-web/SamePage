import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  room: z.string().min(2).max(140).regex(/^sp-(instant|room)-[a-zA-Z0-9-]+$/),
  identity: z.string().min(8).max(80).regex(/^[a-zA-Z0-9-]+$/),
  name: z.string().min(1).max(60).optional(),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const livekitUrl = process.env.LIVEKIT_URL || process.env.NEXT_PUBLIC_LIVEKIT_URL;

  if (!apiKey || !apiSecret || !livekitUrl) {
    return NextResponse.json({ error: "LiveKit is not configured on the server." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`lk:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many video token requests. Please slow down." }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });
  }

  try {
    const json: unknown = await request.json();
    const parsed = requestSchema.safeParse(json);
    if (!parsed.success) return NextResponse.json({ error: "Invalid room request." }, { status: 400 });

    const { room, identity, name } = parsed.data;

    if (room.startsWith("sp-instant-")) {
      // Instant rooms are capability-based (two random guest IDs in the room name).
      if (!room.includes(identity)) return NextResponse.json({ error: "Room access denied." }, { status: 403 });
    } else if (room.startsWith("sp-room-")) {
      const roomId = room.slice("sp-room-".length);
      if (!UUID_RE.test(roomId)) {
        return NextResponse.json({ error: "Invalid room id." }, { status: 400 });
      }
      const supabase = await createClient();
      const { data: auth } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
      if (!supabase || !auth.user || auth.user.id !== identity) {
        return NextResponse.json({ error: "Sign in required for 9 PM room video." }, { status: 401 });
      }
      const { data: roomRow } = await supabase
        .from("rooms")
        .select("id, user_a, user_b")
        .eq("id", roomId)
        .maybeSingle();
      const isParticipant =
        roomRow && (roomRow.user_a === auth.user.id || roomRow.user_b === auth.user.id);
      if (!isParticipant) {
        return NextResponse.json({ error: "Room access denied." }, { status: 403 });
      }
    }

    const token = new AccessToken(apiKey, apiSecret, { identity, name: name || "Stranger", ttl: "1h" });
    token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true });
    return NextResponse.json({ token: await token.toJwt(), url: livekitUrl });
  } catch {
    return NextResponse.json({ error: "Unable to create video token." }, { status: 400 });
  }
}
