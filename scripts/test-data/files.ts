/** Makes the test files: PDFs (printed by Chromium, so Sinhala is shaped right), answer pages, slips and a question picture. */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "@playwright/test";
import sharp from "sharp";

const ROOT = path.resolve(process.env.LOCAL_STORAGE_DIR ?? ".data/storage");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** The same layout the website's local storage uses. */
export async function put(bucket: "public" | "private", key: string, body: Buffer, contentType: string): Promise<number> {
  const file = path.join(ROOT, bucket, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  await writeFile(`${file}.meta.json`, JSON.stringify({ contentType }));
  return body.length;
}

export async function withPdf<T>(run: (pdf: (title: string, subtitle: string, sections: { heading: string; lines: string[] }[]) => Promise<Buffer>) => Promise<T>): Promise<T> {
  const browser: Browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    return await run(async (title, subtitle, sections) => {
      await page.setContent(`<meta charset="utf-8"><style>
        body{font:15px/1.7 Inter,"Noto Sans Sinhala","Sinhala Sangam MN",sans-serif;color:#111827}
        header{border-bottom:3px solid #1e429f;padding-bottom:12px;margin-bottom:20px}h1{margin:0;font-size:25px;color:#1e429f}
        header p{margin:4px 0 0;color:#6b7280}h2{font-size:18px;margin:22px 0 6px}li{margin:5px 0}section{break-inside:avoid}
        footer{margin-top:30px;color:#9ca3af;font-size:12px}</style>
        <header><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></header>
        ${sections.map((s) => `<section><h2>${esc(s.heading)}</h2><ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></section>`).join("")}
        <footer>Test data</footer>`);
      return page.pdf({ format: "A4", margin: { top: "18mm", bottom: "18mm", left: "18mm", right: "18mm" }, printBackground: true });
    });
  } finally {
    await browser.close();
  }
}

const jpg = (svg: string) => sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer();

const ANSWER = [
  ["The separation of powers means that the", "three branches of government do different", "work: one makes the law, one carries it", "out and one judges by it.", "", "Montesquieu wrote that there is no liberty", "when one person holds all three.", "", "In Sri Lanka the Supreme Court can stop", "an act of the executive that breaks a", "fundamental right (Article 126)."],
  ["Checks and balances are also needed.", "", "1. Parliament controls public money.", "2. The courts can review the executive.", "3. The president can dissolve parliament", "   only within the limits of the", "   constitution.", "", "So the separation is not complete, but it", "still protects the people."],
];

/** A ruled page with writing on it; `marked` adds the teacher's red pen. */
export function answerPage(page: number, marked: boolean): Promise<Buffer> {
  const lines = ANSWER[page % ANSWER.length];
  const rules = Array.from({ length: 24 }, (_, i) => `<line x1="0" x2="1200" y1="${190 + i * 58}" y2="${190 + i * 58}" stroke="#c7d2e5" stroke-width="2"/>`).join("");
  const red = marked
    ? `<g fill="none" stroke="#dc2626" stroke-width="7" stroke-linecap="round"><path d="M1010 330 l28 34 l62 -88"/><path d="M170 562 q330 24 640 0"/><path d="M1010 760 l28 34 l62 -88"/></g>
       <text x="640" y="1420" font-family="Noteworthy, Bradley Hand, cursive" font-size="52" fill="#dc2626">Good. Add an example!</text>`
    : "";
  return jpg(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600"><rect width="1200" height="1600" fill="#fdfcf7"/>${rules}
    <line x1="130" x2="130" y1="0" y2="1600" stroke="#f0a5a5" stroke-width="3"/>
    <text x="1040" y="110" font-family="Noteworthy, Bradley Hand, cursive" font-size="44" fill="#1f3b8f">p. ${page + 1}</text>
    ${lines.map((l, i) => `<text x="165" y="${238 + i * 58}" xml:space="preserve" font-family="Noteworthy, Bradley Hand, cursive" font-size="45" fill="#1f3b8f">${esc(l)}</text>`).join("")}${red}</svg>`);
}

/** Plainly a sample, not a copy of any bank's slip. */
export function slip(code: string, amount: string, date: string): Promise<Buffer> {
  const rows = [["Account name", "K. Perera"], ["Reference", code], ["Amount", amount], ["Date", date]];
  return jpg(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1300" font-family="Helvetica, Arial, sans-serif"><rect width="1000" height="1300" fill="#d8d3c8"/>
    <rect x="70" y="70" width="860" height="1160" rx="10" fill="#fff"/><rect x="70" y="70" width="860" height="130" fill="#475569"/>
    <text x="110" y="152" font-size="48" font-weight="bold" fill="#fff">SAMPLE BANK (test data)</text><text x="110" y="280" font-size="40" fill="#334155">Cash deposit</text>
    ${rows.map(([k, v], i) => `<text x="110" y="${400 + i * 130}" font-size="32" fill="#64748b">${k}</text><text x="110" y="${450 + i * 130}" font-size="46" fill="#0f172a">${esc(v)}</text>`).join("")}
    <text x="500" y="1090" font-size="120" font-weight="bold" fill="#dc2626" opacity=".22" text-anchor="middle" transform="rotate(-14 500 1040)">NOT A REAL SLIP</text></svg>`);
}

/** Three branches of government with one name hidden behind an X. */
export function branchesPicture(): Promise<Buffer> {
  const box = (x: number, label: string, color: string) => `<rect x="${x}" y="330" width="280" height="130" rx="18" fill="${color}"/><text x="${x + 140}" y="408" font-size="36" font-weight="bold" fill="#fff" text-anchor="middle">${label}</text><path d="M500 210 L${x + 140} 330" stroke="#64748b" stroke-width="5"/>`;
  return jpg(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="540" font-family="Helvetica, Arial, sans-serif"><rect width="1000" height="540" fill="#fff"/>
    ${box(40, "Legislature", "#1e429f")}${box(360, "Executive", "#0f766e")}${box(680, "X", "#b45309")}
    <rect x="310" y="80" width="380" height="130" rx="18" fill="#0f172a"/><text x="500" y="158" font-size="42" font-weight="bold" fill="#fff" text-anchor="middle">Government</text></svg>`);
}
