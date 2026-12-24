import { useSyncExternalStore } from "react";

const STORAGE_KEY = "kormobazar_ring";
const listeners = new Set<() => void>();
let audio: AudioContext | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const readEnabled = () => localStorage.getItem(STORAGE_KEY) !== "off";

/** Whether a new work request makes a sound. On by default. */
export function useRingEnabled(): [boolean, (enabled: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, readEnabled, () => true);
  return [
    enabled,
    (next) => {
      localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
      listeners.forEach((listener) => listener());
    },
  ];
}

/** Browsers allow sound only after a tap, so call this from any tap in the app. */
export function unlockRing(): void {
  audio ??= new AudioContext();
  void audio.resume();
}

/** Two rising notes and a vibration. */
export function ring(): void {
  navigator.vibrate?.([300, 150, 300]);
  if (!audio || !readEnabled()) return;
  [660, 880].forEach((frequency, i) => {
    const at = audio!.currentTime + i * 0.25;
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.3, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
    tone.connect(volume).connect(audio!.destination);
    tone.start(at);
    tone.stop(at + 0.4);
  });
}
