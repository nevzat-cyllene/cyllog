/** HTML boot splash lives outside #root so React never replaces it with a bare logo frame. */
export function dismissBootSplash(): void {
  const el = document.getElementById("boot-splash");
  if (!el || el.dataset.dismissing === "1") return;
  el.dataset.dismissing = "1";
  el.style.transition = "opacity 0.28s ease";
  el.style.opacity = "0";
  el.style.pointerEvents = "none";
  window.setTimeout(() => {
    el.remove();
  }, 300);
}

export function bootSplashVisible(): boolean {
  return Boolean(document.getElementById("boot-splash"));
}
