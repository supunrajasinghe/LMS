import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return (
    <>
      <PageHeader title="Payments" description="Your monthly cards and bank slip uploads." />
      <ComingSoon phase={2} what="Monthly cards and slip upload" />
    </>
  );
}
