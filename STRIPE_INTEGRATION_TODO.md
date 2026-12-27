# Dons Stripe : étapes restantes

Ce fichier liste ce qu'il reste à faire pour que les dons fonctionnent.

## Valeurs à remplacer

Aucune valeur d'exemple à remplacer : les paramètres `sample_only` ont reçu leurs vraies valeurs.

**Fichier concerné :**
- [app/api/support/checkout/route.ts](app/api/support/checkout/route.ts)

| Champ | Valeur actuelle | Remarque |
|-------|-----------------|----------|
| mode | `payment` | Don ponctuel. Passer à `subscription` seulement pour des dons mensuels (il faudra alors un Price récurrent et `payment_method_collection: "always"`). |
| success_url | `<origine>/soutenir/merci?session_id={CHECKOUT_SESSION_ID}` | Page de remerciement du wiki. L'origine est celle de la requête, donc ça marche aussi sur les previews Vercel. |
| cancel_url | `<origine>/soutenir` | Retour à la page de dons. |
| line_items | `price_data` en EUR, montant choisi par le donateur | Pas de Price ID : le montant est libre (1 à 500 €, réglable dans [lib/support.ts](lib/support.ts)). |

## Paramètres configurés

Réglés dans Checkout Studio et repris tels quels.

**Fichier concerné :**
- [app/api/support/checkout/route.ts](app/api/support/checkout/route.ts)

| Paramètre | Valeur |
|-----------|--------|
| ui_mode | `hosted_page` (SDK `stripe` 23.4.0, donc ≥ 21.0.0) |
| billing_address_collection | `auto` |
| phone_number_collection | `{ enabled: false }` |
| automatic_tax | `{ enabled: false }` |
| allow_promotion_codes | `false` |
| submit_type | `auto` |
| integration_identifier | `hosted_web_0001` |
| origin_context | `web` |

`payment_method_collection` n'est pas envoyé, car il ne s'applique qu'au mode `subscription`.

## Mise en place

1. **Clé secrète** : dans Vercel, *Settings → Environment Variables*, ajouter `STRIPE_SECRET_KEY`.
   - Preview et Development : la clé de test `sk_test_…` ([clés de test](https://dashboard.stripe.com/test/apikeys)).
   - Production : la clé live `sk_live_…`, une fois le compte Stripe activé.
   - Ne jamais la committer. En local, la mettre dans `.env.local` (ignoré par git).
2. Aucune clé publique (`pk_…`) ni secret de webhook n'est nécessaire : la page de paiement est hébergée par Stripe et le site ne traite pas d'événements après paiement.
3. Redéployer après avoir ajouté la variable.
4. Dans Stripe, *Paramètres → E-mails clients*, activer les reçus pour les paiements réussis si tu veux que les donateurs reçoivent un reçu.
5. Dans Stripe, *Paramètres → Moyens de paiement*, vérifier que Bancontact est activé (très utilisé en Belgique).

## Fichiers ajoutés

- `app/api/support/checkout/route.ts` : crée la session Checkout et redirige vers Stripe.
- `app/(wiki)/soutenir/page.tsx` : page de dons (explications et formulaire).
- `app/(wiki)/soutenir/merci/page.tsx` : page de remerciement.
- `app/_composents/support/SupportForm.tsx` : choix du montant.
- `lib/stripe.ts` : client Stripe côté serveur.
- `lib/support.ts` : montants proposés, bornes et validation.

Modifiés : pied de page (lien « Soutenir le wiki »), mentions légales, politique de confidentialité (Stripe ajouté aux prestataires), sitemap.

## Fonctionnement

1. Le visiteur choisit un montant sur `/soutenir`.
2. Le formulaire fait un POST vers `/api/support/checkout`, qui valide le montant et crée une session Stripe Checkout.
3. Le visiteur est redirigé (303) vers la page de paiement Stripe.
4. Après paiement, Stripe le renvoie vers `/soutenir/merci`. S'il annule, il revient sur `/soutenir`.
5. Les dons se suivent dans le tableau de bord Stripe (*Paiements*).

## Tester

Avec la clé `sk_test_…`, utiliser les [cartes de test](https://docs.stripe.com/testing) :

- `4242 4242 4242 4242`, date future, CVC quelconque : paiement réussi.
- `4000 0000 0000 9995` : paiement refusé (fonds insuffisants).
- `4000 0025 0000 3155` : demande d'authentification 3D Secure.

## Pour la suite

- Dons mensuels : passer `mode` à `subscription` avec des Prices récurrents.
- Afficher un compteur ou un objectif de dons : il faudra un webhook `checkout.session.completed` (et `STRIPE_WEBHOOK_SECRET`).
- `submit_type: "donate"` afficherait « Faire un don » sur le bouton Stripe au lieu de « Payer ». Le changer aussi dans Checkout Studio pour rester cohérent.

## Ressources

- https://support.stripe.com
- https://docs.stripe.com/mcp
