import crypto from "node:crypto";
import type Database from "better-sqlite3";
import { BINGO_MAX, type BingoDraw } from "@/lib/bingo";
import questions from "@/lib/bingo-questions.json";
import { db } from "@/lib/db";

let ready: Database.Database | undefined;

/** The app's database, with this page's own table created on first use. */
function bingoDb() {
  const d = db();
  if (ready === d) return d;
  // UNIQUE on both: the database itself refuses a repeated number or question until a reset.
  d.exec(`
    CREATE TABLE IF NOT EXISTS bingo_draws (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      number      INTEGER NOT NULL UNIQUE,
      question_id INTEGER NOT NULL UNIQUE,
      question    TEXT NOT NULL,
      drawn_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )
  `);
  ready = d;
  return d;
}

/** Latest first. */
export function listBingoDraws(): BingoDraw[] {
  return bingoDb().prepare("SELECT number, question, drawn_at FROM bingo_draws ORDER BY id DESC").all() as BingoDraw[];
}

const pickOne = <T>(items: T[]) => items[crypto.randomInt(items.length)];

/** Draws an unused number with an unused question. False when either has run out. */
export function drawBingo(): boolean {
  const d = bingoDb();
  return d.transaction(() => {
    const used = d.prepare("SELECT number, question_id FROM bingo_draws").all() as { number: number; question_id: number }[];
    const usedNumbers = new Set(used.map((r) => r.number));
    const usedQuestions = new Set(used.map((r) => r.question_id));
    const numbers = Array.from({ length: BINGO_MAX }, (_, i) => i + 1).filter((n) => !usedNumbers.has(n));
    const left = questions.filter((q) => !usedQuestions.has(q.id));
    if (numbers.length === 0 || left.length === 0) return false;
    const q = pickOne(left);
    d.prepare("INSERT INTO bingo_draws (number, question_id, question) VALUES (?, ?, ?)").run(pickOne(numbers), q.id, q.question);
    return true;
  }).immediate();
}

/** New game: every number and question can come up again. */
export function resetBingo() {
  bingoDb().prepare("DELETE FROM bingo_draws").run();
}
