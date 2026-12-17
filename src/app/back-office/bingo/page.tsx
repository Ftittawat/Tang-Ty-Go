import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/app-nav";
import { BingoManager } from "@/components/bingo-manager";
import { listBingoDraws } from "@/lib/bingo-store";
import { ownerPage } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "บิงโก · หลังบ้าน · Tang-Ty Go" };

/** Owner only: what the public /bingo page has drawn, and the reset for a new game. */
export default async function BingoAdminPage() {
  await ownerPage();
  return (
    <>
      <PageTitle
        title="บิงโก"
        subtitle={
          <>
            เลขและคำถามของหน้า{" "}
            <Link href="/bingo" target="_blank" className="font-medium text-sky-600 hover:underline">/bingo</Link>
            {" "}ใครมีลิงก์ก็เข้าและกดสุ่มได้โดยไม่ต้อง login
          </>
        }
      />
      <BingoManager draws={listBingoDraws()} />
    </>
  );
}
