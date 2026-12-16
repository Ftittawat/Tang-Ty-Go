import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/app-nav";
import { DrawManager } from "@/components/draw-manager";
import { listNames, listPrompts } from "@/lib/draw-store";
import { ownerPage } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "จับสลาก · หลังบ้าน · Tang-Ty Go" };

/** Owner only: names, results and prompts of the public /draw page. */
export default async function DrawAdminPage() {
  await ownerPage();
  return (
    <>
      <PageTitle
        title="จับสลาก"
        subtitle={
          <>
            รายชื่อและโจทย์ของหน้า{" "}
            <Link href="/draw" target="_blank" className="font-medium text-sky-600 hover:underline">/draw</Link>
            {" "}ใครมีลิงก์ก็เข้าได้โดยไม่ต้อง login
          </>
        }
      />
      <DrawManager names={listNames()} prompts={listPrompts()} />
    </>
  );
}
