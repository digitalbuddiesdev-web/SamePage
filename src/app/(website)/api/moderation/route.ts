import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/safety";
import { reportReasons } from "@/lib/sample";
import { createClient } from "@/lib/supabase/server";

const reportSchema = z.object({
  reason: z.enum(reportReasons),
  note: z.string().max(1000).optional().default(""),
  phase: z.string().optional().default("room"),
  roomId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = await checkRateLimit(`mod:${ip}`, 12, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const json: unknown = await request.json();
    const parsed = reportSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid report payload" }, { status: 400 });
    }
    const cleanNote = sanitizePlainText(parsed.data.note, 1000);

    let persisted = false;
    const supabase = await createClient();
    if (supabase && parsed.data.roomId) {
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user) {
        const { error } = await supabase.rpc("report_room", {
          p_room: parsed.data.roomId,
          p_reason: parsed.data.reason,
          p_note: cleanNote,
          p_phase: parsed.data.phase,
        });
        persisted = !error;
      }
    }

    const accepted = parsed.data.roomId ? persisted : true;
    return NextResponse.json({
      accepted,
      persisted,
      reportId: `rep-${Date.now()}`,
      receivedAt: new Date().toISOString(),
      reason: parsed.data.reason,
    });
  } catch {
    return NextResponse.json({ error: "Unable to record report" }, { status: 400 });
  }
}
