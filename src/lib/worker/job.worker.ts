import { jobs, type JobName } from "./jobs";

/** One worker for every tool. It loads only the module of the job it is asked to do. */
self.onmessage = async ({ data }: MessageEvent<{ job: JobName; question: never }>) => {
  try {
    const work = await jobs[data.job]();
    self.postMessage(work(data.question));
  } catch (error) {
    // Thrown outside the promise, so that the page hears about it.
    setTimeout(() => {
      throw error;
    });
  }
};
