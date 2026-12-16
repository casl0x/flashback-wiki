// Connexion unique du compte YouTube qui possède la playlist des musiques.
//
// 1. Google Cloud Console : activer « YouTube Data API v3 », créer un client OAuth
//    de type « Application de bureau », et passer l'écran de consentement en « Production »
//    (en mode « Test », la connexion expire au bout de 7 jours).
// 2. YOUTUBE_CLIENT_ID=... YOUTUBE_CLIENT_SECRET=... node scripts/youtube-auth.mjs
// 3. Ouvrir le lien affiché, se connecter avec le compte de la playlist, accepter.
// 4. Copier le YOUTUBE_REFRESH_TOKEN affiché dans les variables d'environnement Vercel.
import { createServer } from "node:http";

const clientId = process.env.YOUTUBE_CLIENT_ID;
const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Définis YOUTUBE_CLIENT_ID et YOUTUBE_CLIENT_SECRET avant de lancer le script.");
  process.exit(1);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", redirectUri);
  if (url.pathname !== "/") return res.writeHead(404).end();
  const code = url.searchParams.get("code");
  if (!code) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }).end(`Refusé : ${url.searchParams.get("error")}`);
    console.error("Connexion refusée :", url.searchParams.get("error"));
    return server.close();
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const json = await tokenRes.json();
  if (!json.refresh_token) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end("Échec, voir le terminal.");
    console.error("Pas de refresh token reçu :", json);
  } else {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end("C'est bon, tu peux fermer cet onglet.");
    console.log("\nYOUTUBE_REFRESH_TOKEN=" + json.refresh_token + "\n");
  }
  server.close();
});

let redirectUri = "";
server.listen(0, "127.0.0.1", () => {
  redirectUri = `http://127.0.0.1:${server.address().port}`;
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/youtube",
    access_type: "offline",
    prompt: "consent",
  }).toString();
  console.log("Ouvre ce lien et connecte-toi avec le compte YouTube de la playlist :\n\n" + auth + "\n");
});
