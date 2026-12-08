/**
 * Demo data for local development: three batches and a set of free public
 * materials. Idempotent (matches on title). Refuses to run against a
 * non-local database unless --force.   npm run seed:demo
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import mongoose from "mongoose";
import { Batch } from "../src/models/Batch";
import { Material } from "../src/models/Material";

const batches = [
  { title: "2027 A/L Political Science Theory", examYear: "2027", monthlyFee: 2500, description: "Full syllabus theory, Saturdays." },
  { title: "2026 A/L Revision", examYear: "2026", monthlyFee: 3000, description: "Paper classes and revision, Sundays." },
  { title: "2028 A/L Political Science Theory", examYear: "2028", monthlyFee: 2000, description: "First-year theory, Wednesdays." },
];

const materials = [
  { title: "2024 A/L Political Science — Paper I & II", type: "PAST_PAPER", year: "2024", r2Key: "public/past-papers/2024-al-pol-sci.pdf", fileSize: 1_840_000, description: "Department of Examinations paper, Sinhala medium." },
  { title: "2023 A/L Political Science — Paper I & II", type: "PAST_PAPER", year: "2023", r2Key: "public/past-papers/2023-al-pol-sci.pdf", fileSize: 1_620_000, description: "With the official marking scheme." },
  { title: "2022 A/L Political Science — Paper I & II", type: "PAST_PAPER", year: "2022", r2Key: "public/past-papers/2022-al-pol-sci.pdf", fileSize: 1_510_000 },
  { title: "Model Paper 01 — Constitutions & the State", type: "MODEL_PAPER", year: "2026", r2Key: "public/model-papers/model-01.pdf", fileSize: 920_000, description: "50 MCQs + 6 structured questions." },
  { title: "රාජ්‍යය සහ පරමාධිපත්‍යය — සටහන්", type: "TUTE", year: "2026", r2Key: "public/notes/state-sovereignty-si.pdf", fileSize: 640_000, description: "Short notes in Sinhala for unit 2." },
  { title: "A/L Political Science syllabus (NIE)", type: "SYLLABUS", year: "2026", r2Key: "public/syllabus/nie-pol-sci.pdf", fileSize: 410_000 },
  { title: "Free seminar — How to answer structured questions", type: "VIDEO", year: "2026", videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", description: "Recorded live seminar, 1 hour 40 minutes." },
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (.env.local)");
  if (!/127\.0\.0\.1|localhost/.test(uri) && !process.argv.includes("--force")) {
    throw new Error("Not a local database: pass --force if you really mean it.");
  }
  await mongoose.connect(uri);
  for (const b of batches) {
    await Batch.updateOne({ title: b.title }, { $setOnInsert: { ...b, isActive: true } }, { upsert: true });
  }
  for (const m of materials) {
    await Material.updateOne(
      { title: m.title },
      { $setOnInsert: { ...m, visibility: "PUBLIC", isPublished: true } },
      { upsert: true },
    );
  }
  console.log(`Seeded ${batches.length} batches and ${materials.length} public materials.`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
