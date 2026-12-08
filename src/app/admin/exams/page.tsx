import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Exams" };

export default function Page() {
  return (
    <>
      <PageHeader title="Exams" description="Build MCQ papers and essay papers." />
      <ComingSoon phase={3} what="MCQ builder and essay papers" />
    </>
  );
}
