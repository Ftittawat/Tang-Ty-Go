"use client";

import { useEffect, useState } from "react";
import { drawPrompt } from "@/app/draw-actions";
import { DrawRules, DrawRulesDialog } from "@/components/draw-rules";
import { SparklesIcon } from "@/components/icons";
import { Select } from "@/components/select";
import { ghostBtn, labelCls, primaryBtn } from "@/components/ui";
import type { DrawResult, WaitingName } from "@/lib/draw";

const ROLL_MS = 2000;
const TICK_MS = 80;

type Phase =
  | { step: "pick" }
  | { step: "rolling"; who: WaitingName }
  | { step: "done"; who: WaitingName; result: DrawResult };

// No backdrop-blur: it would become the containing block of Select's position: fixed list and misplace it.
const cardCls = "rounded-4xl bg-white/90 shadow-lift ring-1 ring-black/4";

/** Flicks through the prompts while the server picks; the real answer never comes from here. */
function Rolling({ labels }: { labels: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => n + 1), TICK_MS);
    return () => clearInterval(t);
  }, []);
  return <span aria-hidden className="text-slate-400">{labels[i % labels.length]}</span>;
}

export function DrawMachine({ waiting, hasNames, labels }: { waiting: WaitingName[]; hasNames: boolean; labels: string[] }) {
  const [picked, setPicked] = useState("");
  const [phase, setPhase] = useState<Phase>({ step: "pick" });
  const [error, setError] = useState<string | null>(null);

  const who = waiting.find((n) => String(n.id) === picked);

  const roll = async () => {
    if (!who || phase.step === "rolling") return;
    setError(null);
    setPhase({ step: "rolling", who });
    try {
      const [res] = await Promise.all([drawPrompt(who.id), new Promise((r) => setTimeout(r, ROLL_MS))]);
      if ("error" in res) {
        setError(res.error);
        setPhase({ step: "pick" });
      } else {
        setPhase({ step: "done", who, result: res.result });
      }
    } catch {
      setError("เชื่อมต่อไม่ได้ รีเฟรชหน้าแล้วลองใหม่ ถ้าไม่มีชื่อคุณให้เลือกแล้ว แปลว่าสุ่มไปแล้ว ให้ถามโจทย์จากแอดมิน");
      setPhase({ step: "pick" });
    }
    setPicked("");
  };

  return (
    <div className="space-y-5">
      <DrawRulesDialog />
      <section className={`${cardCls} p-6 text-center sm:p-9`}>
        <h1 className="text-sm font-semibold text-slate-500">สุ่มโจทย์จับสลาก</h1>
        <p className="mt-3 text-lg font-medium text-slate-700 sm:text-xl">
          ขึ้นต้นอะไรก็ได้ แต่ให้ลงท้ายด้วย…
        </p>

        <div aria-live="polite" className="my-6 flex min-h-40 flex-col items-center justify-center rounded-3xl bg-sky-600/[0.06] px-4 py-6">
          <p className="text-5xl leading-tight font-bold sm:text-6xl sm:leading-tight">
            {phase.step === "pick" && <span aria-hidden className="text-sky-600/30">?</span>}
            {phase.step === "rolling" && <Rolling labels={labels} />}
            {phase.step === "done" && <span className="text-sky-700">{phase.result.label}</span>}
          </p>
          {phase.step === "done" && phase.result.letters && (
            <p className="mt-3 text-sm text-slate-600">ตัวสะกดที่นับ: {phase.result.letters}</p>
          )}
        </div>

        {phase.step === "done" ? (
          <div className="space-y-4">
            <div>
              <p className="text-[15px]">
                นี่คือโจทย์ของ <span className="font-semibold">{phase.who.name}</span>
              </p>
              <p className="mt-1 text-sm text-slate-500">แคปหน้าจอเก็บไว้ ปิดหน้านี้แล้วจะกลับมาดูไม่ได้</p>
            </div>
            <button type="button" onClick={() => setPhase({ step: "pick" })} className={ghostBtn}>ให้คนต่อไปสุ่ม</button>
          </div>
        ) : !hasNames ? (
          <p className="text-sm text-slate-500">ยังไม่มีรายชื่อ รอแอดมินเพิ่มชื่อก่อนนะ</p>
        ) : phase.step === "pick" && waiting.length === 0 ? (
          <p className="text-sm text-slate-500">สุ่มครบทุกคนแล้ว</p>
        ) : labels.length === 0 ? (
          <p className="text-sm text-slate-500">ยังไม่มีโจทย์ให้สุ่ม รอแอดมินเปิดโจทย์ก่อนนะ</p>
        ) : (
          <div className="mx-auto max-w-sm space-y-4 text-left">
            <div>
              <label htmlFor="draw-name" className={labelCls}>คุณคือใคร</label>
              <Select
                id="draw-name"
                value={phase.step === "rolling" ? "rolling" : who ? picked : ""}
                onChange={(v) => { setPicked(v); setError(null); }}
                disabled={phase.step === "rolling"}
                options={
                  phase.step === "rolling"
                    ? [{ value: "rolling", label: phase.who.name }]
                    : [{ value: "", label: "เลือกชื่อ" }, ...waiting.map((n) => ({ value: String(n.id), label: n.name }))]
                }
              />
            </div>
            <button
              type="button"
              onClick={roll}
              disabled={!who || phase.step === "rolling"}
              className={`${primaryBtn} w-full py-3 text-base`}
            >
              <SparklesIcon className="size-5" />
              {phase.step === "rolling" ? "กำลังสุ่ม…" : who ? `สุ่มให้ ${who.name}` : "สุ่มโจทย์"}
            </button>
            <p className="text-center text-xs text-slate-500">สุ่มได้ชื่อละ 1 ครั้ง เช็กชื่อให้ถูกก่อนกด</p>
          </div>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
      </section>

      <section className="px-2 text-sm leading-relaxed text-slate-600">
        <h2 className="font-semibold text-slate-800">กติกา</h2>
        <div className="mt-1"><DrawRules /></div>
      </section>
    </div>
  );
}
