import type { Cq } from "@/lib/exam/bank";
import type { Attempt, Mode, QuizQuestion } from "@/lib/exam/engine";

export type QuizSession = {
  title: string;
  kind: Attempt["kind"];
  mode: Mode;
  questions: QuizQuestion[];
  /** time limit in seconds, null for untimed practice */
  seconds: number | null;
  /** builds a fresh paper for "try again"; fixed papers (model and live tests) leave it out */
  rebuild?: () => QuizQuestion[];
  live?: boolean;
};
export type CqSession = { cq: Cq; mode: Mode };
