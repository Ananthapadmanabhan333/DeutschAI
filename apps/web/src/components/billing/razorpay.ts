"use client";

import { toast } from "sonner";

import { browserApi, unwrap } from "@/lib/api/client";
import type { Checkout } from "@/lib/api/billing";

/** Razorpay Checkout (docs/BILLING.md). Not exercised yet: it needs a Razorpay test account. */

interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.onload = () => resolve();
    tag.onerror = () => reject(new Error("Razorpay didn't load. Check your connection."));
    document.body.appendChild(tag);
  });
}

export function openRazorpay(
  checkout: Checkout,
  client: Record<string, unknown>,
  router: { push: (href: string) => void },
) {
  loadScript()
    .then(() => {
      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error("Razorpay didn't load.");
      new Razorpay({
        ...client,
        theme: { color: "#0f5f6b" },
        handler: async (result: RazorpaySuccess) => {
          try {
            await unwrap(
              browserApi().POST("/v1/billing/checkouts/{checkout_id}/razorpay-confirm", {
                params: { path: { checkout_id: checkout.id } },
                body: {
                  payment_id: result.razorpay_payment_id,
                  signature: result.razorpay_signature,
                },
              }),
            );
            router.push("/account/billing?bought=1");
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : "The payment couldn't be confirmed.",
            );
          }
        },
      }).open();
    })
    .catch((error: Error) => toast.error(error.message));
}
