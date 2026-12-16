import { isAdminUser } from "@/lib/admin/auth";
import { YOUTUBE_STATE_COOKIE, youtubeRedirectUri } from "@/lib/youtube-playlist";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title></head>
<body style="font-family:system-ui,sans-serif;background:#0E0F12;color:#ECECEE;max-width:640px;margin:40px auto;padding:0 20px;line-height:1.5">
<h1 style="font-size:22px">${esc(title)}</h1>${body}
<p><a href="/admin" style="color:#8AB4FF">Retour à l'admin</a></p></body></html>`;
  return new NextResponse(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * Retour de Google après « Connecter YouTube » : échange le code contre un refresh token
 * et l'affiche une seule fois, à copier dans la variable Vercel YOUTUBE_REFRESH_TOKEN.
 */
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!(await isAdminUser(userId, "users"))) return NextResponse.json(null, { status: 403 });

  const sp = req.nextUrl.searchParams;
  const state = req.cookies.get(YOUTUBE_STATE_COOKIE)?.value;
  if (sp.get("error")) return page("Connexion annulée", `<p>Google a répondu : ${esc(sp.get("error")!)}</p>`, 400);
  const code = sp.get("code");
  if (!code || !state || sp.get("state") !== state) {
    return page("Lien expiré", "<p>Relance la connexion depuis le tableau de bord admin.</p>", 400);
  }

  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return page("Configuration incomplète", "<p>YOUTUBE_CLIENT_ID ou YOUTUBE_CLIENT_SECRET manquant.</p>", 500);
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: youtubeRedirectUri(req.nextUrl.origin),
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => ({}))) as { refresh_token?: string; error?: string };

  let out: NextResponse;
  if (!json.refresh_token) {
    out = page("Échec de la connexion", `<p>Google n'a pas renvoyé de jeton (${esc(json.error ?? String(res.status))}).</p>`, 500);
  } else {
    out = page(
      "YouTube connecté",
      `<p>Copie ce jeton dans la variable d'environnement Vercel <code>YOUTUBE_REFRESH_TOKEN</code>
(Production), puis redéploie. Il n'est affiché qu'une fois et donne accès à ta chaîne : ne le partage pas.</p>
<textarea readonly rows="4" style="width:100%;font:14px monospace;background:#15171B;color:#ECECEE;border:1px solid #3A3E47;border-radius:8px;padding:10px" onclick="this.select()">${esc(json.refresh_token)}</textarea>`,
    );
  }
  out.cookies.delete({ name: YOUTUBE_STATE_COOKIE, path: "/api/admin/youtube" });
  return out;
}
