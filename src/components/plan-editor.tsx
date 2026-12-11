"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useTransition } from "react";
import { deleteItem, deletePlan, moveItem } from "@/app/plan-actions";
import { AppHeader, PageTitle } from "@/components/app-nav";
import { ArrowDownIcon, ArrowUpIcon, CalendarIcon, CheckIcon, ChevronRightIcon, ClockIcon, EllipsisIcon, LinkIcon, MapPinIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { Modal } from "@/components/modal";
import { PlanForm } from "@/components/plan-form";
import { PlanItemForm, type ItemDraft } from "@/components/plan-item-form";
import { dangerBtn, ghostBtn, pageCls, surfaceCls } from "@/components/ui";
import {
  activityTypeOf, dayDateLabel, dayOffset, daySummary, formatDuration, formatTime, mapsUrl, scheduleDay, travelModeOf,
  type Plan, type PlanItem, type ScheduledItem,
} from "@/lib/plans";
import { categoryOf, formatDateRange, type Trip } from "@/lib/trips";

function Time({ min, className = "" }: { min: number | null; className?: string }) {
  if (min === null) return <span className={`text-slate-300 ${className}`}>--:--</span>;
  const plus = dayOffset(min);
  return (
    <span className={`tabular-nums ${className}`}>
      {formatTime(min)}
      {plus > 0 && <sup className="ml-0.5 text-[10px] font-semibold text-amber-600">+{plus}</sup>}
    </span>
  );
}

/**
 * Move / edit / delete for one row; goes right after the row's content in a `relative` flex-wrap container.
 * Wide screens show the buttons beside the content on hover (always on touch). Phones get a "⋯"
 * that unfolds them full-width underneath, so the timeline stays short and the targets big.
 */
function ItemActions({
  item, isFirst, isLast, onEdit,
}: {
  item: PlanItem;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const label = item.kind === "travel" ? "การเดินทางนี้" : `“${item.title}”`;
  const btn = "flex h-10 flex-1 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 sm:size-7 sm:flex-none sm:text-slate-400 sm:pointer-coarse:size-9";
  const icon = "size-[18px] sm:size-3.5";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`จัดการ${label}`}
        className={`absolute top-1 right-1.5 flex size-9 items-center justify-center rounded-full transition sm:hidden ${open ? "bg-slate-100 text-slate-700" : "text-slate-400"}`}
      >
        <EllipsisIcon className="size-5" />
      </button>
      <div
        className={`${open ? "max-sm:flex" : "max-sm:hidden"} shrink-0 items-center max-sm:mt-2.5 max-sm:basis-full max-sm:border-t max-sm:border-black/[0.06] max-sm:pt-1.5 sm:flex sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:focus-within:opacity-100 sm:pointer-coarse:opacity-100 ${
          pending ? "opacity-50" : ""
        }`}
      >
        <button type="button" className={btn} disabled={isFirst || pending} onClick={() => start(() => moveItem(item.id, -1))} aria-label="เลื่อนขึ้น" title="เลื่อนขึ้น"><ArrowUpIcon className={icon} /></button>
        <button type="button" className={btn} disabled={isLast || pending} onClick={() => start(() => moveItem(item.id, 1))} aria-label="เลื่อนลง" title="เลื่อนลง"><ArrowDownIcon className={icon} /></button>
        <button type="button" className={btn} onClick={onEdit} aria-label="แก้ไข" title="แก้ไข"><PencilIcon className={icon} /></button>
        <button
          type="button"
          className={`${btn} hover:bg-[#ff3b30]/10 hover:text-[#ff3b30]`}
          disabled={pending}
          onClick={() => confirm(`ลบ${label}?`) && start(() => deleteItem(item.id))}
          aria-label="ลบ"
          title="ลบ"
        >
          <TrashIcon className={icon} />
        </button>
      </div>
    </>
  );
}

/** Free text where pasted links can be tapped; long ones are cut to one line instead of widening the page. */
function LinkedText({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]+)/).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" title={part} className="inline-block max-w-full truncate align-bottom text-sky-600 hover:underline">
        {part.replace(/^https?:\/\//, "")}
      </a>
    ) : (
      part
    ),
  );
}

