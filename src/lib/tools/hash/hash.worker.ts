import { HashDesk, type Hashes } from "./logic";

export interface FileOrder {
  file: File;
  key: string | null;
}
export type FileNews = { done: number } | { hashes: Hashes } | { failed: true };

const PIECE = 4_000_000;

/** Reads a file in pieces, so that even one of many gigabytes never has to fit into memory. */
self.onmessage = async ({ data: { file, key } }: MessageEvent<FileOrder>) => {
  const tell = (news: FileNews) => self.postMessage(news);
  try {
    const desk = new HashDesk(key === null ? null : new TextEncoder().encode(key));
    for (let at = 0; at < file.size; at += PIECE) {
      desk.add(new Uint8Array(await file.slice(at, at + PIECE).arrayBuffer()));
      tell({ done: Math.min(1, (at + PIECE) / file.size) });
    }
    tell({ hashes: desk.finish() });
  } catch {
    tell({ failed: true });
  }
};
