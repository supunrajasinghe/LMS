/**
 * The app's Better Auth instance. Server only.
 * Sign-in: email or Sri Lankan mobile + password (plan 0001 D-4). A mobile
 * login is resolved to the account email in the sign-in server action.
 */
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { bearer } from "better-auth/plugins";
import { getMongoClient } from "@/lib/db/mongo";
import { isSriLankaMobileE164, normalizeSriLankaMobile } from "./fields";
import { consumeVerified } from "@/lib/sms/otp";
import { nextStudentCode } from "./studentCode";

function resolveBaseURL(): string {
  return process.env.BETTER_AUTH_URL ?? `http://localhost:${process.env.PORT ?? 4500}`;
}

function resolveSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("BETTER_AUTH_SECRET is not set");
  }
  return "dev-only-secret-change-me-dev-only-secret-change-me";
}

const client = getMongoClient();
const db = client.db();
const baseURL = resolveBaseURL();

export const auth = betterAuth({
  appName: "LMS",
  baseURL,
  secret: resolveSecret(),
  trustedOrigins: [baseURL, process.env.NEXT_PUBLIC_APP_URL].filter((o): o is string => Boolean(o)),
  database: mongodbAdapter(db, { client }),

  user: {
    modelName: "auth_user",
    additionalFields: {
      // Server-set only: a sign-up request can never choose these (D-5).
      role: { type: "string", required: false, defaultValue: "STUDENT", input: false },
      studentCode: { type: "string", required: false, input: false },
      // Our own field, not the phoneNumber plugin (D-4); verified by our own SMS code (D-26).
      phoneNumber: { type: "string", required: false },
      phoneVerifiedAt: { type: "date", required: false, input: false },
      school: { type: "string", required: false },
      district: { type: "string", required: false },
      examYear: { type: "string", required: false },
      // "en" | "si", set through setUserLang (D-52).
      lang: { type: "string", required: false, input: false },
    },
  },
  session: {
    modelName: "auth_session",
    expiresIn: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  account: { modelName: "auth_account" },
  verification: { modelName: "auth_verification" },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },

  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    storage: "database",
    modelName: "auth_rate_limit",
    window: 60,
    max: 100,
    customRules: {
      "/sign-up/email": { window: 60, max: 5 },
    },
  },
  // Password sign-in only through core.ts, which counts wrong passwords (D-44).
  disabledPaths: ["/sign-in/email"],
  advanced: { cookiePrefix: "lms" },

  hooks: {
    // The mobile is the login: a signed-in user cannot change it themselves.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/update-user" && ctx.body?.phoneNumber !== undefined) {
        throw new APIError("BAD_REQUEST", { message: "The mobile number cannot be changed here." });
      }
    }),
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const phone =
            typeof user.phoneNumber === "string" ? normalizeSriLankaMobile(user.phoneNumber) : null;
          if (!phone || !isSriLankaMobileE164(phone)) {
            throw new APIError("BAD_REQUEST", { message: "A valid Sri Lankan mobile number is required." });
          }
          if (await db.collection("auth_user").findOne({ phoneNumber: phone }, { projection: { _id: 1 } })) {
            throw new APIError("BAD_REQUEST", { message: "This mobile number already has an account." });
          }
          // D-26: only someone who received the code on this number can create the account,
          // including a direct /api/auth/sign-up/email call. Checked last, so a refused
          // sign-up above never burns the code.
          if (!(await consumeVerified(phone, "signup"))) {
            throw new APIError("BAD_REQUEST", { message: "Confirm your mobile number with the SMS code first." });
          }
          // Every new account is a student with a code; admins are promoted later.
          const examYear = typeof user.examYear === "string" ? user.examYear : "";
          return {
            data: {
              ...user,
              phoneNumber: phone,
              phoneVerifiedAt: new Date(),
              role: "STUDENT",
              studentCode: await nextStudentCode(db, examYear),
            },
          };
        },
      },
    },
  },

  plugins: [
    // The student app sends its session as `Authorization: Bearer` (D-44).
    bearer({ requireSignature: true }),
    nextCookies(), // must stay last
  ],
});

export type Session = typeof auth.$Infer.Session;
export type SessionUser = Session["user"];
