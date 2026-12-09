import { profilePseudoOf } from "@/lib/display-name";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/** Pseudo du profil wiki du compte connecté (léger, pour le menu du header). */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ pseudo: null }, { status: 401 });
  return NextResponse.json({ pseudo: await profilePseudoOf(userId) });
}
