"use client";

import { useOptimistic, useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  addDrawNames, deleteDrawName, resetDraw, resetDrawName, saveDrawPrompt, setDrawPromptEnabled,
} from "@/app/draw-actions";
import { Switch } from "@/components/back-office";
import { PencilIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { Modal, useModalClose } from "@/components/modal";
import { Avatar, dangerBtn, ghostBtn, inputCls, labelCls, primaryBtn, surfaceCls } from "@/components/ui";
import { DRAW_EXAMPLES_MAX, DRAW_LABEL_MAX, drawnAt, type DrawName, type DrawPrompt } from "@/lib/draw";

const smallBtn = "px-2.5 py-1.5 text-xs";

function AddNames() {
  const [raw, setRaw] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await addDrawNames(raw);
      if ("error" in res) return setMessage({ ok: false, text: res.error });
      setRaw("");
      setMessage({ ok: true, text: `เพิ่มแล้ว ${res.added} ชื่อ${res.skipped ? ` ข้ามชื่อซ้ำ ${res.skipped} ชื่อ` : ""}` });
    });
  };

  return (
    <form onSubmit={submit} className={`${surfaceCls} space-y-3 p-5`}>
      <div>
        <label htmlFor="draw-names" className={labelCls}>เพิ่มชื่อ (บรรทัดละ 1 ชื่อ หรือคั่นด้วยจุลภาค)</label>
        <textarea id="draw-names" value={raw} onChange={(e) => setRaw(e.target.value)} rows={3} className={`${inputCls} resize-y`} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p role="status" className={`text-sm ${message?.ok ? "text-[#248a3d]" : "text-rose-600"}`}>{message?.text}</p>
        <button disabled={pending || !raw.trim()} className={`${primaryBtn} shrink-0`}>
          <PlusIcon className="size-4" />{pending ? "กำลังเพิ่ม…" : "เพิ่มชื่อ"}
        </button>
      </div>
    </form>
  );
}

