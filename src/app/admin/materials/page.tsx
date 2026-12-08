import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Materials" };

export default function Page() {
  return (
    <>
      <PageHeader title="Materials" description="Upload tutes, papers and videos — free or paid." />
      <ComingSoon phase={2} what="Material uploader" />
    </>
  );
}
