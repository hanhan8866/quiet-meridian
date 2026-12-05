// Build the offline Quiet Meridian entry and its canonical make.fun dossier.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const source = fileURLToPath(new URL(".", import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || resolve(source, "out"));
const images = readdirSync(resolve(source, "screenshots"))
  .filter(name => /\.(?:jpe?g|png)$/i.test(name));

if (images.length < 3 || images.length > 4) {
  throw new Error("Quiet Meridian requires three or four gameplay screenshots.");
}

function contains(parent, child) {
  const path = relative(parent, child);
  return path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path);
}

for (const directory of ["game", "screenshots"]) {
  const input = resolve(source, directory);
  const destination = resolve(output, directory);
  if (contains(input, destination) || contains(destination, input)) {
    throw new Error("Choose an output folder outside the source game and screenshots.");
  }
}

mkdirSync(output, { recursive: true });
cpSync(resolve(source, "game"), resolve(output, "game"), { recursive: true });
mkdirSync(resolve(output, "screenshots"), { recursive: true });
for (const name of images) {
  cpSync(resolve(source, "screenshots", name), resolve(output, "screenshots", name));
}

const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
const dossierPath = resolve(output, "dossier.json");
writeFileSync(dossierPath, dossier);
console.log("Wrote " + dossierPath);
