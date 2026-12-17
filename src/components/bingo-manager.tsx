"use client";

import { useState } from "react";
import { resetBingo } from "@/app/bingo-actions";
import { Confirm } from "@/components/confirm";
import { Modal } from "@/components/modal";
import { dangerBtn, surfaceCls } from "@/components/ui";
import { BINGO_MAX, type BingoDraw } from "@/lib/bingo";
import { drawnAt } from "@/lib/draw";

export function BingoManager({ draws }: { draws: BingoDraw[] }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-semibold text-slate-600">ประวัติ · สุ่มแล้ว {draws.length} จาก {BINGO_MAX} เลข</h2>
        <button disabled={draws.length === 0} onClick={() => setConfirming(true)} className={`${dangerBtn} px-2.5 py-1.5 text-xs`}>
          รีเซ็ตเกม
        </button>
      </div>
      {draws.length === 0 ? (
        <p className={`${surfaceCls} px-4 py-10 text-center text-sm text-slate-500`}>ยังไม่มีเลขที่สุ่ม เปิดหน้า /bingo แล้วกดสุ่มได้เลย</p>
      ) : (
        <ol className={`${surfaceCls} divide-y divide-black/[0.05] px-5`}>
          {draws.map((d) => (
            <li key={d.number} className="flex items-center gap-4 py-3">
              <span className="w-9 shrink-0 text-center text-xl font-bold text-sky-700 tabular-nums">{d.number}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm wrap-break-word">{d.question}</p>
                <p className="text-xs text-slate-500">{drawnAt(d.drawn_at)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {confirming && (
        <Modal title="รีเซ็ตเกม" onClose={() => setConfirming(false)} size="max-w-md">
          <Confirm label="รีเซ็ตเกม" onConfirm={resetBingo}>
            ประวัติทั้ง {draws.length} เลขจะถูกลบและกู้คืนไม่ได้ ทุกเลขและทุกคำถามจะกลับมาสุ่มได้ใหม่
          </Confirm>
        </Modal>
      )}
    </section>
  );
}
