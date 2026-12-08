# Online payments (PayHere)

Plan 0001 D-19 – D-21. Code: `src/lib/payhere/*`, `src/app/api/webhooks/payhere/route.ts`,
`src/app/dashboard/payments/return/page.tsx`.

## How it works

1. The student picks a batch and month on `/dashboard/payments` and taps **Pay online**.
2. `startPayhereAction` checks the month can be paid (no ACTIVE card, no slip waiting),
   records a `PAYHERE` payment as **PENDING** with a new `payhereOrderId`, and returns a
   form signed with the checkout `hash`. The browser posts it to PayHere.
3. PayHere calls `POST /api/webhooks/payhere` (server to server). We check the `md5sig`,
   that the merchant id is ours, that the order exists and that amount + currency are
   exactly our price. Then:
   | `status_code` | What happens |
   |---|---|
   | `2` paid | payment COMPLETED + `grantCard()` in one transaction; a slip waiting for the same month is closed ("Paid online instead") |
   | `0` pending | remembered, nothing else |
   | `-1` cancelled / `-2` failed | payment REJECTED (hidden from history lists) |
   | `-3` charged back | payment REJECTED and the card it paid for becomes EXPIRED |
   Repeats are harmless. If the month was already ACTIVE (paid twice), the payment is
   kept and noted "Paid twice for this month — refund this payment".

**Several months at once (D-29).** The student can pay 1–6 consecutive months in one go,
by slip, cash or PayHere. Each month is its own `Payment` (and card), all sharing a
`groupId`. A PayHere group is one order: the first payment holds `payhereOrderId`, the
checkout amount is the group total, and the notify completes, rejects or charges back
the whole group. If one of the months turned ACTIVE meanwhile, only that month is
flagged "Paid twice". Refunds and revokes stay per month on the student's profile.
A bank slip for several months is one item in the approval queue, approved or
rejected as a whole. There is no term discount: the total is the monthly fee × months.
4. The student lands on `/dashboard/payments/return?order=…`, which shows what the notify
   recorded and refreshes itself until it arrives. The return itself proves nothing.

Online payments that never finished stay PENDING and are hidden from both history lists.

## Settings

| Variable | |
|---|---|
| `PAYHERE_MERCHANT_ID` | From the PayHere dashboard |
| `PAYHERE_MERCHANT_SECRET` | Per **domain**: add the site's domain under *Integrations* first, then copy its secret |
| `PAYHERE_MODE` | `sandbox` (default) or `live` |

Both merchant values empty → the **Pay online** button is hidden and the webhook answers 404.
`NEXT_PUBLIC_APP_URL` must be the public https origin: PayHere gets `notify_url`,
`return_url` and `cancel_url` built from it.

## Testing

- **Locally** PayHere cannot reach `localhost`, so fake the notify. Run the dev server with
  test values (`PAYHERE_MERCHANT_ID=… PAYHERE_MERCHANT_SECRET=… npm run dev`), start a
  checkout (it redirects to the sandbox; come back), then
  `npm run payhere:notify -- --order=latest` (or `--order=LMS-… --status=-2`, `--badsig`,
  `--amount=1.00`). The script refuses `PAYHERE_MODE=live` and non-local URLs.
- **Sandbox, end to end:** deploy to a public URL with a sandbox merchant and pay with a
  PayHere sandbox test card. Check that the notify reaches the server (log line
  `[payhere] notify LMS-… completed`).
- Unit tests: `tests/payhere.test.ts` (hash, signature, amount format).
- A multi-month order is signed with the group total by the simulator; `--order=latest`
  picks the newest order (the group's first payment).

## Going live

1. Get the live merchant approved; add the production domain and copy its secret.
2. Set `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `PAYHERE_MODE=live` in Dokploy; redeploy.
3. Pay one real month with your own card, confirm the card unlocks and the revenue tile counts it.
4. Refunds happen in the PayHere dashboard; afterwards revoke the month in the database if needed
   (there is no refund button in the app yet).

Known: students who signed up with only a mobile number send PayHere a placeholder
`…@phone.lms.invalid` email (PayHere requires one), so they get no PayHere e-mail receipt.
Check in the sandbox that PayHere accepts that address.
