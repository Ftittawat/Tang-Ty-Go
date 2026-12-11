"use client";

import { startTransition, useMemo, useOptimistic, useRef, useState, useTransition, type FormEvent, type PointerEvent } from "react";
import { applyVotedDates, joinTrip, saveVotePeriod, saveVotes } from "@/app/vote-actions";
import { AppHeader, PageTitle } from "@/components/app-nav";
import { CalendarIcon, CheckIcon, PencilIcon, PeopleIcon, PlusIcon, XMarkIcon } from "@/components/icons";
import { Modal, useModalClose } from "@/components/modal";
import { Select } from "@/components/select";
import { Avatar, ghostBtn, inputCls, labelCls, pageCls, pillCls, primaryBtn, surfaceCls } from "@/components/ui";
import { be, categoryOf, formatDateRange, MONTHS_TH, type Member, type Trip } from "@/lib/trips";
import {
  addMonths, dayISO, dayNo, mergeRanges, monthsBetween, overlapRuns, periodDays, periodError, suggestDates,
  VOTE_DAYS_MAX, VOTE_MONTHS_MAX, type DateRange, type Suggestion, type VotePeriod, type Votes,
} from "@/lib/votes";

/** Narrowest a day gets; wider when the period is short enough to fill the page. */
const DAY_PX = 5;

const rangeLabel = (r: DateRange) => formatDateRange(r.start, r.end)!;
const rangeDays = (r: DateRange) => dayNo(r.end) - dayNo(r.start) + 1;
const monthLabel = (month: string) => `${MONTHS_TH[Number(month.slice(5)) - 1]} ${String(be(Number(month.slice(0, 4)))).slice(2)}`;

