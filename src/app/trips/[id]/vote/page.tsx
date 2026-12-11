import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DateVote } from "@/components/date-vote";
import { FeatureOff } from "@/components/feature-off";
import { getTrip, listMembers, listVotes } from "@/lib/db";
import { boardPage, getBoardContext, getFeatures } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/trips/[id]/vote">): Promise<Metadata> {
  const ctx = await getBoardContext();
  const trip = ctx ? getTrip(Number((await props.params).id), ctx.board.id) : null;
  return { title: `โหวตวันไป${trip ? ` · ${trip.title}` : ""} · Tang-Ty Go` };
}

export default async function VotePage(props: PageProps<"/trips/[id]/vote">) {
  const { board, me } = await boardPage();
  if (!(await getFeatures()).date_vote) return <FeatureOff feature="date_vote" />;
  const trip = getTrip(Number((await props.params).id), board.id);
  if (!trip) notFound();
  // The server may run in UTC; "today" is the gang's.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
  return <DateVote trip={trip} members={listMembers(board.id)} meId={me.id} votes={listVotes(trip.id)} today={today} />;
}
