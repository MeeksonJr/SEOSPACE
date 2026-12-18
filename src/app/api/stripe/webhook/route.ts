import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import {
  emptyMonthlyUsage,
  getUserByEmail,
  PlanTier,
  syncUserMetadataToSupabase,
  upsertUserRecord,
} from "@/lib/auth/session";
import { getServerSupabaseAdmin } from "@/lib/supabase/client";

function inferPlanFromAmount(amountCents: number | null | undefined): PlanTier {
  if (!amountCents) return "pro";
  // Agency monthly $49 (4900) or annual $468 (46800)
  if (amountCents >= 3900 && amountCents <= 5900) return "agency";
  if (amountCents >= 35000) return "agency";
  return "pro";
}

export async function POST(req: NextRequest) {
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeSecret || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook secrets are not configured." },
      { status: 500 }
    );
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const stripe = new Stripe(stripeSecret);
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Invalid webhook signature";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const email = (
        session.customer_details?.email ||
        session.customer_email ||
        session.metadata?.email ||
        ""
      )
        .trim()
        .toLowerCase();

      if (email) {
        const metaPlan = session.metadata?.planId;
        const plan: PlanTier =
          metaPlan === "agency" || metaPlan === "pro"
            ? metaPlan
            : inferPlanFromAmount(session.amount_total);

        const existing = getUserByEmail(email);
        const updated = upsertUserRecord({
          id: existing?.id || session.client_reference_id || session.id,
          email,
          name: existing?.name || session.customer_details?.name || email.split("@")[0],
          passwordHash: existing?.passwordHash || "",
          role: existing?.role || "user",
          plan,
          emailVerified: true,
          onboardingComplete: existing?.onboardingComplete ?? true,
          heardFrom: existing?.heardFrom,
          primaryDomain: existing?.primaryDomain,
          companyName: existing?.companyName,
          trialCode: null,
          trialSource: null,
          trialEndsAt: null,
          usage: existing?.usage || emptyMonthlyUsage(),
          createdAt: existing?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        await syncUserMetadataToSupabase(updated);
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = typeof sub.customer === "string" ? sub.customer : null;
      if (customerId) {
        const customer = await stripe.customers.retrieve(customerId);
        if (!("deleted" in customer) && customer.email) {
          const email = customer.email.trim().toLowerCase();
          const existing = getUserByEmail(email);
          if (existing) {
            const downgraded = upsertUserRecord({
              ...existing,
              plan: "starter",
              trialCode: null,
              trialSource: null,
              trialEndsAt: null,
            });
            await syncUserMetadataToSupabase(downgraded);
          } else {
            const supabase = getServerSupabaseAdmin();
            if (supabase) {
              await supabase
                .from("profiles")
                .update({
                  plan: "Starter Audit (Free)",
                  monthly_audit_quota: 3,
                  updated_at: new Date().toISOString(),
                })
                .eq("email", email);
            }
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Webhook processing error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
