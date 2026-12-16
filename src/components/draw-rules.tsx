"use client";

import { useEffect, useRef, useState } from "react";
import { primaryBtn } from "@/components/ui";

export function DrawRules() {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      <li>จับสลากของขวัญในงบ 200 บาท</li>
      <li>ซื้อของตามโจทย์ที่ตัวเองสุ่มได้</li>
      <li>ดูที่เสียงของพยางค์สุดท้าย ไม่สนวรรณยุกต์</li>
      <li>ได้ “สระ…” พยางค์สุดท้ายต้องไม่มีตัวสะกด ได้ “แม่…” ใช้สระอะไรก็ได้ ขอแค่เสียงตัวสะกดตรงแม่</li>
      <li>อำ ไอ ใอ เอา นับเป็นสระเท่านั้น ไม่นับเป็นตัวสะกด</li>
    </ul>
  );
}

/**
 * Opens on every visit and only closes through the button, after ticking the box.
 * Not the shared <Modal>: that one closes on ✕, Esc and a click outside.
 */
export function DrawRulesDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const accepted = useRef(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!accepted.current && !ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="draw-rules-title"
      onCancel={(e) => e.preventDefault()}
      // Browsers let a second Esc through even when cancel is prevented.
      onClose={() => { if (!accepted.current) ref.current?.showModal(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[28px] bg-white p-0 text-slate-900 shadow-2xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!checked) return;
          accepted.current = true;
          ref.current?.close();
        }}
        className="flex max-h-[90dvh] flex-col"
      >
        <h2 id="draw-rules-title" className="px-6 pt-6 text-2xl font-bold text-[#d70015]">อ่านก่อน!!!!</h2>
        <div className="min-h-0 overflow-y-auto px-6 py-4 text-[15px] leading-relaxed text-slate-700">
          <DrawRules />
        </div>
        <div className="space-y-4 border-t border-black/[0.06] px-6 py-5">
          <label className="flex cursor-pointer items-start gap-3 text-[15px] font-medium">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-sky-600"
            />
            อ่านแล้วทุกคำ รู้เรื่อง 100% และจะไม่ถามซ้ำอีกแล้ว
          </label>
          <button disabled={!checked} className={`${primaryBtn} w-full py-3 text-base`}>รู้เรื่อง</button>
        </div>
      </form>
    </dialog>
  );
}
