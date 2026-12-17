"use server";

import { revalidatePath } from "next/cache";
import { globalFeatures } from "@/lib/back-office-store";
import * as store from "@/lib/bingo-store";
import { MAINTENANCE_MESSAGE } from "@/lib/features";
import { getViewer, requireOwner } from "@/lib/viewer";

const refresh = () => {
  revalidatePath("/bingo");
  revalidatePath("/back-office/bingo");
};

/** Public on purpose: works without signing in. Returns an error message, or null when a number was drawn. */
export async function drawBingo(): Promise<string | null> {
  if (globalFeatures().maintenance && !(await getViewer())?.isSystemAdmin) return MAINTENANCE_MESSAGE;
  const ok = store.drawBingo();
  refresh();
  return ok ? null : "สุ่มครบทุกเลขแล้ว รอแอดมินรีเซ็ตก่อนนะ";
}

/** Owner only. */
export async function resetBingo() {
  await requireOwner();
  store.resetBingo();
  refresh();
}
