/*
 * Gift-draw prompts (/draw): "ขึ้นต้นอะไรก็ได้ แต่ให้ลงท้ายด้วย…".
 * A standalone page: it shares the database file and the owner check with the app, nothing else.
 */

export type PromptKind = "vowel" | "final";

export type DrawPrompt = {
  id: number;
  kind: PromptKind;
  /** Reads on from "ลงท้ายด้วย", e.g. "สระอา" or "แม่กก". */
  label: string;
  /** Which letters count, for final-consonant groups. */
  letters: string | null;
  enabled: boolean;
  /** How many names currently hold it. */
  used: number;
};

/** What one name got. A copy, so editing a prompt later doesn't change what people already drew. */
export type DrawResult = {
  kind: PromptKind;
  label: string;
  letters: string | null;
  drawn_at: string;
};

/** Owner only: results must not reach the public page. */
export type DrawName = { id: number; name: string; result: DrawResult | null };

/** What the public page gets: names that can still draw. */
export type WaitingName = { id: number; name: string };

export const DRAW_NAME_MAX = 40;
export const DRAW_LABEL_MAX = 40;

const vowel = (label: string) => ({ kind: "vowel" as const, label, letters: null });
const final = (label: string, letters: string) => ({ kind: "final" as const, label, letters });

/** Filled in once, the first time the table is empty; after that the owner's edits win. */
export const DEFAULT_PROMPTS: Pick<DrawPrompt, "kind" | "label" | "letters">[] = [
  vowel("สระอา"),
  vowel("สระอี"),
  vowel("สระอือ"),
  vowel("สระอู"),
  vowel("สระแอ"),
  vowel("สระโอ"),
  vowel("สระออ"),
  vowel("สระเออ"),
  vowel("สระเอือ"),
  vowel("สระอัว"),
  vowel("สระไอ / ใอ"),
  vowel("สระเอา"),
  vowel("สระอำ"),
  vowel("สระอะ"),
  vowel("สระอิ"),
  vowel("สระอุ"),
  vowel("สระเอ"),
  vowel("สระเอีย"),
  vowel("สระแอะ"),
  vowel("สระโอะ"),
  final("แม่กก", "ก ข ค ฆ"),
  final("แม่กง", "ง"),
  final("แม่กน", "น ณ ญ ร ล ฬ"),
  final("แม่กม", "ม"),
  final("แม่กด", "ด ต จ ช ซ ฎ ฏ ฐ ฑ ฒ ถ ท ธ ศ ษ ส"),
  final("แม่กบ", "บ ป พ ฟ ภ"),
  final("แม่เกย", "ย"),
  final("แม่เกอว", "ว"),
];

/** Fixed time zone, so the server (UTC in Docker) and the browser render the same text. */
export const drawnAt = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok",
  });
