export type ElementOffset = {
  top: number;
  left: number;
};

export function getOffset(element: HTMLElement): ElementOffset {
  let top = 0;
  let left = 0;
  let current: HTMLElement | null = element;
  while (current) {
    top += current.offsetTop || 0;
    left += current.offsetLeft || 0;
    current = current.offsetParent as HTMLElement | null;
  }
  return { top, left };
}

export function contains(parent: Element, child: Element | null): boolean {
  let current: Element | null = child;
  while (current) {
    if (current === parent) return true;
    current = current.parentElement;
  }
  return false;
}
