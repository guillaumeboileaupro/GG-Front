import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const chromeCandidates = [
  process.env.CHROME_BIN,
  "/snap/bin/chromium",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable"
].filter(Boolean);

const resolveChromeBin = () => {
  for (const candidate of chromeCandidates) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }

  for (const binary of ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"]) {
    const result = spawnSync("command", ["-v", binary], {
      encoding: "utf8",
      shell: true
    });
    const resolved = result.stdout.trim();
    if (result.status === 0 && resolved) {
      return resolved;
    }
  }

  return undefined;
};

const chromeBin = resolveChromeBin();
const env = {
  ...process.env,
  ...(chromeBin ? { CHROME_BIN: chromeBin } : {})
};

const args = ["ng", "test", ...process.argv.slice(2)];
const result = spawnSync("npx", args, {
  stdio: "inherit",
  env
});

if (typeof result.status === "number") {
  process.exit(result.status);
}

process.exit(1);
