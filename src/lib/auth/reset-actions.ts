"use server";
/**
 * Forgot password by SMS (plan 0001 D-27). The answers never say whether an
 * account exists: an unknown login "gets a code" like any other.
 */
import { ObjectId } from "mongodb";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/mongo";
import { SmsLimitError } from "@/lib/sms";
import { consumeVerified, issueCode, OtpError, verifyCode } from "@/lib/sms/otp";
import { auth } from "./auth";
import { normalizeSriLankaMobile } from "./fields";

export type ResetState = {
  step?: "find" | "code";
  identifier?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

type UserDoc = { _id: ObjectId; phoneNumber?: string };

async function findAccount(identifier: string): Promise<UserDoc | null> {
  const users = getDb().collection<UserDoc>("auth_user");
  const id = identifier.trim();
  if (id.includes("@")) return users.findOne({ email: id.toLowerCase() }, { projection: { phoneNumber: 1 } });
  const phone = normalizeSriLankaMobile(id);
  return phone ? users.findOne({ phoneNumber: phone }, { projection: { phoneNumber: 1 } }) : null;
}

export async function startResetAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  const identifier = String(form.get("identifier") ?? "").trim();
  if (!identifier.includes("@") && !normalizeSriLankaMobile(identifier)) {
    return { step: "find", identifier, fieldErrors: { identifier: "Enter your mobile (07X XXX XXXX) or email" } };
  }
  const user = await findAccount(identifier);
  if (user?.phoneNumber) {
    const phone = user.phoneNumber;
    // Sent after the response, and failures only logged: a known account must
    // look exactly like an unknown one (same reply, same timing, same errors).
    after(async () => {
      try {
        await issueCode(phone, "reset");
      } catch (error) {
        if (error instanceof OtpError || error instanceof SmsLimitError) console.warn("[reset] code not sent:", error.message);
        else console.error("[reset] SMS failed:", error);
      }
    });
  }
  return { step: "code", identifier };
}

const WRONG_CODE = "That code didn’t work. Check the SMS, or ask for a new code.";

const completeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  password: z.string().min(8, "Use at least 8 characters").max(128, "Password is too long"),
});

export async function completeResetAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  const identifier = String(form.get("identifier") ?? "");
  const parsed = completeSchema.safeParse({ code: form.get("code"), password: form.get("password") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { step: "code", identifier, fieldErrors };
  }
  // One answer for every failure, so it never tells whether the account exists.
  const wrong: ResetState = { step: "code", identifier, fieldErrors: { code: WRONG_CODE } };
  const user = await findAccount(identifier);
  if (!user?.phoneNumber) return wrong;
  try {
    await verifyCode(user.phoneNumber, "reset", parsed.data.code);
  } catch (error) {
    if (error instanceof OtpError) return wrong;
    throw error;
  }
  if (!(await consumeVerified(user.phoneNumber, "reset"))) return wrong;

  const ctx = await auth.$context;
  const userId = String(user._id);
  await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(parsed.data.password));
  // Anyone signed in with the old password is signed out.
  await ctx.internalAdapter.deleteUserSessions(userId);
  // Receiving the code proves the number is theirs.
  await getDb().collection("auth_user").updateOne({ _id: user._id, phoneVerifiedAt: null }, { $set: { phoneVerifiedAt: new Date() } });
  redirect("/login?reset=1");
}
