"use client";

import { useMemo } from "react";
import { useAnswer } from "@/lib/worker/use-answer";
import { workOn, type JsonAnswer, type JsonQuestion } from "./work";

/** Up to this length the answer is there before the next frame, so a worker would only add delay. */
const SMALL = 150_000;
const makeWorker = () => new Worker(new URL("./json.worker.ts", import.meta.url));

export function useJson({ text, path, indent, sort }: JsonQuestion): JsonAnswer & { busy: boolean } {
  const question = useMemo(() => ({ text, path, indent, sort }), [text, path, indent, sort]);
  const small = text.length <= SMALL;
  const quick = useMemo(() => (small ? workOn(question) : null), [small, question]);
  const { answer, busy } = useAnswer<JsonQuestion, JsonAnswer>(makeWorker, small ? null : question);
  return useMemo(() => {
    if (quick) return { ...quick, busy: false };
    if (!answer) return { doc: null, output: "", matches: null, summary: "", busy };
    return { ...answer, doc: answer.doc && { ...answer.doc, text }, busy };
  }, [quick, answer, busy, text]);
}
