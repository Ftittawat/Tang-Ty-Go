"use client";

import { useEffect, useState } from "react";
import { drawPrompt } from "@/app/draw-actions";
import { SparklesIcon } from "@/components/icons";
import { Select } from "@/components/select";
import { Avatar, ghostBtn, labelCls, primaryBtn } from "@/components/ui";
import { drawnAt, type DrawName, type DrawResult } from "@/lib/draw";

const ROLL_MS = 2000;
const TICK_MS = 80;

type Phase =
  | { step: "pick" }
  | { step: "rolling"; who: DrawName }
  | { step: "done"; who: DrawName; result: DrawResult };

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

export function DrawMachine({ names, labels }: { names: DrawName[]; labels: string[] }) {
  const [picked, setPicked] = useState("");
  const [phase, setPhase] = useState<Phase>({ step: "pick" });
  const [error, setError] = useState<string | null>(null);

  // The refreshed list arrives before the roll ends; keep the new result out of the history until then.
  const rollingId = phase.step === "rolling" ? phase.who.id : null;
  const history = names
    .flatMap((n) => (n.result && n.id !== rollingId ? [{ ...n, result: n.result }] : []))
    .sort((a, b) => b.result.drawn_at.localeCompare(a.result.drawn_at));
  const waiting = names.filter((n) => !n.result);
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
      setError("เชื่อมต่อไม่ได้ รีเฟรชหน้าแล้วดูในประวัติก่อนว่าสุ่มไปแล้วหรือยัง");
      setPhase({ step: "pick" });
    }
    setPicked("");
  };

  return (
    <div className="space-y-5">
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
          {phase.step === "done" && (
            <div className="mt-3 space-y-1 text-sm text-slate-600">
              {phase.result.letters && <p>ตัวสะกดที่นับ: {phase.result.letters}</p>}
              {phase.result.examples && <p>เช่น {phase.result.examples}</p>}
            </div>
          )}
        </div>

        {phase.step === "done" ? (
          <div className="space-y-4">
            <p className="text-[15px]">
              นี่คือโจทย์ของ <span className="font-semibold">{phase.who.name}</span>
            </p>
            <button type="button" onClick={() => setPhase({ step: "pick" })} className={ghostBtn}>ให้คนต่อไปสุ่ม</button>
          </div>
        ) : names.length === 0 ? (
          <p className="text-sm text-slate-500">ยังไม่มีรายชื่อ รอแอดมินเพิ่มชื่อก่อนนะ</p>
        ) : phase.step === "pick" && waiting.length === 0 ? (
          <p className="text-sm text-slate-500">สุ่มครบทุกคนแล้ว ดูผลได้ในประวัติด้านล่าง</p>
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

      <section className={`${cardCls} p-5 sm:p-6`}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-semibold">ประวัติ</h2>
          {names.length > 0 && <p className="text-sm text-slate-500">สุ่มแล้ว {history.length} จาก {names.length} คน</p>}
        </div>
        {history.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">ยังไม่มีใครสุ่ม</p>
        ) : (
          <ul className="mt-2 divide-y divide-black/[0.06]">
            {history.map((n) => (
              <li key={n.id} className="flex items-center gap-3 py-3">
                <Avatar name={n.name} className="size-9 text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{n.name}</p>
                  <p className="text-xs text-slate-500">{drawnAt(n.result.drawn_at)}</p>
                </div>
                <p className="max-w-[50%] text-right font-semibold wrap-break-word text-sky-700">{n.result.label}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="px-2 text-sm leading-relaxed text-slate-600">
        <h2 className="font-semibold text-slate-800">กติกา</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>ดูที่เสียงของพยางค์สุดท้าย ไม่สนวรรณยุกต์ เช่น “เบียร์” ลงท้ายด้วยสระเอีย</li>
          <li>ได้ “สระ…” พยางค์สุดท้ายต้องไม่มีตัวสะกด ได้ “แม่…” ใช้สระอะไรก็ได้ ขอแค่เสียงตัวสะกดตรงแม่</li>
          <li>อำ ไอ ใอ เอา นับเป็นสระเท่านั้น เช่น “แก้วน้ำ” นับเป็นสระอำ ไม่นับเป็นแม่กม</li>
        </ul>
      </section>
    </div>
  );
}
