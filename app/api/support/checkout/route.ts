import { getStripe } from "@/lib/stripe";
import { parseSupportAmount, SUPPORT_PRODUCT_NAME } from "@/lib/support";
import { NextResponse } from "next/server";

// Dons : crée une session Stripe Checkout (page de paiement hébergée par Stripe)
// pour le montant choisi sur /soutenir, puis redirige le visiteur vers Stripe.
// Le formulaire est un simple POST HTML : ça marche aussi sans JavaScript.

export async function POST(req: Request) {
  const origin = new URL(req.url).origin;
  const back = (error: string) =>
    NextResponse.redirect(`${origin}/soutenir?erreur=${error}`, 303);

  const form = await req.formData().catch(() => null);
  const amount = parseSupportAmount(form?.get("amount"));
  if (!amount) return back("montant");

  try {
    const session = await getStripe().checkout.sessions.create({
      // Paramètres réglés dans Checkout Studio (tableau de bord Stripe).
      ui_mode: "hosted_page",
      billing_address_collection: "auto",
      phone_number_collection: { enabled: false },
      automatic_tax: { enabled: false },
      allow_promotion_codes: false,
      submit_type: "auto",
      integration_identifier: "hosted_web_0001",
      origin_context: "web",
      // Don ponctuel au montant libre : pas de Price ID, le prix est créé à la volée.
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: amount,
            product_data: { name: SUPPORT_PRODUCT_NAME },
          },
        },
      ],
      success_url: `${origin}/soutenir/merci?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/soutenir`,
    });
    if (!session.url) return back("stripe");
    return NextResponse.redirect(session.url, 303);
  } catch (err) {
    console.error("Stripe Checkout :", err);
    return back("stripe");
  }
}
