import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/safety";
import { getPartnerById, partner } from "@/lib/sample";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({
  partnerId: z.string().min(1).optional().default(partner.id),
  message: z.string().min(1).max(500),
  repliesSent: z.number().int().min(0).default(0),
  mode: z.enum(["room", "thread", "reflection"]).default("room"),
  roomId: z.string().uuid().optional(),
  matchId: z.string().uuid().optional(),
});

function pickReflectionReply(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("chai") || lower.includes("coffee") || lower.includes("tea") || lower.includes("walk")) {
    return "Small everyday rituals like that tell someone far more about your pace than a polished bio ever could.";
  }
  if (lower.includes("music") || lower.includes("song") || lower.includes("book") || lower.includes("film")) {
    return "That's a great conversational anchor—people who notice art and atmosphere usually connect on the same details.";
  }
  if (lower.includes("friend") || lower.includes("family") || lower.includes("call") || lower.includes("laugh")) {
    return "Warmth around the people you care about is one of the strongest signals in a seven-minute room.";
  }
  return "Specific, grounded moments like that make it easy for someone on your wavelength to jump right in at 9:00 PM.";
}

function pickContextualReply(partnerId: string, message: string, repliesSent: number, mode: "room" | "thread" | "reflection"): string | null {
  if (mode === "reflection") {
    return pickReflectionReply(message);
  }
  const persona = getPartnerById(partnerId);
  const lower = message.toLowerCase();

  if (mode === "thread") {
    if (lower.includes("coffee") || lower.includes("chai") || lower.includes("meet")) {
      return `I'd love that. Somewhere quiet in ${persona.city} or a walk works best for me—what day feels easy for you?`;
    }
    if (lower.includes("song") || lower.includes("music") || lower.includes("playlist")) {
      return `Now I'm curious what you'd queue first. Send me one track you've been replaying this week.`;
    }
    if (lower.includes("?")) {
      return `Good question—honestly, ${persona.dailyAnswer.charAt(0).toLowerCase()}${persona.dailyAnswer.slice(1)}`;
    }
    const threadFollowups = [
      `It's nice talking without the 7-minute clock ticking over us now.`,
      `I'm glad we both said yes. How's the rest of your week looking?`,
      `That sounds very you—especially after how our room started.`,
    ];
    return threadFollowups[repliesSent % threadFollowups.length];
  }

  // Room mode: react to specific keywords or fall back to persona's scripted cadence
  if (lower.includes("music") || lower.includes("song") || lower.includes("film")) {
    return "Old film songs and late-night albums are half my personality. What are you listening to lately?";
  }
  if (lower.includes("walk") || lower.includes("city") || lower.includes("rain")) {
    return "Night walks after 9 PM hit completely differently when the streets finally quiet down.";
  }
  if (lower.includes("work") || lower.includes("long day") || lower.includes("tired")) {
    return "Long days make a seven-minute conversation feel like a breath of air. Glad you're here.";
  }

  return persona.replies[repliesSent] ?? null;
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = await checkRateLimit(`reply:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });
    }

    const supabase = await createClient();
    const { data: auth } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
    const user = auth.user;
    if (!supabase || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

    const json: unknown = await request.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    const { partnerId, message, repliesSent, mode, roomId, matchId } = parsed.data;

    // shortcut: replies are canned preview data; ownership is checked when an id is sent,
    // bot-preview calls omit it. Make ids mandatory if replies ever expose real user data.
    if (mode === "room" && roomId) {
      const { data: room } = await supabase.from("rooms").select("id").eq("id", roomId).or(`user_a.eq.${user.id},user_b.eq.${user.id}`).maybeSingle();
      if (!room) return NextResponse.json({ error: "Room access denied." }, { status: 403 });
    } else if (mode === "thread" && matchId) {
      const { data: match } = await supabase.from("matches").select("id").eq("id", matchId).or(`user_a.eq.${user.id},user_b.eq.${user.id}`).maybeSingle();
      if (!match) return NextResponse.json({ error: "Match access denied." }, { status: 403 });
    }

    const cleanMessage = sanitizePlainText(message, 600);
    const reply = pickContextualReply(partnerId, cleanMessage, repliesSent, mode);
    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ error: "Unable to process reply" }, { status: 400 });
  }
}
