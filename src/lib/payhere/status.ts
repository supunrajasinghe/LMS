/** PayHere status_code values (notify). */
export const PAYHERE_STATUS = { SUCCESS: 2, PENDING: 0, CANCELLED: -1, FAILED: -2, CHARGEDBACK: -3 } as const;

export function payhereStatusText(code: number | null | undefined): string {
  switch (code) {
    case 2: return "Paid";
    case 0: return "Waiting for the bank";
    case -1: return "Cancelled";
    case -2: return "Payment failed";
    case -3: return "Charged back";
    default: return "Not finished";
  }
}

