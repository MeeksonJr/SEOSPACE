import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { PRICING_PLANS } from "@/lib/stripe/plans";
import { getSessionFromRequest, getUserByEmail } from "@/lib/auth/session";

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

    const selectedPlan = PRICING_PLANS.find(
      (p) => p.id === planId && p.monthlyPrice > 0
    );
    if (!selectedPlan) {
      return NextResponse.json(
        { error: "Invalid subscription plan selected." },
        { status: 400 }
      );
    }

    // Prevent duplicate subscriptions for users already on this paid plan (allow trial users to convert)
    const userRecord = getUserByEmail(session.email);
    const hasActiveTrial = Boolean(
      userRecord?.trialCode &&
        userRecord?.trialEndsAt &&
        new Date(userRecord.trialEndsAt).getTime() > Date.now()
    );
    const activePlan = userRecord?.plan || session.plan;
    if (!hasActiveTrial && activePlan) {
      if (activePlan === selectedPlan.id) {
        return NextResponse.json(
          {
            error: `You are already subscribed to the ${selectedPlan.name} plan.`,
            code: "ALREADY_SUBSCRIBED",
          },
          { status: 409 }
        );
      }
      if (activePlan === "agency" && selectedPlan.id === "pro") {
        return NextResponse.json(
          {
            error:
              "You are already on the Agency White-Label plan, which includes all Professional features.",
            code: "HIGHER_PLAN_ACTIVE",
          },
          { status: 409 }
        );
      }
    }

    const isAnnual = billingCycle === "annual";
    const expectedUnitAmount =
      (isAnnual ? selectedPlan.annualTotal : selectedPlan.monthlyPrice) * 100;
    const expectedInterval: "year" | "month" = isAnnual ? "year" : "month";

    const stripeSecret = process.env.STRIPE_SECRET_KEY;
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      req.headers.get("origin") ||
      "https://seospace.pro";

    if (stripeSecret && (stripeSecret.startsWith("sk_") || stripeSecret.startsWith("rk_"))) {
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
          billingCycle: isAnnual ? "annual" : "monthly",
        },
        // Always charge the exact Seospace AI plan amount & product name
        // to avoid legacy price ID / old product-name mismatches.
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: expectedUnitAmount,
              recurring: { interval: expectedInterval },
              product_data: {
                name: `Seospace AI — ${selectedPlan.name}`,
                description: `${selectedPlan.auditsPerMonth}. ${selectedPlan.tagline}`,
              },
            },
          },
        ],
        allow_promotion_codes: true,
        success_url: `${appUrl}/dashboard?upgraded=${selectedPlan.id}`,
        cancel_url: `${appUrl}/dashboard?tab=billing`,
      });

      if (checkoutSession.url) {
        return NextResponse.json({
          url: checkoutSession.url,
          mode: "stripe-session",
          amountCents: expectedUnitAmount,
        });
      }
    }

    return NextResponse.json(
      {
        error:
          "Stripe Checkout is not configured on this server yet (missing STRIPE_SECRET_KEY). To prevent billing mismatches, direct payment links are disabled.",
        code: "STRIPE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to initialize checkout";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
