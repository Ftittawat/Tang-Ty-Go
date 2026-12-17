"use client";

import { useTransition, type ReactNode } from "react";
import { useModalClose } from "@/components/modal";
import { dangerBtn, ghostBtn } from "@/components/ui";

/** Body of a <Modal> that asks before doing something that can't be undone. */
export function Confirm({ children, label, onConfirm }: { children: ReactNode; label: string; onConfirm: () => Promise<void> }) {
  const close = useModalClose();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4 px-5 py-4">
      <p className="text-sm text-slate-600">{children}</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={close} className={ghostBtn}>ยกเลิก</button>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => { await onConfirm(); close(); })}
          className={`${dangerBtn} bg-[#ff3b30] text-white hover:bg-[#d70015]`}
        >
          {label}
        </button>
      </div>
    </div>
  );
}