/** Months + trip length; used both to start a vote and to change it later. Sits in a card or a <Modal>. */
function PeriodForm({ trip, today, onSaved }: { trip: Trip; today: string; onSaved?: () => void }) {
  const thisMonth = today.slice(0, 7);
  const [from, setFrom] = useState(trip.vote_from ?? (() => {
    const target = trip.target_year ? `${trip.target_year}-${String(trip.target_month ?? 1).padStart(2, "0")}` : null;
    return target && target > thisMonth ? target : thisMonth;
  }));
  const [to, setTo] = useState(trip.vote_to ?? addMonths(from, 5));
  const [days, setDays] = useState(String(trip.vote_days ?? 2));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const months = (first: string, n: number) =>
    Array.from({ length: n }, (_, i) => addMonths(first, i)).map((m) => ({ value: m, label: `${monthLabel(m)} (${m.slice(5)}/${m.slice(0, 4)})` }));
  const firstMonth = from < thisMonth ? from : thisMonth;

  const pickFrom = (v: string) => {
    setFrom(v);
    // Keep the end inside what's allowed for the new start.
    const n = monthsBetween(v, to);
    if (n < 0) setTo(v);
    else if (n >= VOTE_MONTHS_MAX) setTo(addMonths(v, VOTE_MONTHS_MAX - 1));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const period: VotePeriod = { from, to, days: Number(days) };
    const invalid = periodError(period);
    if (invalid) return setError(invalid);
    start(async () => {
      const err = await saveVotePeriod(trip.id, period);
      setError(err);
      if (!err) onSaved?.();
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="vote-from" className={labelCls}>ตั้งแต่เดือน</label>
          <Select id="vote-from" value={from} onChange={pickFrom} options={months(firstMonth, monthsBetween(firstMonth, thisMonth) + 36)} />
        </div>
        <div>
          <label htmlFor="vote-to" className={labelCls}>ถึงเดือน</label>
          <Select id="vote-to" value={to} onChange={setTo} options={months(from, VOTE_MONTHS_MAX)} />
        </div>
      </div>
      <div>
        <label htmlFor="vote-days" className={labelCls}>อยากไปกี่วัน</label>
        <div className="flex items-center gap-2">
          <input id="vote-days" type="number" required min={1} max={VOTE_DAYS_MAX} value={days} onChange={(e) => setDays(e.target.value)} className={`${inputCls} max-w-24`} />
          <span className="text-sm text-slate-500">วัน — ใช้หาช่วงที่ว่างตรงกันยาวพอ</span>
        </div>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <button disabled={pending} className={primaryBtn}>{pending ? "กำลังบันทึก…" : trip.vote_from ? "บันทึก" : "เริ่มโหวต"}</button>
    </form>
  );
}

/** One person's ranges: remove any, or add one by picking dates (the way to do it on a phone). */
function RangesForm({
  ranges, first, last, day, onChange,
}: {
  ranges: DateRange[];
  first: number;
  last: number;
  /** The day tapped on the timeline, to start from. */
  day?: number;
  onChange: (next: DateRange[]) => void;
}) {
  const close = useModalClose();
  const [start, setStart] = useState(day === undefined ? "" : dayISO(day));
  const [end, setEnd] = useState("");
  const [min, max] = [dayISO(first), dayISO(last)];
  const formRef = useRef<HTMLFormElement>(null);

  const add = () => {
    onChange(mergeRanges([...ranges, { start, end: end || start }]));
    setStart("");
    setEnd("");
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    add();
  };
  // Dates typed in but not added yet count too (a day that only came from the tap doesn't).
  const onDone = () => {
    if (end || (start && start !== (day === undefined ? "" : dayISO(day)))) {
      if (!formRef.current?.reportValidity()) return;
      add();
    }
    close();
  };

  return (
    <div className="space-y-4 overflow-y-auto px-5 py-4">
      {ranges.length > 0 ? (
        <ul className="space-y-1.5">
          {ranges.map((r) => (
            <li key={r.start} className="flex items-center gap-2 rounded-2xl bg-slate-100/70 py-1.5 pr-1.5 pl-3.5 text-sm">
              <span className="font-medium">{rangeLabel(r)}</span>
              <span className="text-slate-500">· {rangeDays(r)} วัน</span>
              <button
                type="button"
                onClick={() => onChange(ranges.filter((x) => x !== r))}
                aria-label={`ลบช่วง ${rangeLabel(r)}`}
                className="ml-auto flex size-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-[#ff3b30]/10 hover:text-[#ff3b30]"
              >
                <XMarkIcon className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-black/10 px-4 py-4 text-center text-sm text-slate-400">ยังไม่ได้เลือกช่วงไหน</p>
      )}

      <form ref={formRef} onSubmit={onSubmit} className="rounded-2xl bg-slate-100/70 p-3.5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="range-start" className={labelCls}>ว่างตั้งแต่</label>
            <input id="range-start" type="date" required min={min} max={max} value={start} onChange={(e) => setStart(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="range-end" className={labelCls}>ถึง</label>
            <input id="range-end" type="date" min={start || min} max={max} value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <p className="text-xs text-slate-500">เพิ่มได้หลายช่วง</p>
          <button className={`${ghostBtn} ml-auto`}><PlusIcon className="size-4" />เพิ่มช่วง</button>
        </div>
      </form>

      <button type="button" onClick={onDone} className={`${primaryBtn} w-full`}>เสร็จแล้ว</button>
    </div>
  );
}

/** Final check before the voted days become the trip's dates; a long stretch can be narrowed down. */
function ApplyForm({ trip, range, days }: { trip: Trip; range: DateRange; days: number }) {
  const close = useModalClose();
  const [start, setStart] = useState(range.start);
  const [end, setEnd] = useState(dayISO(Math.min(dayNo(range.end), dayNo(range.start) + days - 1)));
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();

  const pickStart = (v: string) => {
    setStart(v);
    if (v) setEnd(dayISO(Math.min(dayNo(range.end), dayNo(v) + days - 1)));
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const err = await applyVotedDates(trip.id, { start, end });
      if (err) setError(err);
      else close();
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4 overflow-y-auto px-5 py-4">
      <p className="text-sm text-slate-500">ว่างตรงกัน {rangeLabel(range)} — เลือกวันจริงของ “{trip.title}” วันนี้จะไปขึ้นในการ์ดทริปให้ทุกคนเห็น</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="apply-start" className={labelCls}>วันไป</label>
          <input id="apply-start" type="date" required min={range.start} max={range.end} value={start} onChange={(e) => pickStart(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="apply-end" className={labelCls}>วันกลับ</label>
          <input id="apply-end" type="date" required min={start || range.start} max={range.end} value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} />
        </div>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={close} className={ghostBtn}>ยกเลิก</button>
        <button disabled={pending} className={primaryBtn}>{pending ? "กำลังบันทึก…" : "ใช้วันนี้"}</button>
      </div>
    </form>
  );
}

type Drag = { memberId: number; a: number; b: number };
const dragRange = (d: Drag): DateRange => ({ start: dayISO(Math.min(d.a, d.b)), end: dayISO(Math.max(d.a, d.b)) });

/** Gantt-style table: a row per person, months across, a bar for every stretch they're free. */
function Timeline({
  people, votes, meId, period, canEdit, onEdit, onAdd,
}: {
  people: Member[];
  votes: Votes;
  meId: number;
  period: VotePeriod;
  canEdit: (m: Member) => boolean;
  onEdit: (m: Member, day?: number) => void;
  onAdd: (m: Member, range: DateRange) => void;
}) {
  const { first, last } = periodDays(period);
  const total = last - first + 1;
  const [drag, setDrag] = useState<Drag | null>(null);
  const pointer = useRef("");

  const months = Array.from({ length: monthsBetween(period.from, period.to) + 1 }, (_, i) => addMonths(period.from, i));
  const pct = (n: number) => `${(n / total) * 100}%`;
  /** Left / width of a stretch, or null when it's outside the period. */
  const place = (a: number, b: number) => {
    const [from, to] = [Math.max(a, first), Math.min(b, last)];
    return from > to ? null : { left: pct(from - first), width: pct(to - from + 1) };
  };
  const dayAt = (e: { clientX: number; currentTarget: Element }) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.min(last, Math.max(first, first + Math.floor(((e.clientX - box.left) / box.width) * total)));
  };
  const runs = useMemo(() => overlapRuns(votes, people.map((p) => p.id), first, last), [votes, people, first, last]);

  // Mouse: drag out a range, or click for the form. Touch: dragging scrolls the table, a tap opens the form.
  const trackEvents = (m: Member) => ({
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      pointer.current = e.pointerType;
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const day = dayAt(e);
      setDrag({ memberId: m.id, a: day, b: day });
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (drag) setDrag({ ...drag, b: dayAt(e) });
    },
    onPointerUp: () => {
      if (!drag) return;
      setDrag(null);
      if (drag.a === drag.b) onEdit(m, drag.a);
      else onAdd(m, dragRange(drag));
    },
    onPointerCancel: () => setDrag(null),
    onClick: (e: React.MouseEvent<HTMLDivElement>) => {
      if (pointer.current !== "mouse") onEdit(m, dayAt(e));
    },
  });

  const labelCell = "sticky left-0 z-10 flex w-(--label) shrink-0 items-center gap-2 border-r border-black/[0.06] px-3 sm:px-4";
  const grid = months.slice(1).map((m) => (
    <span key={m} aria-hidden className="absolute inset-y-0 w-px bg-black/[0.06]" style={{ left: pct(dayNo(`${m}-01`) - first) }} />
  ));

  return (
    <div className="overflow-x-auto overscroll-x-contain border-t border-black/[0.06]">
      <div className="[--label:8.5rem] sm:[--label:15rem]" style={{ minWidth: `calc(var(--label) + ${total * DAY_PX}px)` }}>
        <div className="flex h-9 bg-[#f7f7f9] text-xs text-slate-500">
          <div className={`${labelCell} bg-[#f7f7f9]`}>คนไป ({people.length})</div>
          <div className="relative flex-1">
            {months.map((m) => (
              <span
                key={m}
                className="absolute inset-y-0 flex items-center justify-center"
                style={place(dayNo(`${m}-01`), dayNo(`${addMonths(m, 1)}-01`) - 1)!}
              >
                {monthLabel(m)}
              </span>
            ))}
            {grid}
          </div>
        </div>

        {people.map((m, i) => {
          const mine = m.id === meId;
          const editable = canEdit(m);
          const ranges = votes[m.id] ?? [];
          const bg = i % 2 ? "bg-[#fafafb]" : "bg-white";
          const live = drag?.memberId === m.id ? dragRange(drag) : null;
          const name = (
            <>
              <Avatar name={m.name} />
              <span className="min-w-0 truncate text-sm font-medium">{m.name}</span>
              {mine && <span className="shrink-0 text-xs text-slate-400">(ฉัน)</span>}
              <span className="ml-auto flex shrink-0 items-center gap-1">
                {editable && <PencilIcon className="size-3.5 text-slate-400" />}
                {ranges.length > 0 && (
                  <span className="flex size-4 items-center justify-center rounded-full bg-[#34c759] text-white max-sm:hidden" title="โหวตแล้ว"><CheckIcon className="size-3" /></span>
                )}
              </span>
            </>
          );
          return (
            <div key={m.id} className={`flex h-12 border-t border-black/[0.04] ${bg}`}>
              {editable ? (
                <button type="button" onClick={() => onEdit(m)} aria-label={`เลือกช่วงที่ ${m.name} ว่าง`} className={`${labelCell} ${bg} text-left hover:text-sky-700`}>{name}</button>
              ) : (
                <div className={`${labelCell} ${bg}`}>{name}</div>
              )}
              <div className={`relative flex-1 select-none ${editable ? "cursor-crosshair" : ""}`} {...(editable ? trackEvents(m) : {})}>
                {grid}
                {ranges.map((r) => {
                  const at = place(dayNo(r.start), dayNo(r.end));
                  return at && (
                    <span
                      key={r.start}
                      title={`${m.name} ว่าง ${rangeLabel(r)}`}
                      style={at}
                      className={`absolute inset-y-2.5 flex items-center overflow-hidden rounded-[5px] border-x-2 px-1.5 text-[11px] font-medium whitespace-nowrap ${
                        mine ? "border-sky-600 bg-sky-600/20 text-sky-800" : "border-[#5856d6] bg-[#5856d6]/20 text-[#3634a3]"
                      }`}
                    >
                      {rangeDays(r) * DAY_PX > 90 && rangeLabel(r)}
                    </span>
                  );
                })}
                {live && (
                  <span style={place(dayNo(live.start), dayNo(live.end))!} className="pointer-events-none absolute inset-y-1.5 z-[5] rounded-[5px] border-2 border-sky-600 bg-sky-600/25">
                    <span className="absolute -top-1 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white">{rangeLabel(live)}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <div className="flex h-12 border-t border-black/[0.08] bg-[#f3faf5]">
          <div className={`${labelCell} bg-[#f3faf5] text-sm font-medium text-[#248a3d]`}><PeopleIcon className="size-5 shrink-0" />ว่างตรงกัน</div>
          <div className="relative flex-1">
            {grid}
            {runs.map((r) => (
              <span
                key={r.a}
                title={`${rangeLabel({ start: dayISO(r.a), end: dayISO(r.b) })} ว่าง ${r.count}/${people.length} คน`}
                style={{ ...place(r.a, r.b)!, backgroundColor: `rgb(52 199 89 / ${0.15 + 0.85 * (r.count / people.length) ** 2})` }}
                className="absolute inset-y-2.5 flex items-center justify-center overflow-hidden text-[11px] font-semibold text-[#0f4d20] tabular-nums"
              >
                {(r.b - r.a + 1) * DAY_PX >= 12 && r.count}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

type Dialog = { kind: "period" } | { kind: "ranges"; memberId: number; day?: number } | { kind: "apply"; range: DateRange } | null;

/** /trips/[id]/vote: find a date for a trip that doesn't have one yet. */
export function DateVote({
  trip, members, meId, votes: saved, today,
}: {
  trip: Trip;
  members: Member[];
  meId: number;
  votes: Votes;
  today: string;
}) {
  const [votes, applyVotes] = useOptimistic(saved, (cur, u: { memberId: number; ranges: DateRange[] }) => ({ ...cur, [u.memberId]: u.ranges }));
  const [dialog, setDialog] = useState<Dialog>(null);
  const [joining, startJoin] = useTransition();

  // My own row first, then everyone by name.
  const people = useMemo(
    () =>
      members
        .filter((m) => trip.participant_ids.includes(m.id))
        .sort((a, b) => Number(b.id === meId) - Number(a.id === meId) || a.name.localeCompare(b.name, "th")),
    [members, trip.participant_ids, meId],
  );
  const names = new Map(members.map((m) => [m.id, m.name]));
  const period: VotePeriod | null = trip.vote_from && trip.vote_to ? { from: trip.vote_from, to: trip.vote_to, days: trip.vote_days ?? 1 } : null;
  const canEdit = (m: Member) => m.id === meId || !m.linked;

  const setRanges = (memberId: number, ranges: DateRange[]) =>
    startTransition(async () => {
      applyVotes({ memberId, ranges });
      const err = await saveVotes(trip.id, memberId, ranges);
      if (err) alert(err);
    });
  const closeDialog = () => setDialog(null);

  const dates = formatDateRange(trip.start_date, trip.end_date);
  const voted = people.filter((m) => votes[m.id]?.length).length;
  const suggestions: Suggestion[] = period
    ? suggestDates(votes, people.map((m) => m.id), Math.max(periodDays(period).first, dayNo(today)), periodDays(period).last, period.days)
    : [];
  const editing = dialog?.kind === "ranges" ? people.find((m) => m.id === dialog.memberId) : undefined;

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className={`${pageCls} space-y-5 py-5`}>
        <PageTitle
          back={{ href: `/?trip=${trip.id}`, label: "การ์ดทริป" }}
          title={<><span aria-hidden>{categoryOf(trip.category).emoji}</span> {trip.title}</>}
          subtitle={period ? `โหวตวันไป · ${monthLabel(period.from)} – ${monthLabel(period.to)} · ทริป ${period.days} วัน` : "โหวตวันไป"}
          actions={period && (
            <button onClick={() => setDialog({ kind: "period" })} className={`${ghostBtn} max-sm:px-2.5`} aria-label="เปลี่ยนช่วงเวลาคร่าวๆ">
              <CalendarIcon className="size-4" /><span className="max-sm:hidden">เปลี่ยนช่วงเวลา</span>
            </button>
          )}
        />

        {dates && (
          <p className="flex items-center gap-2 rounded-2xl bg-[#34c759]/12 px-4 py-3 text-sm text-[#248a3d]">
            <CheckIcon className="size-4 shrink-0" />ทริปนี้กำหนดวันแล้ว: {dates}
          </p>
        )}

        {!period ? (
          <section className={`${surfaceCls} max-w-xl p-5`}>
            <h2 className="text-[17px] font-semibold">อยากไปช่วงไหน</h2>
            <p className="mt-0.5 mb-4 text-sm text-slate-500">กำหนดช่วงเวลาคร่าวๆ ก่อน แล้วให้แต่ละคนเลือกวันที่ว่างในช่วงนี้</p>
            <PeriodForm trip={trip} today={today} />
          </section>
        ) : (
          <>
            {!trip.participant_ids.includes(meId) && (
              <div className={`${surfaceCls} flex flex-wrap items-center gap-3 p-4`}>
                <p className="min-w-0 flex-1 text-sm text-slate-600">คุณยังไม่ได้อยู่ในรายชื่อ “ใครไปบ้าง” ของทริปนี้ จึงยังโหวตไม่ได้</p>
                <button
                  disabled={joining}
                  onClick={() => startJoin(async () => {
                    const err = await joinTrip(trip.id);
                    if (err) alert(err);
                  })}
                  className={primaryBtn}
                >
                  <PlusIcon className="size-4" />{joining ? "กำลังเพิ่ม…" : "ฉันไปด้วย"}
                </button>
              </div>
            )}

            {people.length > 0 && (
              <section className={`${surfaceCls} overflow-hidden`}>
                <div className="px-5 pt-5 pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[17px] font-semibold">ใครว่างช่วงไหน</h2>
                    <span className={`${pillCls} bg-black/[0.05] text-slate-600`}>โหวตแล้ว {voted}/{people.length} คน</span>
                  </div>
                  <p className="text-sm text-slate-500">
                    <span className="pointer-coarse:hidden">ลากบนแถวของตัวเองเพื่อเลือกช่วงที่ว่าง หรือกดชื่อเพื่อเลือกวันที่</span>
                    <span className="hidden pointer-coarse:inline">แตะแถวของตัวเองเพื่อเลือกช่วงที่ว่าง เลื่อนตารางไปด้านข้างได้</span>
                    {" "}· ชื่อที่ยังไม่มีบัญชี ใครก็เลือกแทนได้
                  </p>
                </div>
                <Timeline
                  people={people}
                  votes={votes}
                  meId={meId}
                  period={period}
                  canEdit={canEdit}
                  onEdit={(m, day) => setDialog({ kind: "ranges", memberId: m.id, day })}
                  onAdd={(m, r) => setRanges(m.id, mergeRanges([...(votes[m.id] ?? []), r]))}
                />
              </section>
            )}

            {voted > 0 && (
              <section className={`${surfaceCls} p-5`}>
                <h2 className="text-[17px] font-semibold">ช่วงที่แนะนำ</h2>
                <p className="mb-3 text-sm text-slate-500">ช่วงที่คนว่างตรงกันมากที่สุด ติดกันอย่างน้อย {period.days} วัน</p>
                {suggestions.length === 0 ? (
                  <p className="rounded-2xl bg-slate-100/70 px-4 py-3 text-sm text-slate-600">ยังไม่มีช่วงที่ว่างติดกันถึง {period.days} วัน ลองเพิ่มช่วงที่ว่าง หรือลดจำนวนวันของทริป</p>
                ) : (
                  <ul className="grid gap-3 lg:grid-cols-3">
                    {suggestions.map((s, i) => {
                      const missing = people.filter((m) => !s.memberIds.includes(m.id));
                      return (
                        <li key={`${s.start}-${s.end}-${s.memberIds.join()}`} className={`flex flex-col gap-2 rounded-2xl p-4 ${i === 0 ? "bg-[#34c759]/12" : "bg-slate-100/70"}`}>
                          <p className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-lg font-semibold">{rangeLabel(s)}</span>
                            <span className="text-sm text-slate-500">{rangeDays(s)} วัน</span>
                          </p>
                          <p className="text-sm text-slate-600">
                            <b className={missing.length ? "" : "text-[#248a3d]"}>ว่าง {s.memberIds.length}/{people.length} คน</b>
                            {missing.length > 0 && <span className="text-slate-500"> · ขาด {missing.map((m) => names.get(m.id)).join(", ")}</span>}
                          </p>
                          <button onClick={() => setDialog({ kind: "apply", range: { start: s.start, end: s.end } })} className={`${i === 0 ? primaryBtn : ghostBtn} mt-auto self-start`}>ใช้วันนี้</button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {dialog?.kind === "period" && (
        <Modal title="ช่วงเวลาคร่าวๆ" onClose={closeDialog}>
          <div className="overflow-y-auto px-5 py-4"><PeriodForm trip={trip} today={today} onSaved={closeDialog} /></div>
        </Modal>
      )}
      {dialog?.kind === "ranges" && editing && period && (
        <Modal title={editing.id === meId ? "ฉันว่างช่วงไหนบ้าง" : `${editing.name} ว่างช่วงไหนบ้าง`} onClose={closeDialog} size="max-w-md">
          <RangesForm ranges={votes[editing.id] ?? []} {...periodDays(period)} day={dialog.day} onChange={(next) => setRanges(editing.id, next)} />
        </Modal>
      )}
      {dialog?.kind === "apply" && period && (
        <Modal title="ใช้วันนี้เป็นวันไป" onClose={closeDialog} size="max-w-md">
          <ApplyForm trip={trip} range={dialog.range} days={period.days} />
        </Modal>
      )}
    </div>
  );
}
