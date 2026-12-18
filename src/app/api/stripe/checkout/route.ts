import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { PRICING_PLANS } from "@/lib/stripe/plans";
import { getSessionFromRequest } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        {
          error: "Please sign in or create an account before purchasing a plan.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 }
      );
    }

    const { planId, billingCycle = "monthly" } = await req.json();

    const selectedPlan =
      PRICING_PLANS.find((p) => p.id === planId) || PRICING_PLANS[1];

    const priceId =
      billingCycle === "annual"
        ? selectedPlan.annualPriceId
        : selectedPlan.monthlyPriceId;

    const directPaymentLink =
      billingCycle === "annual"
        ? selectedPlan.annualPaymentLink
        : selectedPlan.monthlyPaymentLink;

    const stripeSecret = process.env.STRIPE_SECRET_KEY;
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      req.headers.get("origin") ||
      "https://seospace.pro";

    if (stripeSecret && stripeSecret.startsWith("sk_") && priceId) {
      const stripe = new Stripe(stripeSecret);
      const checkoutSession = await stripe.checkout.sessions.create({
        mode: "subscription",
        payment_method_types: ["card"],
        customer_email: session.email,
        client_reference_id: session.sub,
        metadata: {
          userId: session.sub,
          email: session.email,
          planId: selectedPlan.id,
        },
        line_items: [{ price: priceId, quantity: 1 }],
        allow_promotion_codes: true,
        success_url: `${appUrl}/dashboard?upgraded=${selectedPlan.id}`,
        cancel_url: `${appUrl}/dashboard?tab=billing`,
      });

      if (checkoutSession.url) {
        return NextResponse.json({
          url: checkoutSession.url,
          mode: "stripe-session",
        });
      }
    }

    // Fallback to Hosted Stripe Payment Link with prefilled email + client_reference_id
    const url = new URL(directPaymentLink);
    url.searchParams.set("prefilled_email", session.email);
    url.searchParams.set("client_reference_id", session.sub);

    return NextResponse.json({
      url: url.toString(),
      mode: "stripe-payment-link",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to initialize checkout";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
