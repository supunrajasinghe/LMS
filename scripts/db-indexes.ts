/** Creates auth + app indexes. `npm run db:indexes` */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import mongoose from "mongoose";
import { ensureAuthIndexes } from "../src/lib/db/indexes";
import { Batch } from "../src/models/Batch";
import { Material } from "../src/models/Material";
import { Payment } from "../src/models/Payment";
import { StudentCard } from "../src/models/StudentCard";
import { Exam } from "../src/models/Exam";
import { Announcement } from "../src/models/Announcement";
import { Device } from "../src/models/Device";
import { Submission } from "../src/models/Submission";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (.env.local)");
  await mongoose.connect(uri);
  await ensureAuthIndexes(mongoose.connection.getClient().db());
  await Promise.all([Batch.syncIndexes(), Material.syncIndexes(), StudentCard.syncIndexes(), Payment.syncIndexes(), Exam.syncIndexes(), Submission.syncIndexes(), Announcement.syncIndexes(), Device.syncIndexes()]);
  console.log("Indexes ready.");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
