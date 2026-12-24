const LINE = 22;

/**
 * Lets a preview follow the text field next to it. It compares lines, not percentages, so a long table on
 * one side does not push the other side away. Pieces of the preview carry their line in `data-line`.
 */
export class ScrollPair {
  private frame = 0;

  constructor(
    private readonly field: HTMLTextAreaElement,
    private readonly page: HTMLElement,
  ) {
    field.addEventListener("scroll", this.onScroll, { passive: true });
  }

  destroy() {
    this.field.removeEventListener("scroll", this.onScroll);
    cancelAnimationFrame(this.frame);
  }

  private readonly onScroll = () => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.follow());
  };

  /** Number of the line at the top of the field, with a fraction. */
  private topLine(): number {
    const { scrollTop } = this.field;
    // Wrapped lines have different heights. The hidden copy of the text behind the field knows them.
    const lines = this.field.parentElement?.querySelector(".editor-mirror")?.children;
    if (!lines?.length) return scrollTop / LINE + 1;
    let low = 0;
    let high = lines.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if ((lines[middle] as HTMLElement).offsetTop <= scrollTop) low = middle;
      else high = middle - 1;
    }
    const line = lines[low] as HTMLElement;
    return low + 1 + Math.max(0, (scrollTop - line.offsetTop) / line.offsetHeight);
  }

  private follow() {
    const { field, page } = this;
    if (field.scrollTop + field.clientHeight >= field.scrollHeight - 2) {
      page.scrollTop = page.scrollHeight;
      return;
    }
    const line = this.topLine();
    const pieces = [...page.children] as HTMLElement[];
    const next = pieces.findIndex((piece) => Number(piece.dataset.line) > line);
    const after = next < 0 ? undefined : pieces[next];
    const before = pieces[(next < 0 ? pieces.length : next) - 1];
    if (!before) {
      page.scrollTop = 0;
      return;
    }
    const from = Number(before.dataset.line);
    const part = after ? (line - from) / (Number(after.dataset.line) - from) : 0;
    const bottom = after ? after.offsetTop : before.offsetTop;
    page.scrollTop = before.offsetTop + (bottom - before.offsetTop) * part - 12;
  }
}
