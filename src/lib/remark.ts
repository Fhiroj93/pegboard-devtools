/** Something that is allowed, but is often a mistake. Tools list these under the result. */
export interface Remark {
  text: string;
  /** Line in the input, counted from 1. */
  line?: number;
}
