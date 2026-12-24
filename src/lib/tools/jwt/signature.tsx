"use client";

import { useEffect, useState } from "react";
import { Peg } from "@/components/bench/controls";
import { useField, useFlag } from "@/components/bench/tool-context";
import type { Token } from "./logic";
import { usesSecret, verifyToken, type Verdict } from "./verify";

const marks = { right: "M3 11l5 5L18 4", wrong: "M4 4l13 13M17 4L4 17", cannot: "M10.5 4v9M10.5 16v2" } as const;

/** Checks who signed the token. The key is used in this tab only and is left out of share links. */
export function Signature({ token }: { token: Token }) {
  const [key, setKey] = useField("key");
  const [base64, setBase64] = useFlag("key-base64");
  const [round, setRound] = useState<{ token: Token; key: string; base64: boolean; verdict: Verdict } | null>(null);
  const secret = usesSecret(String(token.header.alg ?? ""));

  useEffect(() => {
    if (!key.trim()) return;
    let gone = false;
    void verifyToken(token, key, base64).then((verdict) => !gone && setRound({ token, key, base64, verdict }));
    return () => {
      gone = true;
    };
  }, [token, key, base64]);

  const verdict = key.trim() && round?.token === token ? round.verdict : null;
  return (
    <section className="field" aria-labelledby="signature-title">
      <h2 id="signature-title" className="mb-2 text-[1.75rem] font-extrabold">
        Is the signature real?
      </h2>
      <label htmlFor="jwt-key">{secret ? "The shared secret" : "The public key"}</label>
      <textarea
        id="jwt-key"
        className="tray font-mono"
        rows={secret ? 2 : 5}
        value={key}
        onChange={(event) => setKey(event.target.value)}
        placeholder={secret ? "The secret that both sides know" : "PEM, certificate, JWK or JWKS"}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      {secret && <Peg label="The secret is Base64" checked={base64} onChange={setBase64} />}
      <p className="verdict" data-state={verdict?.state} role="status">
        {verdict && (
          <svg viewBox="0 0 21 21" aria-hidden focusable="false">
            <path d={marks[verdict.state]} />
          </svg>
        )}
        {verdict?.message ?? "The key stays in this tab and is never part of a link you copy."}
      </p>
    </section>
  );
}
