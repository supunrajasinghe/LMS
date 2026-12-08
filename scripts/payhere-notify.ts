/**
 * Local stand-in for PayHere's notify (PayHere cannot reach localhost).
 * Signs a notify with the merchant secret from the environment and posts it
 * to the local app. Refuses PAYHERE_MODE=live and non-local URLs.
 *
 *   npm run payhere:notify -- --order=LMS-XXXX            # status 2 (paid)
 *   npm run payhere:notify -- --order=LMS-XXXX --status=-2 # failed
 *   npm run payhere:notify -- --order=latest              # newest PayHere order
 *   options: --amount=1500.00 (default: the order's amount) --url=http://localhost:4500 --badsig
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { MongoClient } from "mongodb";
import { formatAmount, notifySignature } from "../src/lib/payhere/hash";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.join("=") || "true"];
  }),
);

async function main() {
  const merchantId = process.env.PAYHERE_MERCHANT_ID;
  const secret = process.env.PAYHERE_MERCHANT_SECRET;
  if (!merchantId || !secret) throw new Error("Set PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET (same values the dev server uses).");
  if (process.env.PAYHERE_MODE === "live") throw new Error("Refusing to fake notifies with PAYHERE_MODE=live.");
  const url = new URL("/api/webhooks/payhere", args.url ?? "http://localhost:4500");
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("Only local URLs.");

  const client = await new MongoClient(process.env.MONGODB_URI!).connect();
  try {
    const payments = client.db().collection("payments");
    const order =
      args.order === "latest" || !args.order
        ? await payments.findOne({ method: "PAYHERE", payhereOrderId: { $type: "string" } }, { sort: { createdAt: -1 } })
        : await payments.findOne({ payhereOrderId: args.order });
    if (!order) throw new Error("No such PayHere order.");
    // A multi-month order (D-29) is paid as one: the amount is the whole group's.
    const group = order.groupId ? await payments.find({ groupId: order.groupId, method: "PAYHERE" }).toArray() : [order];
    const total = group.reduce((n, p) => n + (p.amount as number), 0);
    const fields = {
      merchant_id: merchantId,
      order_id: String(order.payhereOrderId),
      payhere_amount: args.amount ?? formatAmount(total),
      payhere_currency: "LKR",
      status_code: args.status ?? "2",
    };
    const md5sig = args.badsig ? "0".repeat(32) : notifySignature(fields, secret);
    const body = new URLSearchParams({ ...fields, md5sig, payment_id: `SIM${Date.now()}`, method: "TEST", status_message: "Simulated" });
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body });
    console.log(`${fields.order_id} status ${fields.status_code} → HTTP ${res.status} ${await res.text()}`);
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
