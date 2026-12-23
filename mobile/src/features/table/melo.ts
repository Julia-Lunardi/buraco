import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * "MELÔ!" (from "melou": it's ruined). In Brazil, a frustrated player yells it and flips the
 * table. An easter egg: with the app in Portuguese, a double tap on the top of the table shakes
 * it and throws all the cards in the air, as if it had been turned over; they fall anywhere
 * on it, some with the back up, and then go back to their places. The server passes it on, so everyone at
 * the table sees it, in any language, and whoever is away sees it when they open the table.
 */
export interface Melo {
  /** Which flip of this table it is (1, 2, …): each phone plays each one once. */
  n: number;
  /** Who did it. */
  seat: number;
}

/** The flip still to be played here. `seen` is the last one this phone played (null: not read yet). */
export const meloDue = (melo: Melo | null | undefined, seen: number | null): Melo | null =>
  melo && seen !== null && melo.n > seen ? melo : null;

/** Plays the table's last flip once on this phone, as soon as the table is in view (`ready`). */
export function useMelo(tableId: string, melo: Melo | null | undefined, ready: boolean) {
  const key = `meloSeen:${tableId}`;
  const [seen, setSeen] = useState<number | null>(null);
  const [playing, setPlaying] = useState<Melo | null>(null);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key).catch(() => null).then((raw) => { if (alive) setSeen(Number(raw) || 0); });
    return () => { alive = false; };
  }, [key]);

  const due = meloDue(melo, seen);
  if (due && ready && !playing) {
    setPlaying(due);
    setSeen(due.n);
  }
  useEffect(() => {
    if (playing) void AsyncStorage.setItem(key, String(playing.n)).catch(() => {});
  }, [key, playing]);

  const done = useCallback(() => setPlaying(null), []);
  return { playing, done };
}

const DOUBLE_TAP_MS = 350;

/** An onPress that calls `action` on the second of two quick taps. */
export function useDoubleTap(action: () => void) {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    const twice = now - last.current < DOUBLE_TAP_MS;
    last.current = twice ? 0 : now;
    if (twice) action();
  };
}
