// Shared (client + server) expense types and the bill-splitting math.
// Money is stored as integer satang (1 บาท = 100); what people transfer is rounded to whole baht (see settle).

export type Expense = {
  id: number;
  trip_id: number;
  title: string;
  amount: number; // satang
  payer_id: number | null;
  split_all: boolean; // หารเท่าทุกคนในทริป (follows the trip's people list)
  share_ids: number[]; // used when split_all is false
  paid_on: string | null; // YYYY-MM-DD; null on bills from before this was asked for
  created_by: number | null; // member who added it
  cleared: boolean; // already paid back separately: left out of the split
  created_at: string;
};

export const EXPENSE_TITLE_MAX = 120;
export const AMOUNT_MAX = 100_000_000 * 100;

/** "1,567.50" / "฿ 300" → satang, null if empty, NaN if not a valid positive amount. */
export function parseAmount(raw: string) {
  const s = raw.replace(/[,\s฿]/g, "");
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}

/** satang → "1,567.50" (no decimals when whole baht). */
export function formatBaht(satang: number) {
  const whole = satang % 100 === 0;
  return (satang / 100).toLocaleString("th-TH", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** satang → "1,567.50" for an input's defaultValue (no thousands separator). */
export const amountInput = (satang: number) => (satang % 100 === 0 ? String(satang / 100) : (satang / 100).toFixed(2));

/** Who splits this expense: everyone in the pool, or the ticked people. */
export const sharersOf = (e: Expense, pool: number[]) => (e.split_all ? pool : e.share_ids);

/**
 * Equal split in satang. Leftover satang go one each to the first sharers (by id),
 * so the parts always add back up to the amount.
 */
export function splitAmount(amount: number, sharers: number[]): Map<number, number> {
  const ids = [...new Set(sharers)].sort((a, b) => a - b);
  const out = new Map<number, number>();
  if (ids.length === 0) return out;
  const base = Math.floor(amount / ids.length);
  const extra = amount - base * ids.length;
  ids.forEach((id, i) => out.set(id, base + (i < extra ? 1 : 0)));
  return out;
}

/**
 * Who "หารเท่าทุกคน" means: the trip's people, or the whole gang while nobody is picked yet.
 * `memberIds` = everyone on the board (people removed from it don't count).
 */
export function splitPool(participantIds: number[], memberIds: number[]) {
  const known = new Set(memberIds);
  const goers = participantIds.filter((id) => known.has(id));
  return goers.length ? goers : memberIds;
}

export type Balance = {
  member_id: number;
  paid: number; // จ่ายไปแล้ว
  owed: number; // ส่วนที่ต้องจ่ายจริง (nearest satang)
  net: number; // paid - owed in whole baht (see roundNets): บวก = ได้คืน, ลบ = ต้องจ่ายเพิ่ม
};

export type Settlement = {
  total: number; // every expense
  cleared: number; // the part of `total` ticked as cleared, not split any more
  balances: Balance[];
  /** Expenses nobody is splitting (or with no payer) — they can't be settled until fixed. */
  unsplit: number[];
  transfers: { from: number; to: number; amount: number }[];
};

/** One card on /expenses: a trip that has at least one expense. */
export type BillSummary = {
  trip_id: number;
  total: number; // satang
  expense_count: number;
  people_count: number; // everyone in the split pool, plus anyone else who paid or split
  pending_count: number; // still have to pay / get money back, not ticked "เคลียร์แล้ว"
  unsplit_count: number; // no payer or nobody splitting
};

/** Cleared expenses only count towards the totals; the rest decide who pays whom. */
export function settle(expenses: Expense[], pool: number[]): Settlement {
  const acc = new Map<number, Balance>();
  const get = (id: number) => {
    let b = acc.get(id);
    if (!b) acc.set(id, (b = { member_id: id, paid: 0, owed: 0, net: 0 }));
    return b;
  };
  for (const id of pool) get(id);

  const unsplit: number[] = [];
  let total = 0;
  let cleared = 0;
  for (const e of expenses) {
    total += e.amount;
    if (e.cleared) {
      cleared += e.amount;
      continue;
    }
    const sharers = new Set(sharersOf(e, pool));
    if (sharers.size === 0 || e.payer_id === null) {
      unsplit.push(e.id);
      continue;
    }
    get(e.payer_id).paid += e.amount;
    // Exact shares, not splitAmount's: its leftover satang would show up as debts nobody has.
    for (const id of sharers) get(id).owed += e.amount / sharers.size;
  }

  const balances = [...acc.values()];
  roundNets(balances);
  for (const b of balances) b.owed = Math.round(b.owed);

  return { total, cleared, balances, unsplit, transfers: minimalTransfers(balances) };
}

/**
 * Sets every `net` to whole baht, still adding up to zero, so that whoever paid up front never
 * gets back less than their exact amount: both sides are rounded up, then the side that came out
 * short is topped up one baht at a time, biggest amount first.
 */
function roundNets(balances: Balance[]) {
  const EPS = 1e-4; // float noise from dividing, in baht
  const sides = [1, -1].map((sign) => {
    const people = balances
      .map((b) => ({ b, exact: (sign * (b.paid - b.owed)) / 100 }))
      .filter((p) => p.exact > EPS)
      .sort((x, y) => y.exact - x.exact)
      .map((p) => ({ ...p, baht: Math.ceil(p.exact - EPS) }));
    return { sign, people, sum: people.reduce((n, p) => n + p.baht, 0) };
  });
  const target = Math.max(...sides.map((s) => s.sum));
  for (const b of balances) b.net = 0;
  for (const { sign, people, sum } of sides) {
    for (let i = 0; i < target - sum && people.length > 0; i++) people[i % people.length].baht++;
    for (const p of people) p.b.net = sign * p.baht * 100;
  }
}

/** Greedy: biggest debtor pays biggest creditor until everyone is square. */
function minimalTransfers(balances: Balance[]) {
  const debtors = balances.filter((b) => b.net < 0).map((b) => ({ id: b.member_id, left: -b.net }));
  const creditors = balances.filter((b) => b.net > 0).map((b) => ({ id: b.member_id, left: b.net }));
  debtors.sort((a, b) => b.left - a.left);
  creditors.sort((a, b) => b.left - a.left);

  const out: Settlement["transfers"] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].left, creditors[j].left);
    out.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].left -= amount;
    creditors[j].left -= amount;
    if (debtors[i].left === 0) i++;
    if (creditors[j].left === 0) j++;
  }
  return out;
}
