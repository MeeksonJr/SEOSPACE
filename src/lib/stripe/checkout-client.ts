"use client";

export async function startStripeCheckout(
  planId: "pro" | "agency",
  billingCycle: "monthly" | "annual" = "monthly"
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/stripe/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId, billingCycle }),
    });

    if (res.status === 401) {
      const next = encodeURIComponent("/dashboard?tab=billing");
      window.location.href = `/login?next=${next}`;
      return { ok: false, error: "Please sign in before upgrading." };
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.url) {
      return {
        ok: false,
        error:
          data?.error ||
          "Stripe checkout is temporarily unavailable. Please try again in a moment.",
      };
    }

    window.location.href = data.url;
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Network error while starting Stripe checkout.",
    };
  }
}
