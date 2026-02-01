#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "src");
const I18N_DIR = path.join(ROOT, "assets", "i18n");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function flatten(obj, prefix = "") {
  const out = {};
  Object.entries(obj || {}).forEach(([key, value]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(out, flatten(value, next));
    } else {
      out[next] = value;
    }
  });
  return out;
}

function listFiles(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      listFiles(full, exts, out);
      continue;
    }
    if (exts.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

function scanHtml(file) {
  const content = fs.readFileSync(file, "utf8");
  const issues = [];
  const regex = />[^<]*[A-Za-zÀ-ÿ][^<]*</g;
  let match;
  while ((match = regex.exec(content))) {
    const text = match[0].slice(1, -1).trim();
    if (!text) continue;
    if (text.includes("{{") || text.includes("}}")) continue;
    if (text.includes("| t")) continue;
    issues.push(text);
  }
  return issues;
}

function scanTs(file) {
  const content = fs.readFileSync(file, "utf8");
  const issues = [];
  const lines = content.split(/\r?\n/);
  const literalRegex = /(['"`])([^\1\\]*(?:\\.[^\1\\]*)*)\1/g;
  lines.forEach((line, idx) => {
    if (line.trim().startsWith("import ")) return;
    let match;
    while ((match = literalRegex.exec(line))) {
      const raw = match[2];
      if (!/[A-Za-zÀ-ÿ]/.test(raw)) continue;
      if (/^[a-z]+(\.[a-z0-9_]+)+$/.test(raw)) continue;
      if (line.includes("i18n.t(") || line.includes("| t")) continue;
      issues.push({ line: idx + 1, text: raw });
    }
  });
  return issues;
}

function main() {
  const frPath = path.join(I18N_DIR, "fr.json");
  const enPath = path.join(I18N_DIR, "en.json");
  if (!fs.existsSync(frPath) || !fs.existsSync(enPath)) {
    console.error("Missing i18n JSON files.");
    process.exit(1);
  }

  const fr = flatten(readJson(frPath));
  const en = flatten(readJson(enPath));

  const frKeys = new Set(Object.keys(fr));
  const enKeys = new Set(Object.keys(en));

  const missingInEn = [...frKeys].filter((k) => !enKeys.has(k));
  const missingInFr = [...enKeys].filter((k) => !frKeys.has(k));

  if (missingInEn.length || missingInFr.length) {
    console.error("i18n key mismatch:");
    if (missingInEn.length) console.error("Missing in en.json:", missingInEn.slice(0, 50));
    if (missingInFr.length) console.error("Missing in fr.json:", missingInFr.slice(0, 50));
    process.exit(1);
  }

  const htmlFiles = listFiles(ROOT, new Set([".html"]));
  const tsFiles = listFiles(ROOT, new Set([".ts"]));

  let hasIssues = false;

  htmlFiles.forEach((file) => {
    const issues = scanHtml(file);
    if (issues.length) {
      hasIssues = true;
      console.error(`Hardcoded text in ${path.relative(process.cwd(), file)}:`);
      issues.slice(0, 10).forEach((text) => console.error(`  - ${text}`));
    }
  });

  tsFiles.forEach((file) => {
    const issues = scanTs(file);
    if (issues.length) {
      hasIssues = true;
      console.error(`Hardcoded strings in ${path.relative(process.cwd(), file)}:`);
      issues.slice(0, 10).forEach((item) => console.error(`  - L${item.line}: ${item.text}`));
    }
  });

  if (hasIssues) process.exit(1);

  console.log("i18n validation passed.");
}

main();
