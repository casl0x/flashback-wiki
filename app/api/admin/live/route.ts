import { getAdminLevel } from "@/lib/admin/auth";
import { adminLiveStamp } from "@/lib/admin/live";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Empreinte de l'état de la base, interrogée en boucle par l'admin pour se rafraîchir toute seule. */
export async function GET() {
  const { userId } = await auth();
  if (!(await getAdminLevel(userId))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ stamp: await adminLiveStamp() }, { headers: { "Cache-Control": "no-store" } });
}
