"use server";
import { redirect } from "next/navigation";
import { assertRole } from "@/lib/auth/session";
import { deleteUnused } from "./sweep";

export async function deleteUnusedAction() {
  await assertRole("ADMIN");
  const r = await deleteUnused();
  console.info("[storage] sweep deleted", r.deleted, "files,", r.bytes, "bytes");
  redirect(`/admin/storage?deleted=${r.deleted}&bytes=${r.bytes}${r.more ? "&more=1" : ""}`);
}
