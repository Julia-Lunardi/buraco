import {
  chance, GATHER_AT, HOME_AT, LAST_LANDS_AT, leavesAt, MELO_MS, type Pose, poseAt, rattleAt, shakeAt, THROW_AT,
} from '../src/features/table/meloFlight';

const home = { x: 150, y: 700, w: 49, h: 69, screenW: 390, screenH: 844 };
const seeds = Array.from({ length: 108 }, (_, i) => i);
const moved = (p: Pose) => Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.spin) + Math.abs(p.tiltX) + Math.abs(p.turn) + Math.abs(p.scale - 1);

test('every card is exactly in its place, face as it was, before and after', () => {
  for (const seed of seeds) {
    for (const ms of [0, HOME_AT, MELO_MS]) {
      expect(moved(poseAt(ms, seed, home))).toBeCloseTo(0, 6);
      expect(poseAt(ms, seed, home).backUp).toBe(false);
    }
  }
  expect(shakeAt(0) + shakeAt(HOME_AT)).toBe(0);
});

test('they lie scattered all over the table, on the screen, some with the back up', () => {
  const lying = seeds.map((seed) => poseAt(LAST_LANDS_AT + 300, seed, home));
  expect(seeds.map((seed) => poseAt(GATHER_AT, seed, home))).toEqual(lying); // and stay there a while
  for (const p of lying) {
    expect(home.x + p.x).toBeGreaterThanOrEqual(0);
    expect(home.x + p.x + home.w).toBeLessThanOrEqual(home.screenW);
    expect(home.y + p.y).toBeGreaterThan(0);
    expect(home.y + p.y + home.h).toBeLessThan(home.screenH);
  }
  const rows = new Set(lying.map((p) => Math.floor((home.y + p.y) / 100)));
  expect(rows.size).toBeGreaterThanOrEqual(7);
  const backs = lying.filter((p) => p.backUp).length;
  expect(backs).toBeGreaterThan(12);
  expect(backs).toBeLessThan(42);
});

test('they move without jumps', () => {
  for (const seed of seeds) {
    let last = poseAt(0, seed, home);
    for (let ms = 4; ms <= MELO_MS; ms += 4) {
      const pose = poseAt(ms, seed, home);
      expect(Math.hypot(pose.x - last.x, pose.y - last.y)).toBeLessThan(20);
      expect(Math.abs(pose.turn - last.turn) % 360 < 8 || Math.abs(pose.turn - last.turn) % 360 > 352).toBe(true);
      last = pose;
    }
  }
});

test('a card takes off from where it was rattling', () => {
  for (const seed of seeds) {
    const at = leavesAt(seed);
    expect(at).toBeGreaterThanOrEqual(THROW_AT);
    expect(poseAt(at, seed, home)).toMatchObject(rattleAt(at, seed));
  }
  expect(chance(3, 1)).toBe(chance(3, 1));
});
