/** A positive result means a browser copy operation actually succeeded. */
export async function copyErrorText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Embedded browsers may deny the Clipboard API while allowing a user copy.
  }
  if (typeof document === 'undefined' || !document.body || typeof document.execCommand !== 'function') return false;

  const focused = document.activeElement;
  const selection = document.getSelection();
  const ranges: Range[] = [];
  if (selection) {
    for (let index = 0; index < selection.rangeCount; index++) ranges.push(selection.getRangeAt(index).cloneRange());
  }
  const input = focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement ? focused : undefined;
  const inputSelection = input ? {
    start: input.selectionStart,
    end: input.selectionEnd,
    direction: input.selectionDirection,
  } : undefined;
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.tabIndex = -1;
  field.setAttribute('aria-hidden', 'true');
  Object.assign(field.style, {
    position: 'fixed', top: '0', left: '0', width: '1px', height: '1px',
    opacity: '0', pointerEvents: 'none', userSelect: 'text', webkitUserSelect: 'text',
  });
  try {
    document.body.appendChild(field);
    field.focus({ preventScroll: true });
    field.select();
    field.setSelectionRange(0, field.value.length);
    return document.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    field.remove();
    try {
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
      if (input && inputSelection && inputSelection.start !== null && inputSelection.end !== null) {
        input.setSelectionRange(inputSelection.start, inputSelection.end, inputSelection.direction ?? undefined);
      } else if (selection) {
        selection.removeAllRanges();
        for (const range of ranges) selection.addRange(range);
      }
    } catch {
      // Restoring a selection must not change the result of the completed copy.
    }
  }
}
