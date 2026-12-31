// Creates a Stripe Checkout Session for the store cart.
//
// The browser only says what it wants (id, size, quantity). Every price and the
// postage come from the files in data/, which are edited at /admin and bundled
// into this function on each deploy.
//
// Needs the Netlify environment variable STRIPE_SECRET_KEY.

import catalogue from "../../data/products.json" with { type: "json" };
import settings from "../../data/settings.json" with { type: "json" };

const SITE = "https://solonyx.com.au";
const MAX_LINES = 50;

const reply = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const cents = (dollars) =>
  typeof dollars === "number" && Number.isFinite(dollars) && dollars >= 0
    ? Math.round(dollars * 100)
    : null;

export default async (req) => {
  if (req.method !== "POST") return reply(405, { error: "Use POST." });

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    return reply(500, { error: "Checkout is not configured: the STRIPE_SECRET_KEY environment variable is missing." });
  }

  let lines;
  try {
    lines = await req.json();
  } catch (err) {
    return reply(400, { error: "The request was not valid JSON." });
  }
  if (!Array.isArray(lines) || !lines.length || lines.length > MAX_LINES) {
    return reply(400, { error: "The cart is empty or not a list." });
  }

  const form = new URLSearchParams();
  const summary = [];
  let count = 0;

  for (const [i, line] of lines.entries()) {
    const product = catalogue.products.find((p) => p.id === line?.id);
    if (!product) return reply(400, { error: "Unknown product." });
    if (product.soldOut) return reply(400, { error: product.name + " is sold out." });
    if (!(product.sizes || []).includes(line.size)) {
      return reply(400, { error: product.name + " does not come in that size." });
    }
    const quantity = line.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return reply(400, { error: "Quantity must be a whole number from 1 to 20." });
    }
    const unit = cents(product.price);
    if (!unit) return reply(500, { error: product.name + " does not have a valid price." });

    const item = `line_items[${i}]`;
    form.set(`${item}[quantity]`, quantity);
    form.set(`${item}[price_data][currency]`, "aud");
    form.set(`${item}[price_data][unit_amount]`, unit);
    form.set(`${item}[price_data][product_data][name]`, `${product.name} - Size ${line.size}`);
    summary.push(`${quantity} x ${product.name} (${line.size})`);
    count += quantity;
  }

  const rates = settings.postage || {};
  const postage = cents(count === 1 ? rates.single : count <= 3 ? rates.upToThree : rates.fourOrMore);
  if (postage === null) return reply(500, { error: "Postage is not set up correctly." });

  form.set("mode", "payment");
  form.set("shipping_options[0][shipping_rate_data][type]", "fixed_amount");
  form.set("shipping_options[0][shipping_rate_data][display_name]", "Postage");
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][amount]", postage);
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][currency]", "aud");
  form.set("shipping_address_collection[allowed_countries][0]", "AU");

  // Stripe limits each metadata value to 500 characters, so long orders are split.
  // Copied to the payment too, where orders are usually looked up.
  const chunks = summary.join("; ").match(/.{1,500}/g);
  chunks.forEach((text, i) => {
    const name = i ? `items_${i + 1}` : "items";
    form.set(`metadata[${name}]`, text);
    form.set(`payment_intent_data[metadata][${name}]`, text);
  });

  form.set("success_url", SITE + "/success.html?session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", SITE + "/store.html");

  try {
    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        authorization: "Bearer " + key,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    const session = await res.json();
    if (!res.ok || !session.url) {
      console.error("Stripe error", res.status, session.error?.message);
      return reply(502, { error: "Stripe could not start the checkout." });
    }
    return reply(200, { url: session.url });
  } catch (err) {
    console.error("Stripe request failed", err.message);
    return reply(502, { error: "Could not reach Stripe." });
  }
};

export const config = { path: "/api/checkout" };
