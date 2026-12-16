"use server";

import { revalidatePath } from "next/cache";
import { globalFeatures } from "@/lib/back-office-store";
import { DRAW_EXAMPLES_MAX, DRAW_LABEL_MAX, DRAW_NAME_MAX, type DrawResult } from "@/lib/draw";
import * as store from "@/lib/draw-store";
import { MAINTENANCE_MESSAGE } from "@/lib/features";
import { getViewer, requireOwner } from "@/lib/viewer";

const refresh = () => {
  revalidatePath("/draw");
  revalidatePath("/back-office/draw");
};

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

const DRAW_ERRORS = {
  unknown: "ไม่พบชื่อนี้ อาจถูกลบไปแล้ว",
  already: "ชื่อนี้สุ่มไปแล้ว ดูผลได้ในประวัติ",
  empty: "ยังไม่มีโจทย์ให้สุ่ม บอกแอดมินเปิดโจทย์ก่อนนะ",
};

/** Public on purpose: the only action here that works without signing in. */
export async function drawPrompt(nameId: number): Promise<{ result: DrawResult } | { error: string }> {
  if (globalFeatures().maintenance && !(await getViewer())?.isSystemAdmin) return { error: MAINTENANCE_MESSAGE };
  if (!Number.isSafeInteger(nameId)) return { error: DRAW_ERRORS.unknown };
  const result = store.draw(nameId);
  refresh();
  return typeof result === "string" ? { error: DRAW_ERRORS[result] } : { result };
}

// ---------- owner only ----------

/** One name per line (or separated by commas). */
export async function addDrawNames(raw: string): Promise<{ error: string } | { added: number; skipped: number }> {
  await requireOwner();
  const names = String(raw ?? "").split(/[\n,]/).map(clean).filter(Boolean);
  if (names.length === 0) return { error: "ใส่ชื่ออย่างน้อย 1 ชื่อนะ" };
  const long = names.find((n) => n.length > DRAW_NAME_MAX);
  if (long) return { error: `ชื่อ “${long.slice(0, 20)}…” ยาวเกิน ${DRAW_NAME_MAX} ตัวอักษร` };
  const added = store.addNames(names);
  refresh();
  return { added, skipped: names.length - added };
}

export async function deleteDrawName(id: number) {
  await requireOwner();
  store.deleteName(Number(id));
  refresh();
}

export async function resetDrawName(id: number) {
  await requireOwner();
  store.resetName(Number(id));
  refresh();
}

export async function resetDraw() {
  await requireOwner();
  store.resetAll();
  refresh();
}

export async function setDrawPromptEnabled(id: number, enabled: boolean) {
  await requireOwner();
  store.setPromptEnabled(Number(id), !!enabled);
  refresh();
}

export async function saveDrawPrompt(id: number, rawLabel: string, rawExamples: string): Promise<string | null> {
  await requireOwner();
  const label = clean(rawLabel);
  const examples = clean(rawExamples);
  if (!label) return "ใส่โจทย์ด้วยนะ";
  if (label.length > DRAW_LABEL_MAX) return `โจทย์ยาวเกิน ${DRAW_LABEL_MAX} ตัวอักษร`;
  if (examples.length > DRAW_EXAMPLES_MAX) return `ตัวอย่างยาวเกิน ${DRAW_EXAMPLES_MAX} ตัวอักษร`;
  if (!store.updatePrompt(Number(id), label, examples)) return "ไม่พบโจทย์นี้";
  refresh();
  return null;
}
