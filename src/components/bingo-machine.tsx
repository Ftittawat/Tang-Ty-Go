"use client";

import { useEffect, useState, useTransition } from "react";
import { drawBingo } from "@/app/bingo-actions";
import { SparklesIcon } from "@/components/icons";
import { primaryBtn } from "@/components/ui";
import { BINGO_MAX, type BingoDraw } from "@/lib/bingo";

const ROLL_MS = 1800;
const TICK_MS = 70;

const cardCls = "rounded-4xl bg-white/90 shadow-lift ring-1 ring-black/4";

/** Random numbers while the server picks; the real answer never comes from here. */
function Rolling() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setN(1 + Math.floor(Math.random() * BINGO_MAX)), TICK_MS);
    return () => clearInterval(t);
  }, []);
  return <span aria-hidden className="text-slate-300">{n ?? "…"}</span>;
}

/** Made to be read from across a room: the number and question fill the screen. */
export function BingoMachine({ draws }: { draws: BingoDraw[] }) {
  // The refreshed list can arrive before the roll ends; show the old one until then.
  const [frozen, setFrozen] = useState<BingoDraw[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  const rolling = frozen !== null;
  const shown = frozen ?? draws;
  const current = shown.at(0);
  // While rolling, the last number is no longer on the big screen, so it moves to the history.
  const history = rolling ? shown : shown.slice(1);
  const finished = shown.length >= BINGO_MAX;

  const roll = () => {
    if (rolling || finished) return;
    setError(null);
    setFrozen(draws);
    start(async () => {
      let message: string | null;
      try {
        [message] = await Promise.all([drawBingo(), new Promise((r) => setTimeout(r, ROLL_MS))]);
      } catch {
        message = "เชื่อมต่อไม่ได้ รีเฟรชหน้าเพื่อดูเลขล่าสุดก่อนสุ่มใหม่";
      }
      // In the same transition as the refreshed list, so the old number never flashes back.
      start(() => {
        setError(message);
        setFrozen(null);
      });
    });
  };

  return (
    <div className="mx-auto grid max-w-[1600px] gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className={`${cardCls} flex min-h-[calc(100dvh-9rem)] flex-col items-center p-5 text-center sm:p-8 lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)] lg:min-h-0`}>
        <div className="flex w-full items-baseline justify-between gap-3">
          <h1 className="text-lg font-semibold text-slate-600">สุ่มเลขบิงโก</h1>
          <p className="text-lg text-slate-600 tabular-nums">สุ่มแล้ว {shown.length} / {BINGO_MAX}</p>
        </div>

        <div aria-live="polite" className="flex w-full flex-1 flex-col items-center justify-center gap-4 py-4 sm:gap-6">
          <p className="text-[clamp(9rem,min(34vw,44dvh),30rem)] leading-none font-bold tracking-tight text-sky-700 tabular-nums">
            {rolling ? <Rolling /> : current ? current.number : <span aria-hidden className="text-sky-600/25">?</span>}
          </p>
          <p className="min-h-[2.6em] max-w-5xl text-[clamp(2rem,min(6vw,7dvh),5rem)] leading-[1.3] font-semibold text-balance wrap-break-word">
            {rolling ? <span className="text-slate-400">กำลังสุ่ม…</span> : current ? current.question : <span className="text-slate-400">กดสุ่มเพื่อเริ่มเกม</span>}
          </p>
        </div>

        {error && <p role="alert" className="mb-3 text-base text-rose-600">{error}</p>}
        {finished && !rolling ? (
          <p className="py-3 text-lg text-slate-600">ครบ {BINGO_MAX} เลขแล้ว รอแอดมินรีเซ็ตเพื่อเริ่มเกมใหม่</p>
        ) : (
          <button type="button" onClick={roll} aria-disabled={rolling} className={`${primaryBtn} w-full max-w-md py-4 text-xl aria-disabled:opacity-60`}>
            <SparklesIcon className="size-6" />
            {rolling ? "กำลังสุ่ม…" : "สุ่มเลข"}
          </button>
        )}
      </section>

      <section className={`${cardCls} self-start p-5 sm:p-6`}>
        <h2 className="text-xl font-semibold">ก่อนหน้านี้</h2>
        {history.length === 0 ? (
          <p className="py-6 text-center text-slate-500">ยังไม่มีเลขก่อนหน้านี้</p>
        ) : (
          <ol className="mt-2 divide-y divide-black/[0.06]">
            {history.map((d) => (
              <li key={d.number} className="flex items-center gap-4 py-3">
                <span className="w-14 shrink-0 text-center text-4xl font-bold text-sky-700 tabular-nums">{d.number}</span>
                <span className="min-w-0 text-base leading-snug wrap-break-word">{d.question}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
