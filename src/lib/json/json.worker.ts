import { workOn, type JsonQuestion } from "./work";

self.onmessage = ({ data }: MessageEvent<JsonQuestion>) => {
  const answer = workOn(data);
  const { doc } = answer;
  if (!doc) return self.postMessage(answer);
  // The page already has the text. The lists change hands without being copied.
  const lists = [doc.kind, doc.start, doc.end, doc.keyStart, doc.keyEnd, doc.parent, doc.depth, doc.next, doc.size].map((list) => list.buffer as ArrayBuffer);
  self.postMessage({ ...answer, doc: { ...doc, text: "" } }, { transfer: lists });
};
