import { NextResponse } from "next/server";
import { themedNights } from "@/lib/sample";
import { doorAt } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  const now = new Date();
  const door = doorAt(now);
  return NextResponse.json({
    source: "server" as const,
    serverNow: now.toISOString(),
    ...door,
    tonightTheme: themedNights[0],
  });
}
