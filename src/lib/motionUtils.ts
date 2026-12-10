import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMouseInputActive = (): boolean => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const ds = document.documentElement.dataset.input;
  if (ds === 'touch') return false;
  if (ds === 'mouse') return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
};

/**
 * Touch-first gold tap ripple using DOM + CSS keyframe (no heavy JS libs).
 */
export function triggerGoldRipple(e: PointerEvent<HTMLElement>): void {
  if (prefersReducedMotion()) return;
  const target = e.currentTarget;
  const rect = target.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  const span = document.createElement('span');
  span.className = 'axp-ripple-circle';
  span.style.left = `${x}px`;
  span.style.top = `${y}px`;
  target.appendChild(span);

  window.setTimeout(() => {
    span.remove();
  }, 540);
}

/**
 * Feature-detected silent haptic feedback on touch submission success.
 */
export function triggerSuccessHaptic(): void {
  if (typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(12);
    } catch {
      // Fail silently on unsupported platforms (e.g. iOS Safari)
    }
  }
}

/**
 * Desktop-only 3D tilt (<= 6deg) + cursor spotlight glow + subtle shimmer.
 * Strictly gated behind mouse input mode and (hover: hover) and (pointer: fine).
 */
export function handleDesktopCardMove(e: MouseEvent<HTMLElement>): void {
  if (!isMouseInputActive() || prefersReducedMotion()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const px = (e.clientX - rect.left) / rect.width;
  const py = (e.clientY - rect.top) / rect.height;

  const ry = (px - 0.5) * 10; // max ~5 deg
  const rx = (0.5 - py) * 10; // max ~5 deg

  el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
  el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  el.style.setProperty('--rx', `${Math.max(-6, Math.min(6, rx)).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${Math.max(-6, Math.min(6, ry)).toFixed(2)}deg`);
}

export function resetDesktopCardTilt(e: MouseEvent<HTMLElement>): void {
  const el = e.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}

/**
 * Desktop-only subtle magnetic button pull (<= 8px).
 */
export function handleDesktopMagneticMove(e: MouseEvent<HTMLElement>): void {
  if (!isMouseInputActive() || prefersReducedMotion()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
  const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 14;
  const clampedX = Math.max(-8, Math.min(8, dx));
  const clampedY = Math.max(-8, Math.min(8, dy));
  el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
}

export function resetDesktopMagnetic(e: MouseEvent<HTMLElement>): void {
  e.currentTarget.style.transform = '';
}

/**
 * Progressive View Transitions API helper with safe direct fallback.
 */
export function runViewTransition(callback: () => void): void {
  if (
    !prefersReducedMotion() &&
    typeof document !== 'undefined' &&
    'startViewTransition' in document
  ) {
    (document as Document & { startViewTransition: (cb: () => void) => void }).startViewTransition(
      callback
    );
    return;
  }
  callback();
}

/**
 * Submit form via Ctrl+Enter / Cmd+Enter from textareas.
 */
export function handleTextareaCtrlEnter(e: KeyboardEvent<HTMLTextAreaElement>): void {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  }
}
