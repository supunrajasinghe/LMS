import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return (
    <>
      <PageHeader title="Payments" description="Approve bank slips and mark cash payments." />
      <ComingSoon phase={2} what="Slip approvals and cash cards" />
    </>
  );
}
