/** Bytes as they stand in a hex viewer: the position, sixteen bytes, and the letters they would be. */
export function hexDump(bytes: Uint8Array, start = 0): string {
  const lines: string[] = [];
  for (let at = 0; at < bytes.length; at += 16) {
    const row = bytes.subarray(at, at + 16);
    let hex = "";
    let letters = "";
    for (let i = 0; i < 16; i++) {
      if (i === 8) hex += " ";
      hex += i < row.length ? `${row[i].toString(16).padStart(2, "0")} ` : "   ";
      if (i < row.length) letters += row[i] >= 32 && row[i] < 127 ? String.fromCharCode(row[i]) : ".";
    }
    lines.push(`${(start + at).toString(16).padStart(8, "0")}  ${hex} ${letters}`);
  }
  return lines.join("\n");
}