function ActivityRow({
  s, prevEnd, isFirst, isLast, onEdit,
}: {
  s: ScheduledItem;
  prevEnd: number | null;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
}) {
  const { item } = s;
  const type = activityTypeOf(item.activity_type);
  return (
    <li className="group flex gap-2 sm:gap-3">
      <div className="w-11 shrink-0 pt-3 text-right leading-tight sm:w-14">
        <Time min={s.start} className="block text-sm font-semibold text-slate-800" />
        {s.end !== null && s.end !== s.start && <Time min={s.end} className="block text-xs text-slate-400" />}
      </div>
      <div className="relative flex w-4 shrink-0 justify-center">
        <span className="absolute inset-y-0 w-px bg-slate-200" />
        <span className={`relative mt-4 size-3 rounded-full ring-4 ring-[#f5f5f7] ${s.late ? "bg-[#ff3b30]" : "bg-sky-600"}`} />
      </div>
      <div className={`relative mb-2 flex min-w-0 flex-1 flex-wrap items-start gap-x-2 rounded-2xl bg-white p-3.5 shadow-card ring-1 ${s.late ? "ring-[#ff3b30]/40" : "ring-black/[0.04]"}`}>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onEdit} className="w-full text-left">
            {type && (
              <span className={`mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${type.tint}`}>
                {type.emoji} {type.label}
              </span>
            )}
            <h3 className={`font-semibold leading-normal wrap-anywhere ${type ? "" : "max-sm:pr-8"}`}>{item.title}</h3>
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            {formatDuration(item.duration_min) && <span className="flex items-center gap-1"><ClockIcon className="size-3.5 text-slate-400" />{formatDuration(item.duration_min)}</span>}
            {s.auto && <span className="text-slate-400" title="เริ่มต่อจากรายการก่อนหน้าอัตโนมัติ">↳ ต่อเนื่อง</span>}
            {item.location && (
              <a href={mapsUrl(item.location)} target="_blank" rel="noreferrer" className="flex min-w-0 items-start gap-1 text-sky-600 hover:underline">
                <MapPinIcon className="mt-px size-3.5 shrink-0" /><span className="min-w-0 wrap-anywhere">{item.location}</span>
              </a>
            )}
          </div>
          {item.details && <p className="mt-2 text-sm whitespace-pre-line wrap-anywhere text-slate-600"><LinkedText text={item.details} /></p>}
          {s.late > 0 && prevEnd !== null && (
            <p className="mt-2 rounded-xl bg-[#ff3b30]/10 px-2.5 py-1.5 text-xs text-[#d70015]">
              ไม่ทัน — รายการก่อนหน้าจบ {formatTime(prevEnd)} ช้าไป {formatDuration(s.late)}
            </p>
          )}
        </div>
        <ItemActions item={item} isFirst={isFirst} isLast={isLast} onEdit={onEdit} />
      </div>
    </li>
  );
}

function TravelRow({
  s, isFirst, isLast, onEdit,
}: {
  s: ScheduledItem;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
}) {
  const { item } = s;
  const mode = travelModeOf(item.travel_mode);
  return (
    <li className="group flex gap-2 sm:gap-3">
      <div className="w-11 shrink-0 sm:w-14" />
      <div className="relative flex w-4 shrink-0 justify-center">
        <span className="absolute inset-y-0 border-l-2 border-dashed border-slate-300" />
      </div>
      <div className="relative mb-2 flex min-w-0 flex-1 flex-wrap items-start gap-x-2 rounded-2xl border border-dashed border-black/10 px-3.5 py-2 text-sm">
        <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left max-sm:pr-8">
          <span className="mr-2 font-medium text-slate-700">
            {mode.emoji} {mode.label} · {formatDuration(item.duration_min)}
          </span>
          {s.start !== null && s.end !== null && (
            <span className="inline-block text-xs text-slate-400">
              <Time min={s.start} />–<Time min={s.end} />
            </span>
          )}
          {item.title && <span className="block text-xs wrap-anywhere text-slate-500">{item.title}</span>}
          {item.details && <span className="block text-xs whitespace-pre-line wrap-anywhere text-slate-500">{item.details}</span>}
        </button>
        <ItemActions item={item} isFirst={isFirst} isLast={isLast} onEdit={onEdit} />
      </div>
    </li>
  );
}

