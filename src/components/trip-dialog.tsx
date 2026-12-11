"use client";

import { Select } from "@/components/select";
import { startTransition, useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { removeTrip, saveTrip } from "@/app/actions";
import { openPlanForTrip } from "@/app/plan-actions";
import Link from "next/link";
import { useFeatures } from "@/components/features";
import { BanknoteIcon, CalendarIcon, ChevronRightIcon, MapIcon, PeopleIcon, XMarkIcon } from "@/components/icons";
import { closeBtn, dangerBtn, ghostBtn, inputCls, labelCls, MemberChip, pageWideDialogCls, primaryBtn } from "@/components/ui";
import { formatBaht } from "@/lib/expenses";
import { be, CATEGORIES, MONTHS_TH_FULL, STATUSES, type Member, type Status, type Trip } from "@/lib/trips";

const OWNER_KEY = "tg_owner_id";

function rememberedOwner(members: Member[]) {
  try {
    const id = Number(localStorage.getItem(OWNER_KEY));
    return members.some((m) => m.id === id) ? id : null;
  } catch {
    return null;
  }
}

export function TripDialog({
  trip, defaultStatus, members, onClose,
}: {
  trip: Trip | null;
  defaultStatus: Status;
  members: Member[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(saveTrip, null);
  const [deleting, startDelete] = useTransition();
  const [openingPlan, startOpenPlan] = useTransition();
  const features = useFeatures();
  const [status, setStatus] = useState<Status>(trip?.status ?? defaultStatus);
  const [start, setStart] = useState(trip?.start_date ?? "");
  // Only ever rendered client-side (opened by a click), so reading localStorage here is safe.
  const [ownerId, setOwnerId] = useState<number | null>(() => (trip ? trip.owner_id : rememberedOwner(members)));
  const [goers, setGoers] = useState<number[]>(() => {
    if (trip) return trip.participant_ids;
    const me = rememberedOwner(members);
    return me ? [me] : [];
  });

  const pickOwner = (id: number) => {
    const next = ownerId === id ? null : id;
    setOwnerId(next);
    // The owner is going too, most of the time.
    if (next !== null) setGoers((g) => (g.includes(next) ? g : [...g, next]));
  };
  const toggleGoer = (id: number) =>
    setGoers((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));
  const allGoing = members.length > 0 && members.every((m) => goers.includes(m.id));

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    if (state?.ok) onClose();
  }, [state, onClose]);

  const thisYear = new Date().getFullYear();
  const years = new Set<number>();
  for (let y = thisYear - 2; y <= thisYear + 5; y++) years.add(y);
  if (trip?.target_year) years.add(trip.target_year);

  // Submit manually instead of <form action>: React resets uncontrolled fields after an action,
  // which would wipe what the user typed when validation fails.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      if (ownerId !== null) localStorage.setItem(OWNER_KEY, String(ownerId));
    } catch {}
    startTransition(() => action(data));
  };

  const onDelete = () => {
    if (!trip || !confirm(`ลบ “${trip.title}” ใช่ไหม? กู้คืนไม่ได้นะ`)) return;
    startDelete(async () => {
      await removeTrip(trip.id);
      onClose();
    });
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className={`m-auto w-[calc(100%-2rem)] max-w-xl ${pageWideDialogCls} rounded-[28px] bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-transparent`}
    >
      <form onSubmit={onSubmit} className="flex max-h-[90dvh] flex-col">
        {trip && <input type="hidden" name="id" value={trip.id} />}
        <input type="hidden" name="status" value={status} />
        {ownerId !== null && <input type="hidden" name="owner_id" value={ownerId} />}
        {goers.map((id) => <input key={id} type="hidden" name="participant_ids" value={id} />)}

        <header className="flex items-center gap-2 border-b border-black/[0.06] px-5 py-3.5">
          <h2 className="text-[17px] font-semibold">{trip ? "แก้ไขทริป" : "เพิ่มทริป / กิจกรรมใหม่"}</h2>
          {trip && features.plans && (
            <button
              type="button"
              disabled={openingPlan}
              onClick={() => startOpenPlan(() => openPlanForTrip(trip.id))}
              className="ml-auto flex items-center gap-1.5 rounded-full bg-sky-600/10 px-3 py-1.5 text-xs font-medium text-sky-700 transition hover:bg-sky-600/15 disabled:opacity-60"
              title={trip.plan_id ? "เปิดแผนเที่ยวของทริปนี้" : "สร้างแผนเที่ยวจากวันที่ของทริปนี้"}
            >
              <MapIcon className="size-3.5" />
              {openingPlan ? "กำลังเปิด…" : trip.plan_id ? "แผนเที่ยว" : "สร้างแผนเที่ยว"}
            </button>
          )}
          <button type="button" onClick={() => ref.current?.close()} className={`${closeBtn} ${trip && features.plans ? "" : "ml-auto"}`} aria-label="ปิด">
            <XMarkIcon className="size-4" />
          </button>
        </header>

        <div className="grid gap-4 overflow-y-auto px-5 py-4 lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:px-6 lg:py-5">
          <div className="min-w-0 space-y-4">
            <div>
              <label htmlFor="title" className={labelCls}>
                ชื่อทริป / กิจกรรม <span className="text-rose-500">*</span>
              </label>
              <input id="title" name="title" required maxLength={120} defaultValue={trip?.title} autoFocus placeholder="เช่น เขาใหญ่ แคมป์ปิ้งปีใหม่" className={inputCls} />
            </div>

            <fieldset>
              <legend className={labelCls}>สถานะ</legend>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {STATUSES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStatus(s.id)}
                    aria-pressed={status === s.id}
                    className={`flex items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-medium ring-1 transition ${
                      status === s.id ? `${s.soft} ${s.text} ring-2 ${s.ring}` : "text-slate-500 ring-black/[0.08] hover:bg-slate-50"
                    }`}
                  >
                    <span className={`size-2 rounded-full ${s.dot}`} />
                    {s.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="category" className={labelCls}>ประเภท</label>
                <Select
                  id="category"
                  name="category"
                  defaultValue={trip?.category ?? "trip"}
                  options={CATEGORIES.map((c) => ({ value: c.id, label: `${c.emoji} ${c.label}` }))}
                />
              </div>
              <div>
                <label htmlFor="location" className={labelCls}>สถานที่</label>
                <input id="location" name="location" maxLength={200} defaultValue={trip?.location ?? ""} placeholder="เช่น อช.เขาใหญ่, นครราชสีมา" className={inputCls} />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-100/70 p-3.5">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-600"><CalendarIcon className="size-4 text-slate-400" />วันที่ไป <span className="font-normal text-slate-400">(ถ้ารู้แล้ว)</span></p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="start_date" className={labelCls}>เริ่ม</label>
                  <input id="start_date" name="start_date" type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="end_date" className={labelCls}>ถึง</label>
                  <input id="end_date" name="end_date" type="date" min={start || undefined} defaultValue={trip?.end_date ?? ""} className={inputCls} />
                </div>
              </div>
              <p className="mb-2 mt-3 text-xs font-medium text-slate-600">เป้าหมายคร่าวๆ <span className="font-normal text-slate-400">(ถ้ายังไม่ล็อกวัน)</span></p>
              <div className="grid grid-cols-2 gap-3">
                <Select
                  name="target_month"
                  aria-label="เดือนเป้าหมาย"
                  defaultValue={String(trip?.target_month ?? "")}
                  options={[{ value: "", label: "— เดือน —" }, ...MONTHS_TH_FULL.map((m, i) => ({ value: String(i + 1), label: m }))]}
                />
                <Select
                  name="target_year"
                  aria-label="ปีเป้าหมาย"
                  defaultValue={String(trip?.target_year ?? "")}
                  options={[{ value: "", label: "— ปี —" }, ...[...years].sort().map((y) => ({ value: String(y), label: `${be(y)} (${y})` }))]}
                />
              </div>
              {features.date_vote && !start && (trip ? (
                <Link
                  href={`/trips/${trip.id}/vote`}
                  className="mt-3 flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 text-sm ring-1 ring-black/[0.06] transition hover:shadow-card"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#5856d6] text-white">
                    <PeopleIcon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">โหวตวันไป</span>
                    <span className="block text-xs text-slate-500">ให้คนที่ไปเลือกช่วงที่ว่าง แล้วหาวันที่ตรงกัน (ถ้าแก้รายชื่อคนไป ให้กดบันทึกก่อน)</span>
                  </span>
                  <ChevronRightIcon className="size-4 shrink-0 text-slate-400" />
                </Link>
              ) : (
                <p className="mt-3 text-xs text-slate-500">ยังไม่รู้วัน? เพิ่มทริปก่อน แล้วเปิดการ์ดอีกครั้งเพื่อโหวตวันไปกับเพื่อนได้</p>
              ))}
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            {members.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-black/10 px-4 py-3 text-sm text-slate-500">
                ยังไม่มีรายชื่อสมาขิก —{" "}
                <Link href="/settings" className="font-medium text-sky-700 underline underline-offset-2">
                  เพิ่มรายชื่อในหน้าตั้งค่า
                </Link>{" "}
                แล้วกลับมาเลือกเจ้าของทริปและคนที่ไปได้เลย
              </p>
            ) : (
              <>
                <fieldset>
                  <legend className={labelCls}>เจ้าของทริป (Owner)</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <MemberChip key={m.id} member={m} selected={ownerId === m.id} onClick={() => pickOwner(m.id)} />
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className={`${labelCls} flex w-full items-center`}>
                    ใครไปบ้าง <span className="ml-1 font-normal text-slate-400">({goers.length} คน)</span>
                    <button
                      type="button"
                      onClick={() => setGoers(allGoing ? [] : members.map((m) => m.id))}
                      className="ml-auto rounded-full px-2 text-xs font-medium text-sky-600 hover:bg-sky-50"
                    >
                      {allGoing ? "ล้าง" : "เลือกทุกคน"}
                    </button>
                  </legend>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <MemberChip key={m.id} member={m} selected={goers.includes(m.id)} onClick={() => toggleGoer(m.id)} />
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            {trip && features.expenses && (
              <Link
                href={`/trips/${trip.id}/expenses`}
                className="flex items-center gap-3 rounded-2xl bg-slate-100/70 px-3.5 py-3 text-sm transition hover:bg-slate-100"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#34c759] text-white">
                  <BanknoteIcon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">ค่าใช้จ่าย / หารบิล</span>
                  <span className="block text-xs text-slate-500">
                    {trip.expense_total > 0 ? `รวม ฿${formatBaht(trip.expense_total)} ดูว่าใครต้องจ่ายเท่าไหร่` : "จดบิลที่จ่ายไป แล้วให้ระบบคิดว่าใครต้องโอนให้ใคร"}
                  </span>
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-slate-400" />
              </Link>
            )}

            <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
              <div>
                <label htmlFor="budget" className={labelCls}>งบประมาณ (บาท/คน)</label>
                <input id="budget" name="budget" inputMode="numeric" defaultValue={trip?.budget ?? ""} placeholder="เช่น 3500" className={inputCls} />
              </div>
              <div>
                <label htmlFor="link" className={labelCls}>ลิงก์อ้างอิง</label>
                <input id="link" name="link" type="text" inputMode="url" maxLength={1000} defaultValue={trip?.link ?? ""} placeholder="ที่พัก, รีวิว, Google Maps…" className={inputCls} />
              </div>
            </div>

            <div>
              <label htmlFor="description" className={labelCls}>รายละเอียด / โน้ต</label>
              <textarea id="description" name="description" rows={4} maxLength={5000} defaultValue={trip?.description ?? ""} placeholder="แผนคร่าวๆ สิ่งที่ต้องเตรียม ของที่ต้องจอง…" className={inputCls} />
            </div>
          </div>
        </div>

        <footer className="flex items-center gap-2 border-t border-black/[0.06] px-5 py-3">
          {trip && (
            <button type="button" onClick={onDelete} disabled={deleting || pending} className={dangerBtn}>
              {deleting ? "กำลังลบ…" : "ลบ"}
            </button>
          )}
          {state?.error && <p className="min-w-0 flex-1 text-sm text-rose-600">{state.error}</p>}
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={() => ref.current?.close()} className={ghostBtn}>ยกเลิก</button>
            <button disabled={pending || deleting} className={primaryBtn}>
              {pending ? "กำลังบันทึก…" : trip ? "บันทึก" : "เพิ่มทริป"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
