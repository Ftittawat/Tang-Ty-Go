/** Bingo caller (/bingo): one number and one question per draw. Standalone, like /draw. */

export const BINGO_MAX = 99;

/** The question is a copy, so editing the question file doesn't change what was already called. */
export type BingoDraw = { number: number; question: string; drawn_at: string };
