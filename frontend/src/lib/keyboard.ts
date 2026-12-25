import { useSyncExternalStore } from "react";

/** More than a browser's address bar takes when it slides in, less than any keyboard. */
const KEYBOARD_MIN_PX = 150;
const NO_KEYBOARD = ["checkbox", "radio", "button", "submit", "file", "range", "color"];

// The tallest view seen at this width is the one without a keyboard. Works whether or not the browser resizes the page.
let tallest = 0;
let width = 0;

function isTyping(element: Element | null): boolean {
  return element instanceof HTMLTextAreaElement || (element instanceof HTMLInputElement && !NO_KEYBOARD.includes(element.type));
}

function isKeyboardOpen(): boolean {
  const view = window.visualViewport;
  if (!view) return false;
  const pageWidth = document.documentElement.clientWidth;
  if (pageWidth !== width) {
    width = pageWidth;
    tallest = 0;
  }
  const height = view.height * view.scale;
  tallest = Math.max(tallest, height);
  return tallest - height > KEYBOARD_MIN_PX && isTyping(document.activeElement);
}

function subscribe(onChange: () => void) {
  window.visualViewport?.addEventListener("resize", onChange);
  document.addEventListener("focusin", onChange);
  document.addEventListener("focusout", onChange);
  return () => {
    window.visualViewport?.removeEventListener("resize", onChange);
    document.removeEventListener("focusin", onChange);
    document.removeEventListener("focusout", onChange);
  };
}

/** True while the phone's keyboard covers the screen. Bottom bars hide then, or they would ride on top of it. */
export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, isKeyboardOpen, () => false);
}
