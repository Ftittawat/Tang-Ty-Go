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
  examples: string;
  enabled: boolean;
  /** How many names currently hold it. */
  used: number;
};

/** What one name got. A copy, so editing a prompt later doesn't change what people already drew. */
export type DrawResult = {
  kind: PromptKind;
  label: string;
  letters: string | null;
  examples: string;
  drawn_at: string;
};

export type DrawName = { id: number; name: string; result: DrawResult | null };

export const DRAW_NAME_MAX = 40;
export const DRAW_LABEL_MAX = 40;
export const DRAW_EXAMPLES_MAX = 120;

const vowel = (label: string, examples: string) => ({ kind: "vowel" as const, label, letters: null, examples });
const final = (label: string, letters: string, examples: string) => ({ kind: "final" as const, label, letters, examples });

/** Filled in once, the first time the table is empty; after that the owner's edits win. */
export const DEFAULT_PROMPTS: Pick<DrawPrompt, "kind" | "label" | "letters" | "examples">[] = [
  vowel("สระอา", "ตุ๊กตา, นาฬิกา"),
  vowel("สระอี", "เก้าอี้, สมุดระบายสี"),
  vowel("สระอือ", "หนังสือ, ถุงมือ"),
  vowel("สระอู", "ต่างหู, สบู่"),
  vowel("สระแอ", "กาแฟ, ตุ๊กตาแคร์แบร์"),
  vowel("สระโอ", "เลโก้, โยโย่"),
  vowel("สระออ", "หม้อ, หมอนรองคอ"),
  vowel("สระเออ", "โปสเตอร์, สติกเกอร์"),
  vowel("สระเอือ", "เสื้อ, ตุ๊กตาเสือ"),
  vowel("สระอัว", "ถั่ว, ตุ๊กตาวัว"),
  vowel("สระไอ / ใอ", "ดอกไม้, โคมไฟ"),
  vowel("สระเอา", "กระเป๋า, รองเท้า"),
  vowel("สระอำ", "แก้วน้ำ, กระบอกน้ำ"),
  vowel("สระอะ", "กระทะ, หนังสือธรรมะ"),
  vowel("สระอิ", "โมจิ, กะทิ"),
  vowel("สระอุ", "ไดฟุกุ, หนังสือซูโดกุ"),
  vowel("สระเอ", "สเปรย์, แก้วลาเต้"),
  vowel("สระเอีย", "เบียร์, เสื้อเชียร์"),
  vowel("สระแอะ", "ตุ๊กตาแกะ, ตุ๊กตาแพะ"),
  vowel("สระโอะ", "โต๊ะ, ผ้าปูโต๊ะ"),
  final("แม่กก", "ก ข ค ฆ", "หมวก, กระบอก, ลิปสติก"),
  final("แม่กง", "ง", "กล้อง, กางเกง, กระถาง"),
  final("แม่กน", "น ณ ญ ร ล ฬ", "หมอน, แว่น, เทียน, ฟุตบอล"),
  final("แม่กม", "ม", "ร่ม, น้ำหอม, ครีม"),
  final("แม่กด", "ด ต จ ช ซ ฎ ฏ ฐ ฑ ฒ ถ ท ธ ศ ษ ส", "ขวด, เสื้อยืด, กระดาษ, ช็อกโกแลต"),
  final("แม่กบ", "บ ป พ ฟ ภ", "ตะเกียบ, กรอบรูป, เก้าอี้พับ"),
  final("แม่เกย", "ย", "สร้อย, ไฟฉาย, ถ้วย"),
  final("แม่เกอว", "ว", "แก้ว, ข้าว, ตุ๊กตาแมว"),
];

/** Fixed time zone, so the server (UTC in Docker) and the browser render the same text. */
export const drawnAt = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok",
  });
