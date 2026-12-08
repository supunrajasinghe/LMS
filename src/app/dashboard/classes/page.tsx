import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "My classes" };

export default function Page() {
  return (
    <>
      <PageHeader title="My classes" description="Your batches and monthly lessons, with lock status per month." />
      <ComingSoon phase={2} what="Batches and monthly modules" />
    </>
  );
}
