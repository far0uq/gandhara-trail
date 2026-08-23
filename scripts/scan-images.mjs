/**
 * Rebuilds each site's `images` list from what is actually sitting in its
 * folder under public/sites, so dropping photos in is the only step needed.
 *
 *   npm run images
 */

import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const SITES_PATH = resolve(here, "../src/data/sites.json");
const PUBLIC_SITES = resolve(here, "../public/sites");

const IMAGE_RE = /\.(jpe?g|png|webp|avif)$/i;

// 1.jpeg before 2.jpeg before 10.jpeg, then anything else alphabetically
const order = (a, b) => {
  const na = parseInt(a, 10);
  const nb = parseInt(b, 10);
  if (Number.isNaN(na) || Number.isNaN(nb)) return a.localeCompare(b);
  return na - nb;
};

const sites = JSON.parse(readFileSync(SITES_PATH, "utf8"));
let total = 0;

for (const [slug, record] of Object.entries(sites)) {
  const folder = record.folder;
  if (!folder) {
    console.warn(`skip ${slug}: no folder set`);
    continue;
  }

  const dir = join(PUBLIC_SITES, folder);
  const files = existsSync(dir)
    ? readdirSync(dir).filter((f) => IMAGE_RE.test(f)).sort(order)
    : [];

  record.images = files.map((f) => `/sites/${folder}/${f}`);
  total += files.length;
  console.log(`${files.length ? String(files.length).padStart(2) : " -"}  ${folder}`);
}

writeFileSync(SITES_PATH, `${JSON.stringify(sites, null, 2)}\n`);
console.log(`\n${total} image(s) across ${Object.keys(sites).length} sites`);
