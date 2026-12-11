import type { Metadata } from "next";
import { BillList } from "@/components/bill-list";
import { FeatureOff } from "@/components/feature-off";
import { listBills, listTrips } from "@/lib/db";
import { boardPage, getFeatures } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "หารบิล · Tang-Ty Go" };

export default async function BillsPage() {
  const { board } = await boardPage();
  if (!(await getFeatures()).expenses) return <FeatureOff feature="expenses" />;
  const trips = listTrips(board.id);
  return <BillList bills={listBills(board.id, trips)} trips={trips} />;
}
