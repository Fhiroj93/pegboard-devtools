"use client";

import { useMemo, useState } from "react";
import type { JobName } from "./jobs";
import { useAnswer } from "./use-answer";

/** Up to this many characters the answer is there before the next frame, so a worker would only add delay. */
const SMALL = 120_000;
const makeWorker = () => new Worker(new URL("./job.worker.ts", import.meta.url));

/** Keeps the same object for as long as the values in it are the same. */
function useSame<T extends object>(value: T): T {
  const [kept, keep] = useState(value);
  const same = (Object.keys(value) as (keyof T)[]).every((key) => Object.is(value[key], kept[key]));
  if (!same) keep(value);
  return same ? kept : value;
}

const sizeOf = (question: object) => Object.values(question).reduce((sum: number, value: unknown) => sum + (typeof value === "string" ? value.length : 0), 0);

interface Work<Answer> {
  answer: Answer | undefined;
  /** A newer answer is on its way. */
  busy: boolean;
  failed?: "slow" | "broken";
}

/**
 * Runs a function of the tool's logic. Small input is answered right here, big input in a worker, so the
 * page never stops. `job` is the name of the same function in jobs.ts.
 */
export function useWork<Question extends object, Answer>(job: JobName, work: (question: Question) => Answer, input: Question, small = SMALL): Work<Answer> {
  const question = useSame(input);
  const quick = sizeOf(question) <= small;
  const here = useMemo(() => (quick ? { answer: work(question) } : null), [quick, work, question]);
  const order = useMemo(() => (quick ? null : { job, question }), [quick, job, question]);
  const { answer, busy, failed } = useAnswer<{ job: JobName; question: Question }, Answer>(makeWorker, order);
  return here ? { answer: here.answer, busy: false } : { answer, busy, failed };
}
