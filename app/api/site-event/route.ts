import { getActiveSiteEvent } from "@/lib/site-events";
import { NextResponse } from "next/server";

// Événement en cours (décoration et bandeau du site), lu par SeasonalDecor.
export async function GET() {
  const event = await getActiveSiteEvent();
  return NextResponse.json(
    { event },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
