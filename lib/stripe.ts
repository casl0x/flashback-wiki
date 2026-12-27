import "server-only";
import Stripe from "stripe";

let client: Stripe | null = null;

/** Client Stripe côté serveur. La clé secrète reste dans les variables d'environnement. */
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY manquante");
  // Pas de version d'API forcée : celle du SDK installé s'applique.
  client ??= new Stripe(key);
  return client;
}
