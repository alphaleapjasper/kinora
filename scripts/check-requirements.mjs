#!/usr/bin/env node
/**
 * Requirements checker and traceability-matrix generator.
 *
 * Reads every requirement table in docs/PRD.md and docs/TECHNICAL_DESIGN.md,
 * cross-checks docs/requirements/status.csv, and writes
 * docs/requirements/RTM.csv and docs/requirements/RTM.md.
 *
 *   node scripts/check-requirements.mjs           validate and write the RTM
 *   node scripts/check-requirements.mjs --check   validate only; fail if the RTM is stale
 *   node scripts/check-requirements.mjs --init    append rows for IDs missing from status.csv
 *
 * Gaps (requirements that are not built) never fail the check. Broken data does:
 * duplicate or unknown IDs, missing status rows, bad statuses, missing evidence,
 * evidence that does not exist in the code, and Covers/Traces that point nowhere.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = [
  { file: "docs/PRD.md", source: "PRD" },
  { file: "docs/TECHNICAL_DESIGN.md", source: "TD" },
];
const STATUS_FILE = "docs/requirements/status.csv";
const RTM_CSV = "docs/requirements/RTM.csv";
const RTM_MD = "docs/requirements/RTM.md";

const ID_RE = /^(?:(?:FR|NFR|TR)-[A-Z0-9]+-\d{3}|(?:AC|AT|VAL|DL)-\d{3})$/;
const DECISION_RE = /^D-T?\d+$/;
const STATUSES = ["Built", "Partial", "Simulated", "Untested", "Not built", "Doc"];
const NEEDS_EVIDENCE = new Set(["Built", "Partial", "Simulated", "Untested"]);
const STATUS_COLUMNS = ["id", "status", "evidence", "verification", "notes"];

const args = new Set(process.argv.slice(2));
const CHECK_ONLY = args.has("--check");
const INIT = args.has("--init");

const errors = [];
const err = (msg) => errors.push(msg);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

// ---------- markdown tables ----------

function splitRow(line) {
  const t = line.trim();
  if (!t.startsWith("|") || !t.endsWith("|")) return null;
  return t.slice(1, -1).split("|").map((c) => c.trim());
}

function plain(text) {
  return text.replace(/\*\*/g, "").replace(/`/g, "").trim();
}

function parseDoc({ file, source }) {
  const lines = read(file).split("\n");
  const reqs = [];
  const decisions = new Set();
  let heading = "";
  let inFence = false;
  let header = null;
  let prev = null;
  lines.forEach((line, i) => {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) {
      heading = plain(h[1]);
      header = prev = null;
      return;
    }
    const cells = splitRow(line);
    if (!cells) {
      header = prev = null;
      return;
    }
    if (cells.every((c) => /^:?-{3,}:?$/.test(c))) {
      // separator row: the row above it is the header
      header = prev ? { cells: prev.map((c) => plain(c).toLowerCase()) } : null;
      return;
    }
    prev = cells;
    const first = plain(cells[0]);
    if (!ID_RE.test(first) && !DECISION_RE.test(first)) return;
    if (DECISION_RE.test(first)) {
      decisions.add(first);
      return;
    }
    if (!header) {
      err(`${file}:${i + 1} ${first}: requirement row without a table header`);
      return;
    }
    if (cells.length !== header.cells.length) {
      err(`${file}:${i + 1} ${first}: ${cells.length} cells but the header has ${header.cells.length} (is there a "|" inside a cell?)`);
      return;
    }
    const col = (name) => header.cells.findIndex((c) => c === name);
    const mo = cells[col("m/o")] ?? "";
    const ph = cells[col("ph")] ?? "";
    const refIdx = Math.max(col("covers"), col("traces"));
    const refs = refIdx >= 0 ? cells[refIdx].split(",").map((s) => plain(s)).filter((s) => s && s !== "—" && s !== "-") : [];
    if (col("m/o") < 0 || col("ph") < 0) err(`${file}:${i + 1} ${first}: table needs "M/O" and "Ph" columns`);
    if (!["M", "O"].includes(mo)) err(`${file}:${i + 1} ${first}: M/O must be M or O, got "${mo}"`);
    if (!["0", "1", "2", "3"].includes(ph)) err(`${file}:${i + 1} ${first}: Ph must be 0-3, got "${ph}"`);
    reqs.push({ id: first, source, file, line: i + 1, category: heading, requirement: plain(cells[1]), mo, phase: ph, refs });
  });
  return { reqs, decisions };
}

// ---------- CSV ----------

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') q = false;
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || r[0] !== "");
}

const csvCell = (v) => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n";

// ---------- load ----------

const all = [];
const decisions = new Set();
for (const d of DOCS) {
  const parsed = parseDoc(d);
  all.push(...parsed.reqs);
  parsed.decisions.forEach((x) => decisions.add(x));
}

const byId = new Map();
for (const r of all) {
  if (byId.has(r.id)) {
    const o = byId.get(r.id);
    err(`Duplicate ID ${r.id}: ${o.file}:${o.line} and ${r.file}:${r.line}`);
  } else byId.set(r.id, r);
}

for (const r of all) {
  for (const ref of r.refs) {
    if (ID_RE.test(ref)) {
      if (!byId.has(ref)) err(`${r.file}:${r.line} ${r.id}: references unknown ID ${ref}`);
    } else if (DECISION_RE.test(ref)) {
      if (!decisions.has(ref)) err(`${r.file}:${r.line} ${r.id}: references unknown decision ${ref}`);
    } else err(`${r.file}:${r.line} ${r.id}: "${ref}" is not a requirement or decision ID`);
  }
}

const statusPath = path.join(ROOT, STATUS_FILE);
let statusRows = [];
if (fs.existsSync(statusPath)) {
  const parsed = parseCsv(fs.readFileSync(statusPath, "utf8"));
  const head = parsed.shift() ?? [];
  if (head.join(",") !== STATUS_COLUMNS.join(",")) err(`${STATUS_FILE}: header must be ${STATUS_COLUMNS.join(",")}`);
  statusRows = parsed.map((r, i) => ({ line: i + 2, id: r[0] ?? "", status: r[1] ?? "", evidence: r[2] ?? "", verification: r[3] ?? "", notes: r[4] ?? "", width: r.length }));
} else if (!INIT) err(`${STATUS_FILE} is missing (run with --init to create it)`);

if (INIT) {
  const have = new Set(statusRows.map((s) => s.id));
  const add = all.filter((r) => !have.has(r.id)).map((r) => [r.id, "Not built", "", "", ""]);
  const rows = [STATUS_COLUMNS, ...statusRows.map((s) => [s.id, s.status, s.evidence, s.verification, s.notes]), ...add];
  fs.mkdirSync(path.dirname(statusPath), { recursive: true });
  fs.writeFileSync(statusPath, toCsv(rows));
  console.log(`status.csv: added ${add.length} rows`);
  process.exit(0);
}

const status = new Map();
const fileCache = new Map();
const fileText = (rel) => {
  if (!fileCache.has(rel)) {
    const p = path.join(ROOT, rel);
    fileCache.set(rel, fs.existsSync(p) && fs.statSync(p).isFile() ? fs.readFileSync(p, "utf8") : null);
  }
  return fileCache.get(rel);
};

for (const s of statusRows) {
  const where = `${STATUS_FILE}:${s.line} ${s.id}`;
  if (s.width !== STATUS_COLUMNS.length) err(`${where}: expected ${STATUS_COLUMNS.length} columns, got ${s.width}`);
  if (status.has(s.id)) err(`${where}: duplicate status row`);
  status.set(s.id, s);
  if (!byId.has(s.id)) err(`${where}: no such requirement in the PRD or TD`);
  if (!STATUSES.includes(s.status)) err(`${where}: unknown status "${s.status}" (use ${STATUSES.join(", ")})`);
  if (NEEDS_EVIDENCE.has(s.status) && !s.evidence.trim()) err(`${where}: status ${s.status} needs evidence (path#needle)`);
  for (const ev of s.evidence.split(";").map((x) => x.trim()).filter(Boolean)) {
    const hash = ev.indexOf("#");
    const rel = hash >= 0 ? ev.slice(0, hash) : ev;
    const needle = hash >= 0 ? ev.slice(hash + 1) : "";
    const text = fileText(rel);
    if (text === null) err(`${where}: evidence file not found: ${rel}`);
    else if (needle && !text.includes(needle)) err(`${where}: "${needle}" not found in ${rel}`);
  }
}
for (const r of all) if (!status.has(r.id)) err(`${r.id} (${r.file}:${r.line}) has no row in ${STATUS_FILE}`);

// ---------- outputs ----------

const rtmRows = [["id", "source", "category", "requirement", "mo", "phase", "status", "evidence", "verification", "notes"]];
for (const r of all) {
  const s = status.get(r.id) ?? { status: "", evidence: "", verification: "", notes: "" };
  rtmRows.push([r.id, r.source, r.category, r.requirement, r.mo, r.phase, s.status, s.evidence, s.verification, s.notes]);
}
const rtmCsv = toCsv(rtmRows);

const st = (r) => status.get(r.id)?.status ?? "";
function crossTab(groups, label) {
  const keys = [...new Set(all.map(groups))];
  const out = [`| ${label} | ${STATUSES.join(" | ")} | Total |`, `|---|${STATUSES.map(() => "---:").join("|")}|---:|`];
  const totals = STATUSES.map(() => 0);
  for (const k of keys) {
    const rows = all.filter((r) => groups(r) === k);
    const counts = STATUSES.map((s) => rows.filter((r) => st(r) === s).length);
    counts.forEach((c, i) => (totals[i] += c));
    out.push(`| ${k} | ${counts.join(" | ")} | ${rows.length} |`);
  }
  out.push(`| **Total** | ${totals.map((t) => `**${t}**`).join(" | ")} | **${all.length}** |`);
  return out.join("\n");
}
const areaOf = (r) => r.id.replace(/-\d{3}$/, "");
const phaseName = { 0: "0 Validation", 1: "1 MVP", 2: "2 Depth", 3: "3 Scale" };
const esc = (t) => t.replace(/\|/g, "/");
const gaps = all.filter((r) => r.mo === "M" && r.phase === "1" && st(r) !== "Built" && st(r) !== "Doc");
const mP1 = all.filter((r) => r.mo === "M" && r.phase === "1");
const mP1Done = mP1.filter((r) => st(r) === "Built" || st(r) === "Doc").length;

const md = [
  "# Requirements traceability matrix",
  "",
  "Generated by `npm run req:check` from [PRD.md](../PRD.md), [TECHNICAL_DESIGN.md](../TECHNICAL_DESIGN.md) and [status.csv](./status.csv). Do not edit by hand.",
  "",
  `**${all.length} requirements.** Mandatory Phase-1 items done (Built or Doc): **${mP1Done} of ${mP1.length}**. The full matrix with evidence is in [RTM.csv](./RTM.csv).`,
  "",
  "Status meanings: **Built** works as specified · **Partial** some of it works · **Simulated** the flow works against a stand-in (demo provider, simulated render) · **Untested** code exists but has not run against the real service · **Not built** · **Doc** met by a document or process.",
  "",
  "## By document",
  "",
  crossTab((r) => r.source, "Document"),
  "",
  "## By phase",
  "",
  crossTab((r) => phaseName[r.phase], "Phase"),
  "",
  "## By area",
  "",
  crossTab(areaOf, "Area"),
  "",
  `## Mandatory Phase-1 requirements not yet Built (${gaps.length})`,
  "",
  "| ID | Status | Requirement | Notes |",
  "|---|---|---|---|",
  ...gaps.map((r) => `| ${r.id} | ${st(r)} | ${esc(r.requirement)} | ${esc(status.get(r.id)?.notes ?? "")} |`),
  "",
].join("\n");

function compareOrWrite(rel, content) {
  const p = path.join(ROOT, rel);
  const current = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
  if (CHECK_ONLY) {
    if (current !== content) err(`${rel} is out of date: run npm run req:check`);
  } else if (current !== content) {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
    console.log(`wrote ${rel}`);
  }
}

if (!errors.length) {
  compareOrWrite(RTM_CSV, rtmCsv);
  compareOrWrite(RTM_MD, md);
}

const counts = STATUSES.map((s) => `${s} ${all.filter((r) => st(r) === s).length}`).join(" · ");
console.log(`${all.length} requirements (PRD ${all.filter((r) => r.source === "PRD").length}, TD ${all.filter((r) => r.source === "TD").length}) · ${counts}`);
console.log(`Mandatory Phase-1 done: ${mP1Done}/${mP1.length}`);
if (errors.length) {
  console.error(`\n${errors.length} error(s):`);
  for (const e of errors.slice(0, 200)) console.error(`  - ${e}`);
  if (errors.length > 200) console.error(`  … and ${errors.length - 200} more`);
  process.exit(1);
}
console.log("req:check passed");
