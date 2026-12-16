import { isAdminUser } from "@/lib/admin/auth";
import { YOUTUBE_STATE_COOKIE, youtubeRedirectUri } from "@/lib/youtube-playlist";
import { auth } from "@clerk/nextjs/server";
import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Envoie l'admin sur l'écran de connexion Google pour autoriser la gestion de la playlist. */
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!(await isAdminUser(userId, "users"))) return NextResponse.json(null, { status: 403 });

  const clientId = process.env.YOUTUBE_CLIENT_ID;
  if (!clientId) return new NextResponse("YOUTUBE_CLIENT_ID manquant dans les variables Vercel.", { status: 500 });

  const state = randomBytes(16).toString("hex");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: youtubeRedirectUri(req.nextUrl.origin),
    response_type: "code",
    scope: "https://www.googleapis.com/auth/youtube",
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString();

  const res = NextResponse.redirect(url);
  res.cookies.set(YOUTUBE_STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/api/admin/youtube",
    maxAge: 600,
  });
  return res;
}
