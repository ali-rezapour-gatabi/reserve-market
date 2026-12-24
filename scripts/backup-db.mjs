#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

function resolvePath(value) {
  return path.resolve(process.cwd(), value);
}

const configuredSource =
  process.argv[2] ?? process.env.DATABASE_PATH ?? "./data/massage.db";
const sourcePath = resolvePath(configuredSource);

if (!fs.existsSync(sourcePath)) {
  console.error(`Database not found: ${sourcePath}`);
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const targetPath = resolvePath(
  process.argv[3] ?? `${sourcePath}.backup-${stamp}.db`,
);

if (sourcePath === targetPath) {
  console.error(
    "Backup destination must be different from the source database.",
  );
  process.exit(1);
}

fs.mkdirSync(path.dirname(targetPath), { recursive: true });

const db = new Database(sourcePath, { readonly: true, fileMustExist: true });

try {
  await db.backup(targetPath);
  console.log(`Backup created: ${targetPath}`);
} finally {
  db.close();
}