/** Copies the plan's link. Phones only show the icon, which turns into a green check once copied. */
function CopyLinkButton({ plan }: { plan: Plan }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/plans/${plan.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert("คัดลอกไม่ได้ — เบราว์เซอร์ไม่อนุญาต");
    }
  };
  return (
    <button type="button" onClick={copy} title="คัดลอกลิงก์ของแผน" className={`${ghostBtn} max-sm:px-2.5`}>
      {copied ? <CheckIcon className="size-4 text-[#248a3d]" /> : <LinkIcon className="size-4" />}
      <span className="max-sm:sr-only" aria-live="polite">{copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}</span>
    </button>
  );
}

function Connector({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2 sm:gap-3">
      <div className="w-11 shrink-0 sm:w-14" />
      <div className="relative flex w-4 shrink-0 justify-center">
        <span className="absolute inset-y-0 w-px bg-slate-200" />
      </div>
      <div className="mb-2 flex-1">{children}</div>
    </li>
  );
}

export function PlanEditor({
  plan, items, trips,
}: {
  plan: Plan;
  items: PlanItem[];
  trips: Trip[];
}) {
  const [draft, setDraft] = useState<ItemDraft | null>(null);
  const [editingPlan, setEditingPlan] = useState(false);
  const [deleting, startDelete] = useTransition();
  const trip = trips.find((t) => t.id === plan.trip_id);

  const days = useMemo(
    () =>
      Array.from({ length: plan.day_count }, (_, i) => {
        const day = i + 1;
        const scheduled = scheduleDay(items.filter((it) => it.day === day));
        return { day, scheduled, summary: daySummary(scheduled) };
      }),
    [items, plan.day_count],
  );

  const closeDraft = useCallback(() => setDraft(null), []);
  const closePlan = useCallback(() => setEditingPlan(false), []);
  const first = dayDateLabel(plan.start_date, 1);
  const last = plan.day_count > 1 ? dayDateLabel(plan.start_date, plan.day_count) : null;

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className={`${pageCls} py-5`}>
        <div>
          <PageTitle
            back={{ href: "/plans", label: "แผนทั้งหมด" }}
            title={plan.title}
            subtitle={
              <span className="flex items-center gap-1.5">
                <CalendarIcon className="size-4 text-slate-400" />
                {first ? `${first}${last ? ` – ${last}` : ""}` : "ยังไม่กำหนดวัน"} · {plan.day_count} วัน
              </span>
            }
            actions={<><CopyLinkButton plan={plan} /><button onClick={() => setEditingPlan(true)} className={`${ghostBtn} max-sm:px-2.5`} aria-label="แก้ไขแผน"><PencilIcon className="size-4" /><span className="max-sm:hidden">แก้ไขแผน</span></button></>}
          />

          {trip && (
            <Link
              href={`/?trip=${trip.id}`}
              className={`${surfaceCls} mt-4 flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition hover:shadow-lift`}
            >
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100">{categoryOf(trip.category).emoji}</span>
              <span className="min-w-0 flex-1 truncate">
                <span className="text-slate-500">ทริป: </span>
                <span className="font-medium">{trip.title}</span>
                {formatDateRange(trip.start_date, trip.end_date) && <span className="text-slate-500"> · {formatDateRange(trip.start_date, trip.end_date)}</span>}
              </span>
              <span className="flex shrink-0 items-center text-xs font-medium text-sky-600">เปิดการ์ด<ChevronRightIcon className="size-3.5" /></span>
            </Link>
          )}

          {plan.note && <p className="mt-3 rounded-2xl bg-[#ffcc00]/15 px-3.5 py-2.5 text-sm whitespace-pre-line wrap-anywhere text-[#7a5c00]"><LinkedText text={plan.note} /></p>}

          {plan.day_count > 1 && (
            <nav className="sticky top-16 z-[5] -mx-4 mt-4 flex gap-1.5 overflow-x-auto bg-[#f5f5f7]/85 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6" aria-label="ไปยังวัน">
              {days.map((d) => (
                <a key={d.day} href={`#day-${d.day}`} className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-black/[0.06] transition hover:text-sky-600 hover:ring-sky-600/40">
                  วันที่ {d.day}
                </a>
              ))}
            </nav>
          )}

          <div className="mt-4 space-y-6">
            {days.map(({ day, scheduled, summary }) => {
              const lastEnd = scheduled.at(-1)?.end ?? null;
              return (
                <section key={day} id={`day-${day}`} className="scroll-mt-28 rounded-[28px] bg-black/[0.035] p-3 sm:p-4">
                  <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
                    <h2 className="text-[17px] font-semibold">วันที่ {day}</h2>
                    {dayDateLabel(plan.start_date, day) && <span className="text-sm text-slate-500">{dayDateLabel(plan.start_date, day)}</span>}
                    {summary.start !== null && (
                      <span className="ml-auto text-xs text-slate-500">
                        <Time min={summary.start} /> – <Time min={summary.end} />
                        {summary.travel > 0 && <> · เดินทางรวม {formatDuration(summary.travel)}</>}
                      </span>
                    )}
                  </div>

                  {scheduled.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-black/10 px-3 py-6 text-center text-sm text-slate-400">ยังไม่มีกำหนดการของวันนี้</p>
                  ) : (
                    <ol>
                      {/* flatMap, so rows are keyed by item and keep their state (the open "⋯") when moved. */}
                      {scheduled.flatMap((s, i) => {
                        const prev = scheduled[i - 1];
                        const prevEnd = prev?.end ?? null;
                        const rowProps = {
                          s,
                          isFirst: i === 0,
                          isLast: i === scheduled.length - 1,
                          onEdit: () => setDraft({ item: s.item, kind: s.item.kind, day, autoStart: prevEnd }),
                        };
                        // Two activities back to back: offer to slot a travel leg between them.
                        const canInsertTravel = prev && prev.item.kind === "activity" && s.item.kind === "activity";
                        return [
                          canInsertTravel && (
                            <Connector key={`t${s.item.id}`}>
                              <button
                                type="button"
                                onClick={() => setDraft({ kind: "travel", day, beforeId: s.item.id, autoStart: prevEnd })}
                                className="rounded-full px-2.5 py-0.5 text-xs text-slate-400 transition hover:bg-white hover:text-sky-600"
                              >
                                + เวลาเดินทาง
                              </button>
                            </Connector>
                          ),
                          s.gap > 0 && (
                            <Connector key={`g${s.item.id}`}>
                              <span className="text-xs text-[#248a3d]">☕ ว่าง {formatDuration(s.gap)}</span>
                            </Connector>
                          ),
                          s.item.kind === "travel" ? (
                            <TravelRow key={s.item.id} {...rowProps} />
                          ) : (
                            <ActivityRow key={s.item.id} {...rowProps} prevEnd={prevEnd} />
                          ),
                        ];
                      })}
                    </ol>
                  )}

                  <div className="mt-2 flex flex-wrap gap-2 sm:pl-[5.5rem]">
                    <button
                      type="button"
                      onClick={() => setDraft({ kind: "activity", day, autoStart: lastEnd })}
                      className="flex items-center gap-1.5 rounded-full bg-sky-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-sky-700"
                    >
                      <PlusIcon className="size-4" />กิจกรรม
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ kind: "travel", day, autoStart: lastEnd })}
                      disabled={scheduled.length === 0}
                      className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-black/[0.06] transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      <PlusIcon className="size-4" />เดินทาง
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </main>

      {draft && (
        <Modal
          key={draft.item?.id ?? `${draft.kind}-${draft.day}-${draft.beforeId ?? "end"}`}
          title={`${draft.item ? "แก้ไข" : "เพิ่ม"}${draft.kind === "travel" ? "การเดินทาง" : "กิจกรรม"} · วันที่ ${draft.day}`}
          onClose={closeDraft}
        >
          <PlanItemForm planId={plan.id} dayCount={plan.day_count} startDate={plan.start_date} draft={draft} />
        </Modal>
      )}

      {editingPlan && (
        <Modal title="แก้ไขแผน" onClose={closePlan}>
          <PlanForm
            plan={plan}
            trips={trips}
            footerStart={
              <button
                type="button"
                disabled={deleting}
                onClick={() => confirm(`ลบแผน “${plan.title}” และกำหนดการทั้งหมด? กู้คืนไม่ได้นะ`) && startDelete(() => deletePlan(plan.id))}
                className={dangerBtn}
              >
                {deleting ? "กำลังลบ…" : "ลบแผน"}
              </button>
            }
          />
        </Modal>
      )}
    </div>
  );
}
