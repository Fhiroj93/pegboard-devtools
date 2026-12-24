/** Puts text at the cursor in the way typing does, so the browser's own undo keeps working. */
export function typeIn(field: HTMLTextAreaElement, text: string) {
  if (document.execCommand(text ? "insertText" : "delete", false, text)) return;
  field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Replaces one part of the text and selects something inside the new part. */
export interface Edit {
  from: number;
  to: number;
  text: string;
  /** What is selected afterwards, counted from the start of the whole text. */
  select: readonly [number, number];
}

export function applyEdit(field: HTMLTextAreaElement, { from, to, text, select }: Edit) {
  field.focus();
  field.setSelectionRange(from, to);
  typeIn(field, text);
  field.setSelectionRange(...select);
}
