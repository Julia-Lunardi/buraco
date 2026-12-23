/**
 * How the table's cards move in "MELÔ!", as plain functions of the time since it started, so
 * they can be tested without a screen. The table stays where it is: it only shakes. The cards
 * rattle, are thrown in the air as if someone had turned the table, fall anywhere on it (some
 * with the back up), lie there a moment, and then go back to their places.
 */

/** When the cards leave the table, in ms. */
export const THROW_AT = 600;
/** Cards don't leave all at once, nor stay up equally long. */
export const STAGGER_MS = 140;
const AIR_MIN_MS = 1150;
const AIR_MAX_MS = 1550;
export const FIRST_LANDS_AT = THROW_AT + AIR_MIN_MS;
export const LAST_LANDS_AT = THROW_AT + STAGGER_MS + AIR_MAX_MS;
/** The mess lies on the table until here; then everything goes home. */
export const GATHER_AT = LAST_LANDS_AT + 750;
const GATHER_STAGGER_MS = 260;
const GATHER_MS = 480;
export const HOME_AT = GATHER_AT + GATHER_STAGGER_MS + GATHER_MS;
export const MELO_MS = HOME_AT + 120;

/** A fixed random number in 0..1 for (seed, i): each card flies its own way, the same on every frame. */
export function chance(seed: number, i: number): number {
  'worklet';
  const x = Math.sin((seed + 1) * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** How hard everything rattles, 0..1: up to the throw, and a little as the cards come down. */
export function shakeAt(ms: number): number {
  'worklet';
  if (ms <= 0) return 0;
  if (ms < THROW_AT) return (ms / THROW_AT) ** 2;
  if (ms < THROW_AT + 300) return 1 - (ms - THROW_AT) / 300;
  if (ms < FIRST_LANDS_AT) return 0;
  if (ms < LAST_LANDS_AT) return 0.35 * ((ms - FIRST_LANDS_AT) / (LAST_LANDS_AT - FIRST_LANDS_AT));
  return Math.max(0, 0.35 * (1 - (ms - LAST_LANDS_AT) / 200));
}

/** When this card leaves the table. */
export function leavesAt(seed: number): number {
  'worklet';
  return THROW_AT + chance(seed, 5) * STAGGER_MS;
}

/** The small jitter of a card in its place (or lying about). */
export function rattleAt(ms: number, seed: number): { x: number; y: number; spin: number } {
  'worklet';
  const phase = chance(seed, 4) * 12;
  const shake = shakeAt(ms);
  return {
    x: shake * 3 * Math.sin(ms / 13 + phase),
    y: shake * 4 * Math.sin(ms / 10 + phase * 2),
    spin: shake * 7 * Math.sin(ms / 16 + phase),
  };
}

/** Where a thing lies on the screen, and the screen. */
export interface Home {
  x: number;
  y: number;
  w: number;
  h: number;
  screenW: number;
  screenH: number;
}

export interface Pose {
  x: number;
  y: number;
  /** Turned on the table's plane, in degrees. */
  spin: number;
  /** Tumbling, in degrees. */
  tiltX: number;
  /** Turning over, in degrees. */
  turn: number;
  scale: number;
  backUp: boolean;
}

/** Where a thrown card is, relative to its own place. */
export function poseAt(ms: number, seed: number, home: Home): Pose {
  'worklet';
  const rattle = rattleAt(ms, seed);
  const leaves = leavesAt(seed);
  const lands = leaves + AIR_MIN_MS + chance(seed, 6) * (AIR_MAX_MS - AIR_MIN_MS);
  // Its spot in the mess: anywhere on the table, any which way, one in four turned over.
  const lieX = chance(seed, 1) * Math.max(0, home.screenW - home.w) - home.x;
  const top = home.screenH * 0.07;
  const lieY = top + chance(seed, 2) * Math.max(0, home.screenH * 0.93 - home.h - top) - home.y;
  const lieSpin = (chance(seed, 3) * 2 - 1) * 170;
  const way = chance(seed, 7) < 0.5 ? -1 : 1;
  const luck = chance(seed, 8);
  const lieTurn = way * (luck < 0.25 ? 180 : luck < 0.6 ? 360 : 0);

  let x = 0;
  let y = 0;
  let spin = 0;
  let turn = 0;
  let tiltX = 0;
  let scale = 1;
  if (ms > leaves && ms < lands) {
    const p = (ms - leaves) / (lands - leaves);
    const height = 4 * p * (1 - p); // thrown up, slowing down, falling
    const middle = home.y + lieY / 2;
    const up = Math.min(home.screenH * (0.2 + 0.4 * chance(seed, 9)), Math.max(40, middle + 20)); // not out of sight
    x = lieX * p;
    y = lieY * p - up * height;
    spin = (lieSpin + way * 360) * p;
    turn = lieTurn * p;
    tiltX = 45 * Math.sin(Math.PI * p) * Math.sin(ms / 170 + chance(seed, 4) * 12);
    scale = 1 + 0.45 * height; // nearer to you
  } else if (ms >= lands) {
    const from = GATHER_AT + chance(seed, 10) * GATHER_STAGGER_MS;
    const q = Math.min(1, Math.max(0, (ms - from) / GATHER_MS));
    const left = 1 - q * q * (3 - 2 * q); // how much of the mess is left in it: 1 lying, 0 home
    x = lieX * left;
    y = lieY * left;
    spin = lieSpin * left;
    turn = (lieTurn % 360) * left;
    scale = 1 + 0.12 * 4 * left * (1 - left);
  }
  return {
    x: x + rattle.x, y: y + rattle.y, spin: spin + rattle.spin, tiltX, turn, scale,
    backUp: Math.cos((turn * Math.PI) / 180) < 0,
  };
}
