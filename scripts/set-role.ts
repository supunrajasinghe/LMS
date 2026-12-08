/**
 * Promote (or demote) a user. The first ADMIN has to be made here, since
 * nobody can grant the role in the app before one exists.
 *
 *   npm run auth:set-role -- --email=teacher@example.com --role=ADMIN
 *   npm run auth:set-role -- --phone=0771234567 --role=ADMIN
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { MongoClient } from "mongodb";
import { normalizeSriLankaMobile, ROLES, type Role } from "../src/lib/auth/fields";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.join("=")];
  }),
);

async function main() {
  const role = (args.role ?? "").toUpperCase() as Role;
  if (!ROLES.includes(role)) throw new Error(`--role must be one of ${ROLES.join(", ")}`);
  let filter: Record<string, string>;
  if (args.email) filter = { email: args.email.trim().toLowerCase() };
  else if (args.phone) {
    const phone = normalizeSriLankaMobile(args.phone);
    if (!phone) throw new Error(`"${args.phone}" is not a Sri Lankan mobile number`);
    filter = { phoneNumber: phone };
  } else throw new Error("Pass --email=… or --phone=…");

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (.env.local)");
  const client = await MongoClient.connect(uri);
  try {
    const users = client.db().collection("auth_user");
    const user = await users.findOne(filter);
    if (!user) throw new Error(`No user with ${JSON.stringify(filter)}`);
    await users.updateOne({ _id: user._id }, { $set: { role, updatedAt: new Date() } });
    // Cached sessions carry the old role: sign the user out everywhere.
    await client.db().collection("auth_session").deleteMany({ userId: user._id });
    console.log(`${user.name} (${user.email}): ${user.role ?? "—"} → ${role}. Sessions cleared.`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
