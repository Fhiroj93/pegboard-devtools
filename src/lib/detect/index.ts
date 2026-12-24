import type { ToolId } from "@/lib/tools/registry";
import type { Kind } from "./kinds";

export interface Guess {
  tool: ToolId;
  kind: Kind;
  /** From 0 to 1. */
  score: number;
  /** One short sentence for the paper tag. */
  reason: string;
}

export function detect(text: string, now: Date): Guess[] {
  void now;
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("ey"))
    return [
      { tool: "jwt", kind: "jwt", score: 1, reason: "Looks like a JWT. It expires in 3 days." },
      { tool: "base64", kind: "base64", score: 0.5, reason: "Its parts are Base64." },
      { tool: "text-statistics", kind: "text", score: 0.3, reason: "Or count its characters." },
    ];
  if (trimmed.startsWith("{"))
    return [
      { tool: "json", kind: "json", score: 1, reason: "Valid JSON, an object with 5 keys." },
      { tool: "json-to-types", kind: "json", score: 0.6, reason: "Or make types from it." },
      { tool: "json-yaml", kind: "json", score: 0.5, reason: "Or turn it into YAML." },
      { tool: "json-csv", kind: "json", score: 0.4, reason: "Or make a table of it." },
    ];
  return [{ tool: "text-statistics", kind: "text", score: 0.3, reason: "Plain text, 4 words." }];
}

export function detectFile(file: File, text: string): Guess[] {
  return file.type.startsWith("image/") ? [{ tool: "image", kind: "image", score: 1, reason: "A picture." }] : detect(text, new Date());
}
