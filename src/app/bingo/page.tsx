import type { Metadata } from "next";
import { BingoMachine } from "@/components/bingo-machine";
import { listBingoDraws } from "@/lib/bingo-store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "สุ่มเลขบิงโก",
  description: "สุ่มเลข 1–99 พร้อมคำถาม",
  robots: { index: false },
};

/** Public, no sign-in (see proxy.ts). Nothing in the app links here; the owner shares the URL. */
export default function BingoPage() {
  return (
    <main className="relative min-h-dvh bg-linear-to-b from-[#bcd8ff] via-[#eef2f8] to-[#ffe3b8] p-4 sm:p-6">
      <BingoMachine draws={listBingoDraws()} />
    </main>
  );
}