function Confirm({ children, label, onConfirm }: { children: ReactNode; label: string; onConfirm: () => Promise<void> }) {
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

function PromptForm({ prompt }: { prompt: DrawPrompt }) {
  const close = useModalClose();
  const [label, setLabel] = useState(prompt.label);
  const [examples, setExamples] = useState(prompt.examples);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      const err = await saveDrawPrompt(prompt.id, label, examples);
      setError(err);
      if (!err) close();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4 px-5 py-4">
      <div>
        <label htmlFor="prompt-label" className={labelCls}>ลงท้ายด้วย</label>
        <input id="prompt-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={DRAW_LABEL_MAX} autoFocus className={inputCls} />
      </div>
      <div>
        <label htmlFor="prompt-examples" className={labelCls}>ตัวอย่าง (ไม่บังคับ)</label>
        <input id="prompt-examples" value={examples} onChange={(e) => setExamples(e.target.value)} maxLength={DRAW_EXAMPLES_MAX} className={inputCls} />
      </div>
      {prompt.used > 0 && <p className="text-xs text-slate-500">คนที่สุ่มได้ข้อนี้ไปแล้วจะยังเห็นข้อความเดิม</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={close} className={ghostBtn}>ยกเลิก</button>
        <button disabled={pending} className={primaryBtn}>{pending ? "กำลังบันทึก…" : "บันทึก"}</button>
      </div>
    </form>
  );
}

function PromptRow({ prompt, onEdit }: { prompt: DrawPrompt; onEdit: () => void }) {
  const [enabled, setEnabled] = useOptimistic(prompt.enabled);
  const [pending, start] = useTransition();
  return (
    <li className="flex items-center gap-3 py-3">
      <div className={`min-w-0 flex-1 ${enabled ? "" : "opacity-50"}`}>
        <p className="font-medium">
          {prompt.label}
          {prompt.used > 0 && <span className="ml-2 text-xs font-normal text-slate-500">ถูกสุ่มแล้ว {prompt.used} คน</span>}
        </p>
        {prompt.examples && <p className="text-sm text-slate-500">{prompt.examples}</p>}
      </div>
      <button onClick={onEdit} aria-label={`แก้ไข ${prompt.label}`} className={`${ghostBtn} ${smallBtn}`}>
        <PencilIcon className="size-3.5" />แก้ไข
      </button>
      <Switch
        on={enabled}
        disabled={pending}
        label={`ใช้โจทย์ ${prompt.label}`}
        onChange={(next) => start(async () => { setEnabled(next); await setDrawPromptEnabled(prompt.id, next); })}
      />
    </li>
  );
}

type Dialog = { kind: "resetAll" } | { kind: "reset" | "delete"; name: DrawName } | { kind: "edit"; prompt: DrawPrompt };

export function DrawManager({ names, prompts }: { names: DrawName[]; prompts: DrawPrompt[] }) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const drawn = names.filter((n) => n.result).length;
  const enabled = prompts.filter((p) => p.enabled).length;

  return (
    <>
      <AddNames />

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-sm font-semibold text-slate-600">รายชื่อและประวัติ · สุ่มแล้ว {drawn} จาก {names.length} คน</h2>
          <button disabled={drawn === 0} onClick={() => setDialog({ kind: "resetAll" })} className={`${dangerBtn} ${smallBtn}`}>
            รีเซ็ตทั้งหมด
          </button>
        </div>
        {names.length > enabled && enabled > 0 && (
          <p className="px-1 text-xs text-[#c93400]">มี {names.length} ชื่อ แต่เปิดโจทย์ไว้ {enabled} ข้อ บางคนจะได้โจทย์ซ้ำกัน</p>
        )}
        {names.length === 0 ? (
          <p className={`${surfaceCls} px-4 py-10 text-center text-sm text-slate-500`}>ยังไม่มีรายชื่อ เพิ่มชื่อด้านบนก่อน แล้วค่อยส่งลิงก์ /draw ให้ทุกคน</p>
        ) : (
          <ul className={`${surfaceCls} divide-y divide-black/[0.05] px-5`}>
            {names.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <Avatar name={n.name} className="size-9 text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{n.name}</p>
                  <p className="text-sm text-slate-500">
                    {n.result ? (
                      <><span className="font-medium text-sky-700">{n.result.label}</span> · {drawnAt(n.result.drawn_at)}</>
                    ) : "ยังไม่ได้สุ่ม"}
                  </p>
                </div>
                {n.result && (
                  <button onClick={() => setDialog({ kind: "reset", name: n })} aria-label={`รีเซ็ต ${n.name}`} className={`${ghostBtn} ${smallBtn}`}>
                    รีเซ็ต
                  </button>
                )}
                <button onClick={() => setDialog({ kind: "delete", name: n })} aria-label={`ลบ ${n.name}`} className={`${dangerBtn} ${smallBtn}`}>
                  <TrashIcon className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(["vowel", "final"] as const).map((kind) => (
        <section key={kind} className="space-y-2">
          <h2 className="px-1 text-sm font-semibold text-slate-600">{kind === "vowel" ? "โจทย์: ลงท้ายด้วยสระ" : "โจทย์: ลงท้ายด้วยเสียงตัวสะกด"}</h2>
          <ul className={`${surfaceCls} divide-y divide-black/[0.05] px-5`}>
            {prompts.filter((p) => p.kind === kind).map((p) => (
              <PromptRow key={p.id} prompt={p} onEdit={() => setDialog({ kind: "edit", prompt: p })} />
            ))}
          </ul>
        </section>
      ))}

      {dialog?.kind === "resetAll" && (
        <Modal title="รีเซ็ตทั้งหมด" onClose={close} size="max-w-md">
          <Confirm label="รีเซ็ตทั้งหมด" onConfirm={resetDraw}>
            ผลของทั้ง {drawn} คนจะถูกลบและกู้คืนไม่ได้ ทุกคนจะสุ่มใหม่ได้ ส่วนรายชื่อและโจทย์ยังอยู่ครบ
          </Confirm>
        </Modal>
      )}
      {dialog?.kind === "reset" && (
        <Modal title={`รีเซ็ต ${dialog.name.name}`} onClose={close} size="max-w-md">
          <Confirm label="รีเซ็ต" onConfirm={() => resetDrawName(dialog.name.id)}>
            ผลเดิม ({dialog.name.result?.label}) จะถูกลบ แล้ว {dialog.name.name} จะสุ่มใหม่ได้อีก 1 ครั้ง
          </Confirm>
        </Modal>
      )}
      {dialog?.kind === "delete" && (
        <Modal title={`ลบ ${dialog.name.name}`} onClose={close} size="max-w-md">
          <Confirm label="ลบชื่อ" onConfirm={() => deleteDrawName(dialog.name.id)}>
            {dialog.name.name} จะหายจากรายชื่อ{dialog.name.result && " พร้อมผลที่สุ่มไปแล้ว"} และกู้คืนไม่ได้
          </Confirm>
        </Modal>
      )}
      {dialog?.kind === "edit" && (
        <Modal title="แก้ไขโจทย์" onClose={close} size="max-w-md">
          <PromptForm prompt={dialog.prompt} />
        </Modal>
      )}
    </>
  );
}
