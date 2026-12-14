import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const requestSchema = z.object({
  room: z.string().min(2).max(100).regex(/^[a-zA-Z0-9._:-]+$/),
  identity: z.string().min(2).max(80).regex(/^[a-zA-Z0-9._:-]+$/),
  name: z.string().min(1).max(60).optional(),
});

export async function POST(request: Request) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const livekitUrl = process.env.LIVEKIT_URL || process.env.NEXT_PUBLIC_LIVEKIT_URL;

  if (!apiKey || !apiSecret || !livekitUrl) {
    return NextResponse.json(
      { error: "LiveKit is not configured on the server." },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`lk:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many video token requests. Please slow down." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const json: unknown = await request.json();
    const parsed = requestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid room or identity." }, { status: 400 });
    }

    const { room, identity, name } = parsed.data;
    const token = new AccessToken(apiKey, apiSecret, {
      identity,
      name: name || "Stranger",
      ttl: "1h",
    });

    token.addGrant({
      roomJoin: true,
      room,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const jwt = await token.toJwt();
    return NextResponse.json({ token: jwt, url: livekitUrl });
  } catch {
    return NextResponse.json({ error: "Unable to create video token." }, { status: 400 });
  }
}
