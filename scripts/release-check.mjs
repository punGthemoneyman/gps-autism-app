import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const node = process.execPath;
const testFiles = readdirSync(path.join(root, "scripts"))
  .filter((name) => /^test-.*\.cjs$/.test(name))
  .sort()
  .map((name) => path.join("scripts", name));

if (!testFiles.length) {
  console.error("Release gate blocked: no scripts/test-*.cjs regression tests found.");
  process.exit(2);
}

const stages = [
  { name: "Route and regression suite", command: [node, "--test", ...testFiles] },
  { name: "Production build", command: ["npm", "run", "build"] },
];

for (const stage of stages) {
  console.log(`\n[release gate] ${stage.name}`);
  const result = spawnSync(stage.command[0], stage.command.slice(1), {
    cwd: root,
    stdio: "inherit",
    shell: false,
    env: process.env,
  });
  if (result.error) {
    console.error(`[release gate] BLOCKED: could not start ${stage.name}: ${result.error.message}`);
    process.exit(2);
  }
  if (result.signal || result.status !== 0) {
    console.error(`[release gate] FAIL: ${stage.name} exited ${result.signal ?? result.status}. Do not save or deploy this source.`);
    process.exit(result.status || 1);
  }
  console.log(`[release gate] PASS: ${stage.name}`);
}

console.log("\n[release gate] PASS: all automated checks completed. This does not replace signed-in browser, privacy, security, accessibility, or legal launch reviews.");
