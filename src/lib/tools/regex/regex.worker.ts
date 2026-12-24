import { runRegex, type RegexQuestion } from "./run";

self.onmessage = ({ data }: MessageEvent<RegexQuestion>) => self.postMessage(runRegex(data));
