import crypto from "node:crypto";
import type Database from "better-sqlite3";
import { db } from "@/lib/db";
import { DEFAULT_PROMPTS, type DrawName, type DrawPrompt, type DrawResult, type WaitingName } from "@/lib/draw";

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ', 'now')";

let ready: Database.Database | undefined;

/** The app's database, with this page's own tables created (and prompts seeded) on first use. */
function drawDb() {
  const d = db();
  if (ready === d) return d;
  d.transaction(() => {
    d.exec(`
      CREATE TABLE IF NOT EXISTS draw_prompts (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        kind     TEXT NOT NULL,
        label    TEXT NOT NULL,
        letters  TEXT,
        enabled  INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS draw_names (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        name       TEXT NOT NULL UNIQUE COLLATE NOCASE,
        created_at TEXT NOT NULL DEFAULT (${NOW})
      );
      -- name_id is the primary key: the database itself allows one draw per name.
      CREATE TABLE IF NOT EXISTS draw_results (
        name_id   INTEGER PRIMARY KEY REFERENCES draw_names(id) ON DELETE CASCADE,
        prompt_id INTEGER NOT NULL REFERENCES draw_prompts(id),
        kind      TEXT NOT NULL,
        label     TEXT NOT NULL,
        letters   TEXT,
        -- Milliseconds, so the history keeps its order when people draw at the same time.
        drawn_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `);
    // The first version stored example words.
    for (const table of ["draw_prompts", "draw_results"]) {
      if ((d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === "examples")) {
        d.exec(`ALTER TABLE ${table} DROP COLUMN examples`);
      }
    }
    const { n } = d.prepare("SELECT COUNT(*) AS n FROM draw_prompts").get() as { n: number };
    if (n === 0) {
      const ins = d.prepare("INSERT INTO draw_prompts (kind, label, letters) VALUES (@kind, @label, @letters)");
      for (const p of DEFAULT_PROMPTS) ins.run(p);
    }
  }).immediate();
  ready = d;
  return d;
}

// ---------- prompts ----------

export function listPrompts(): DrawPrompt[] {
  const rows = drawDb()
    .prepare(`
      SELECT p.*, (SELECT COUNT(*) FROM draw_results r WHERE r.prompt_id = p.id) AS used
      FROM draw_prompts p ORDER BY p.id
    `)
    .all() as (Omit<DrawPrompt, "enabled"> & { enabled: number })[];
  return rows.map((r) => ({ ...r, enabled: !!r.enabled }));
}

export function setPromptEnabled(id: number, enabled: boolean) {
  drawDb().prepare("UPDATE draw_prompts SET enabled = ? WHERE id = ?").run(enabled ? 1 : 0, id);
}

export function updatePrompt(id: number, label: string) {
  return drawDb().prepare("UPDATE draw_prompts SET label = ? WHERE id = ?").run(label, id).changes > 0;
}

// ---------- names ----------

type NameRow = { id: number; name: string } & { [K in keyof DrawResult]: DrawResult[K] | null };

/** Every name in Thai alphabetical order, with what it drew. */
export function listNames(): DrawName[] {
  const rows = drawDb()
    .prepare(`
      SELECT n.id, n.name, r.kind, r.label, r.letters, r.drawn_at
      FROM draw_names n LEFT JOIN draw_results r ON r.name_id = n.id
    `)
    .all() as NameRow[];
  return rows
    .map(({ id, name, ...r }) => ({ id, name, result: r.drawn_at ? (r as DrawResult) : null }))
    .sort((a, b) => a.name.localeCompare(b.name, "th"));
}

/** For the public page: who can still draw, without anyone's result. */
export function listWaiting(): WaitingName[] {
  return listNames().filter((n) => !n.result).map(({ id, name }) => ({ id, name }));
}

export function hasNames() {
  return !!drawDb().prepare("SELECT 1 FROM draw_names LIMIT 1").get();
}

/** Skips names already on the list (case-insensitive). Returns how many were new. */
export function addNames(names: string[]) {
  const d = drawDb();
  const ins = d.prepare("INSERT OR IGNORE INTO draw_names (name) VALUES (?)");
  return d.transaction(() => names.reduce((n, name) => n + ins.run(name).changes, 0))();
}

/** Their result goes with them. */
export function deleteName(id: number) {
  drawDb().prepare("DELETE FROM draw_names WHERE id = ?").run(id);
}

// ---------- drawing ----------

/**
 * One draw for one name. Picks at random among the enabled prompts held by the fewest names, so
 * nothing repeats until every enabled prompt has been used.
 */
export function draw(nameId: number): DrawResult | "unknown" | "already" | "empty" {
  const d = drawDb();
  return d.transaction(() => {
    if (!d.prepare("SELECT 1 FROM draw_names WHERE id = ?").get(nameId)) return "unknown";
    if (d.prepare("SELECT 1 FROM draw_results WHERE name_id = ?").get(nameId)) return "already";
    const enabled = listPrompts().filter((p) => p.enabled);
    if (enabled.length === 0) return "empty";
    const fewest = Math.min(...enabled.map((p) => p.used));
    const pool = enabled.filter((p) => p.used === fewest);
    const { id, kind, label, letters } = pool[crypto.randomInt(pool.length)];
    return d
      .prepare(`INSERT INTO draw_results (name_id, prompt_id, kind, label, letters) VALUES (?, ?, ?, ?, ?)
                RETURNING kind, label, letters, drawn_at`)
      .get(nameId, id, kind, label, letters) as DrawResult;
  }).immediate();
}

export function resetName(id: number) {
  drawDb().prepare("DELETE FROM draw_results WHERE name_id = ?").run(id);
}

/** Everyone can draw again; names and prompts stay. */
export function resetAll() {
  drawDb().prepare("DELETE FROM draw_results").run();
}
