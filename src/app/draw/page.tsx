import type { Metadata } from "next";
import { DrawMachine } from "@/components/draw-machine";
import { hasNames, listPrompts, listWaiting } from "@/lib/draw-store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "สุ่มโจทย์จับสลาก",
  description: "ขึ้นต้นอะไรก็ได้ แต่ให้ลงท้ายด้วย…",
  robots: { index: false },
};

/** Public, no sign-in (see proxy.ts). Nothing in the app links here; the owner shares the URL. */
export default function DrawPage() {
  const labels = listPrompts().filter((p) => p.enabled).map((p) => p.label);
  return (
    <main className="relative min-h-dvh overflow-hidden bg-linear-to-b from-[#bcd8ff] via-[#eef2f8] to-[#ffe3b8] px-4 py-8 sm:py-14">
      <span aria-hidden className="pointer-events-none absolute -top-40 left-1/2 size-144 -translate-x-1/2 rounded-full bg-sky-400/30 blur-3xl" />
      <div className="relative mx-auto w-full max-w-xl">
        <DrawMachine waiting={listWaiting()} hasNames={hasNames()} labels={labels} />
      </div>
    </main>
  );
}
