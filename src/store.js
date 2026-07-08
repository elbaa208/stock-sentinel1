import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(__dirname, "..", "data");
const FILE = path.join(DIR, "sites.json");

fs.mkdirSync(DIR, { recursive: true });

export function loadSites() {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")) || {}; }
  catch (e) { return {}; }
}

export function saveSites(sites) {
  try { fs.writeFileSync(FILE, JSON.stringify(sites, null, 2)); }
  catch (e) { console.error("تعذّر الحفظ:", e.message); }
}
