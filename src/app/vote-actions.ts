"use server";

import { revalidatePath } from "next/cache";
import * as store from "@/lib/db";
import { requireBoard, writeBlocked } from "@/lib/viewer";
import { dayNo, mergeRanges, periodError, VOTE_RANGES_MAX, type DateRange, type VotePeriod } from "@/lib/votes";

/** Every action returns an error to show, or null. */
type Result = Promise<string | null>;

const NO_TRIP = "ไม่พบทริปนี้ — อาจถูกลบไปแล้ว";

/** Signed in, allowed to write, and the trip is on the open board — or the reason why not. */
async function openTrip(tripId: number) {
  const ctx = await requireBoard();
  const blocked = writeBlocked(ctx.viewer, ctx.board.id, "date_vote");
  if (blocked) return { error: blocked };
  const trip = store.getTrip(Number(tripId), ctx.board.id);
  return trip ? { ...ctx, trip } : { error: NO_TRIP };
}

function refresh(tripId: number) {
  revalidatePath(`/trips/${tripId}/vote`);
  revalidatePath("/");
}

const isRange = (r: DateRange) => dayNo(String(r?.start)) <= dayNo(String(r?.end));

export async function saveVotePeriod(tripId: number, input: VotePeriod): Result {
  const t = await openTrip(tripId);
  if (t.error !== undefined) return t.error;
  const period = { from: String(input.from), to: String(input.to), days: Number(input.days) };
  const error = periodError(period);
  if (error) return error;
  store.setVotePeriod(t.trip.id, period);
  refresh(t.trip.id);
  return null;
}

/** Replaces everything one person picked. People edit their own row; names without an account are anyone's. */
export async function saveVotes(tripId: number, memberId: number, ranges: DateRange[]): Result {
  const t = await openTrip(tripId);
  if (t.error !== undefined) return t.error;
  const member = store.listMembers(t.board.id).find((m) => m.id === Number(memberId));
  if (!member || !t.trip.participant_ids.includes(member.id)) return "ชื่อนี้ไม่ได้อยู่ในรายชื่อคนไป — ลองรีเฟรชหน้า";
  if (member.id !== t.me.id && member.linked) return "แก้ได้เฉพาะช่วงเวลาของตัวเอง";
  if (!Array.isArray(ranges) || !ranges.every(isRange)) return "ช่วงวันที่ไม่ถูกต้อง";
  const merged = mergeRanges(ranges);
  if (merged.length > VOTE_RANGES_MAX) return `เลือกได้ไม่เกิน ${VOTE_RANGES_MAX} ช่วง`;
  store.setVotes(t.trip.id, member.id, merged);
  refresh(t.trip.id);
  return null;
}

/** "ฉันไปด้วย": adds the viewer to the trip so they get a row. */
export async function joinTrip(tripId: number): Result {
  const t = await openTrip(tripId);
  if (t.error !== undefined) return t.error;
  store.addParticipant(t.trip.id, t.me.id);
  refresh(t.trip.id);
  return null;
}

/** Makes the agreed days the trip's real dates. */
export async function applyVotedDates(tripId: number, range: DateRange): Result {
  const t = await openTrip(tripId);
  if (t.error !== undefined) return t.error;
  if (!isRange(range)) return "ช่วงวันที่ไม่ถูกต้อง";
  store.setTripDates(t.trip.id, range.start, range.end);
  refresh(t.trip.id);
  return null;
}
