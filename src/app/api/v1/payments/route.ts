import { requireStudent, route } from "@/lib/api/http";
import type { Payments } from "@/lib/api/types";
import { listBatches } from "@/lib/batches/queries";
import { listStudentCards, listStudentPayments } from "@/lib/cards/queries";
import { payableMonths } from "@/lib/months";
import { getSite } from "@/lib/settings/site";

export const GET = route(async (req): Promise<Payments> => {
  const user = await requireStudent(req);
  const [batches, cards, history, site] = await Promise.all([listBatches({ activeOnly: true }), listStudentCards(user.id), listStudentPayments(user.id), getSite()]);
  const { bank, branch, accountName, accountNumber } = site.bank;
  return {
    batches: batches.map(({ id, title, monthlyFee }) => ({ id, title, monthlyFee })),
    months: payableMonths(),
    cards,
    bank: { bank, branch, accountName, accountNumber },
    studentCode: user.studentCode ?? null,
    history: history.map((p) => ({
      id: p.id,
      batchTitle: p.batchTitle,
      month: p.month,
      amount: p.amount,
      method: p.method,
      status: p.status,
      hasSlip: p.hasSlip,
      rejectionReason: p.rejectionReason,
      createdAt: p.createdAt.toISOString(),
      refunded: Boolean(p.refundedAt),
      refundNote: p.refundNote,
    })),
  };
});
