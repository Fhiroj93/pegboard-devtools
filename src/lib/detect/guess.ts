import type { BuiltId } from "@/lib/tools/registry";
import type { Kind } from "./kinds";

export interface Guess {
  tool: BuiltId;
  kind: Kind;
  /** From 0 to 1. */
  score: number;
  /** One short sentence for the paper tag. */
  reason: string;
}
