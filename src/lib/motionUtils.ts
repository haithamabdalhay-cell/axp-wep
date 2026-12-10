import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Restrained touch ripple using DOM + CSS keyframe.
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
  }, 460);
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
      // Fail silently on unsupported platforms
    }
  }
}

/**
 * No-op stubs kept for compatible handler bindings without flashy 3D tilt/magnetic gimmicks.
 */
export function handleDesktopCardMove(_e: MouseEvent<HTMLElement>): void {}
export function resetDesktopCardTilt(_e: MouseEvent<HTMLElement>): void {}
export function handleDesktopMagneticMove(_e: MouseEvent<HTMLElement>): void {}
export function resetDesktopMagnetic(_e: MouseEvent<HTMLElement>): void {}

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
