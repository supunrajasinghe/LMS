# SMS codes

Students confirm their mobile number with a 6-digit SMS code when they register, and use one to
set a new password at `/forgot-password`. Decisions: plan 0001, D-24 – D-27.

## Providers

| `SMS_PROVIDER` | What it does | Where |
| --- | --- | --- |
| `console` (default) | Prints the message to the server log: `[sms:console] +9471… ← Vidya Academy code: 123456 …` | Local dev only. Production refuses to start sending with it. |
| `fitsms` | Sends through [FitSMS.lk](https://app.fitsms.lk) API v4 (`POST /api/v4/sms/send`, Bearer token). | Production. |

FitSMS needs:

```
SMS_PROVIDER=fitsms
FITSMS_API_TOKEN=…        # FitSMS dashboard → API
SMS_SENDER_ID=…           # the sender ID FitSMS approved for you (e.g. VidyaAcdmy)
SMS_DAILY_CAP=300         # optional; most SMS per Colombo day across all numbers
```

## Owner checklist

1. Open a FitSMS account and top it up.
2. Ask FitSMS to approve a sender ID (it can take a few working days). Until it is approved,
   messages may be refused or show a generic sender.
3. Create an API token.
4. In Dokploy set the four variables above and redeploy.
5. Register a test student with your own number and check the SMS arrives. Then try
   *Forgot password?* on the login page.

## Notices to students (D-30)

Besides codes, the app can text students when something happens. Each kind has a switch in
**Settings → SMS notices to students**, and all are off until you turn them on:

| Notice | When |
| --- | --- |
| Bank slip approved | You approve a slip (one SMS for a multi-month slip) |
| Bank slip rejected | You reject a slip; the SMS includes your reason |
| Cash payment recorded | You mark a card paid in cash |
| Essay marked | You save marks for a paper the first time (changing marks later sends nothing) |

Notices are sent after the page has answered, so a failed SMS never stops the approval
or the marking. It is written to the server log and to `sms_log` with purpose `notice`.
They count towards the same hourly and daily caps as codes. The wording is plain English
so each notice is one SMS. A Sinhala reason for a rejection makes that SMS Unicode, which
uses about three times as many credits.

## Limits and records

- A code lasts **10 minutes**, allows **5 wrong tries**, and a new one can be asked for after
  **60 s**. Once verified it must be used within 15 minutes. Codes are stored only as an HMAC
  hash (`otp_codes`, one per number and purpose, removed by a TTL index).
- At most **5 codes per number per hour** and `SMS_DAILY_CAP` SMS of any kind per day (`sms_counters`). Notices and
  announcements count towards the daily cap only. A send refused by a cap is logged as `limit:phone` or `limit:daily`. This stops
  someone running up the SMS bill by asking for codes in a loop.
- `sms_log` keeps one row per send: the masked number, purpose, provider, result and segment
  count. No message text, so no codes. Rows go after 90 days.
- Messages are English GSM-7 text: one segment each.

## Forgot password and privacy

The reset page never says whether an account exists. Unknown numbers and emails get the same
reply as real ones. The SMS is sent after the response, and its errors (limits, provider down)
only go to the server log. Every wrong or expired code gets the same message. A completed reset
signs out every session of that user and marks the number verified.

## Testing locally

Leave `SMS_PROVIDER=console`. Register or reset, then copy the code from the
`[sms:console]` line in the dev server output. `tests/sms.test.ts` covers codes, segment
counting, number masking and the FitSMS request with a fake `fetch`.
