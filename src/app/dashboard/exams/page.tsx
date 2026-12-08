import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Exams" };

export default function Page() {
  return (
    <>
      <PageHeader title="Exams" description="MCQ papers and structured essays for your months." />
      <ComingSoon phase={3} what="Online MCQ and essay papers" />
    </>
  );
}
