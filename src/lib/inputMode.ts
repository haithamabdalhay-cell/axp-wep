import { useEffect, useState } from 'react';

export type InputMode = 'touch' | 'mouse';

const INPUT_EVENT = 'axp-input-mode-change';

export function detectInitialInputMode(): InputMode {
  if (typeof window === 'undefined') return 'touch';
  if (document.documentElement.dataset.input === 'mouse') return 'mouse';
  if (document.documentElement.dataset.input === 'touch') return 'touch';
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  return fineHover ? 'mouse' : 'touch';
}

export function setInputModeAttr(mode: InputMode): void {
  if (typeof document === 'undefined') return;
  if (document.documentElement.dataset.input !== mode) {
    document.documentElement.dataset.input = mode;
    window.dispatchEvent(new CustomEvent<InputMode>(INPUT_EVENT, { detail: mode }));
  }
}

let listenersBound = false;

export function initInputModeDetection(): () => void {
  if (typeof window === 'undefined') return () => {};

  const initial = detectInitialInputMode();
  document.documentElement.dataset.input = initial;

  if (listenersBound) return () => {};
  listenersBound = true;

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      setInputModeAttr('mouse');
    } else if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      setInputModeAttr('touch');
    }
  };

  const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const onMediaChange = () => {
    setInputModeAttr(mqFine.matches ? 'mouse' : 'touch');
  };

  window.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
  mqFine.addEventListener('change', onMediaChange);

  return () => {
    listenersBound = false;
    window.removeEventListener('pointerdown', onPointerDown, { capture: true });
    mqFine.removeEventListener('change', onMediaChange);
  };
}

export function useInputMode(): InputMode {
  const [mode, setMode] = useState<InputMode>(() => detectInitialInputMode());

  useEffect(() => {
    const sync = () => setMode(detectInitialInputMode());
    sync();

    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<InputMode>).detail;
      if (detail === 'mouse' || detail === 'touch') {
        setMode(detail);
      } else {
        sync();
      }
    };

    window.addEventListener(INPUT_EVENT, onCustom);
    return () => window.removeEventListener(INPUT_EVENT, onCustom);
  }, []);

  return mode;
}
