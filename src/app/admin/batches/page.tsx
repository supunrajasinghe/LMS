import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Batches" };

export default function Page() {
  return (
    <>
      <PageHeader title="Batches" description="Create batches and set monthly fees." />
      <ComingSoon phase={2} what="Batch management" />
    </>
  );
}
