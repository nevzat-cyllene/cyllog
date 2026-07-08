type ScrollSnapshot = { el: Element; top: number; left: number };

function isScrollable(el: Element): boolean {
  if (el === document.documentElement || el === document.body) return true;
  const style = window.getComputedStyle(el);
  const oy = style.overflowY;
  const ox = style.overflowX;
  return /(auto|scroll|overlay)/.test(oy) || /(auto|scroll|overlay)/.test(ox);
}

function captureScrollPositions(from: HTMLElement): { windowX: number; windowY: number; chain: ScrollSnapshot[] } {
  const chain: ScrollSnapshot[] = [];
  const seen = new Set<Element>();

  const push = (el: Element) => {
    if (seen.has(el)) return;
    seen.add(el);
    chain.push({
      el,
      top: el === document.documentElement ? window.scrollY : (el as HTMLElement).scrollTop,
      left: el === document.documentElement ? window.scrollX : (el as HTMLElement).scrollLeft,
    });
  };

  push(document.documentElement);
  if (document.body) push(document.body);

  let node: HTMLElement | null = from.parentElement;
  while (node) {
    if (isScrollable(node)) push(node);
    node = node.parentElement;
  }

  return { windowX: window.scrollX, windowY: window.scrollY, chain };
}

function restoreScrollPositions(windowX: number, windowY: number, chain: ScrollSnapshot[]) {
  for (const snap of chain) {
    if (snap.el === document.documentElement) continue;
    const el = snap.el as HTMLElement;
    el.scrollTop = snap.top;
    el.scrollLeft = snap.left;
  }
  window.scrollTo(windowX, windowY);
}

/** Auto-grow textarea height without jumping page or modal scroll. */
export function resizeTextareaPreservingScroll(el: HTMLTextAreaElement) {
  const saved = captureScrollPositions(el);
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
  restoreScrollPositions(saved.windowX, saved.windowY, saved.chain);
}
