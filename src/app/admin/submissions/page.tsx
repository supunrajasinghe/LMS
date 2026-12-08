import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Marking" };

export default function Page() {
  return (
    <>
      <PageHeader title="Marking" description="Mark structured and essay answers." />
      <ComingSoon phase={3} what="Paper marking" />
    </>
  );
}
