"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { AppHeader, PageTitle } from "@/components/app-nav";
import { BanknoteIcon, CalendarIcon, CheckIcon, ChevronRightIcon, ExclamationIcon, PeopleIcon, PlusIcon } from "@/components/icons";
import { Modal, useModalClose } from "@/components/modal";
import { Select } from "@/components/select";
import { ghostBtn, labelCls, pageCls, pillCls, primaryBtn, surfaceCls } from "@/components/ui";
import { formatBaht, type BillSummary } from "@/lib/expenses";
import { categoryOf, formatDateRange, formatTarget, type Trip } from "@/lib/trips";

const billHref = (tripId: number) => `/trips/${tripId}/expenses`;

function BillStatus({ bill }: { bill: BillSummary }) {
  if (bill.unsplit_count > 0) {
    return (
      <span className={`${pillCls} bg-[#ff9500]/12 text-[#c93400]`}>
        <ExclamationIcon className="size-3.5" />ข้อมูลไม่ครบ {bill.unsplit_count} รายการ
      </span>
    );
  }
  if (bill.pending_count > 0) {
    return <span className={`${pillCls} bg-sky-600/10 text-sky-700`}>รอเคลียร์ {bill.pending_count} คน</span>;
  }
  return (
    <span className={`${pillCls} bg-[#34c759]/12 text-[#248a3d]`}>
      <CheckIcon className="size-3.5" />เคลียร์ครบแล้ว
    </span>
  );
}

/** Bills always belong to a trip, so starting one is just picking the trip. Sits inside <Modal>. */
function StartBillForm({ trips }: { trips: Trip[] }) {
  const close = useModalClose();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tripId, setTripId] = useState(trips[0] ? String(trips[0].id) : "");

  if (trips.length === 0) {
    return (
      <div className="px-5 py-8 text-center">
        <p className="text-sm text-slate-500">ยังไม่มีทริปในบอร์ดนี้ — เพิ่มทริปก่อน แล้วค่อยกลับมาหารบิล</p>
        <Link href="/" className={`${primaryBtn} mt-4`}>ไปที่บอร์ด</Link>
      </div>
    );
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    startTransition(() => router.push(billHref(Number(tripId))));
  };

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-col">
      <div className="overflow-y-auto px-5 py-4">
        <label htmlFor="bill-trip" className={labelCls}>หารบิลของทริปไหน</label>
        <Select
          id="bill-trip"
          name="trip_id"
          value={tripId}
          onChange={setTripId}
          options={trips.map((t) => {
            const dates = formatDateRange(t.start_date, t.end_date);
            return { value: String(t.id), label: `${categoryOf(t.category).emoji} ${t.title}${dates ? ` · ${dates}` : ""}` };
          })}
        />
      </div>
      <footer className="flex justify-end gap-2 border-t border-black/[0.06] px-5 py-3">
        <button type="button" onClick={close} className={ghostBtn}>ยกเลิก</button>
        <button disabled={pending} className={primaryBtn}>{pending ? "กำลังเปิด…" : "ไปหารบิล"}</button>
      </footer>
    </form>
  );
}

export function BillList({ bills, trips }: { bills: BillSummary[]; trips: Trip[] }) {
  const [starting, setStarting] = useState(false);
  const tripById = new Map(trips.map((t) => [t.id, t]));

  return (
    <div className="min-h-screen">
      <AppHeader>
        <button onClick={() => setStarting(true)} className={`${primaryBtn} max-sm:px-2.5`} aria-label="หารบิล">
          <PlusIcon className="size-4" />
          <span className="hidden sm:inline">หารบิล</span>
        </button>
      </AppHeader>

      <main className={`${pageCls} py-6`}>
        <div className="mb-5">
          <PageTitle title="หารบิล" subtitle="ค่าใช้จ่ายของแต่ละทริป ใครจ่ายอะไรไป และใครต้องโอนให้ใคร" />
        </div>

        {bills.length === 0 ? (
          <div className={`${surfaceCls} max-w-2xl px-6 py-12 text-center`}>
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-sky-600/10 text-sky-600">
              <BanknoteIcon className="size-7" />
            </span>
            <p className="mt-3 font-semibold">ยังไม่มีบิล</p>
            <p className="mt-1 text-sm text-slate-500">เลือกทริป แล้วจดบิลที่จ่ายไป ระบบจะคิดให้ว่าใครต้องโอนให้ใคร</p>
            <button onClick={() => setStarting(true)} className={`${primaryBtn} mt-5`}><PlusIcon className="size-4" />หารบิล</button>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {bills.map((b) => {
              const trip = tripById.get(b.trip_id);
              if (!trip) return null;
              const when = formatDateRange(trip.start_date, trip.end_date) ?? formatTarget(trip.target_month, trip.target_year);
              return (
                <li key={b.trip_id}>
                  <Link
                    href={billHref(b.trip_id)}
                    className={`${surfaceCls} group flex h-full flex-col rounded-[22px] p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl" aria-hidden>
                        {categoryOf(trip.category).emoji}
                      </span>
                      <h2 className="min-w-0 flex-1 pt-1.5 text-[15px] font-semibold leading-normal break-words">{trip.title}</h2>
                      <span className="pt-1.5 text-[15px] font-semibold tabular-nums">฿{formatBaht(b.total)}</span>
                      <ChevronRightIcon className="mt-2.5 size-4 shrink-0 text-slate-300 transition group-hover:text-slate-500" />
                    </div>
                    <div className="mt-3 flex flex-col gap-1 text-[13px] text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <CalendarIcon className="size-4 text-slate-400" />
                        {when ?? "ยังไม่กำหนดวัน"}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <PeopleIcon className="size-4 text-slate-400" />
                        {b.people_count} คน<span className="text-slate-400">· {b.expense_count} รายการ</span>
                      </span>
                    </div>
                    <p className="mt-auto pt-3"><BillStatus bill={b} /></p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {starting && (
        <Modal title="หารบิล" onClose={() => setStarting(false)}>
          <StartBillForm trips={trips} />
        </Modal>
      )}
    </div>
  );
}
