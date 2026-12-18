import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const requestSchema = z.object({
  room: z.string().min(2).max(140).regex(/^sp-instant-[a-zA-Z0-9-]+$/),
  identity: z.string().min(8).max(80).regex(/^[a-zA-Z0-9-]+$/),
  name: z.string().min(1).max(60).optional(),
});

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
    // shortcut: instant rooms are capability-based (two random guest ids in the name),
    // so bind the identity to that name. Add DB membership checks if private rooms ever use LiveKit.
    if (!room.includes(identity)) return NextResponse.json({ error: "Room access denied." }, { status: 403 });

    const token = new AccessToken(apiKey, apiSecret, { identity, name: name || "Stranger", ttl: "1h" });
    token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true });
    return NextResponse.json({ token: await token.toJwt(), url: livekitUrl });
  } catch {
    return NextResponse.json({ error: "Unable to create video token." }, { status: 400 });
  }
}
