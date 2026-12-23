import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

import { createNudge, EMPTY_NUDGE, type NudgeState } from '../src/features/support/nudge';
import { askForRating, ratingDue } from '../src/features/support/rating';

jest.mock('expo-store-review', () => ({ isAvailableAsync: jest.fn(async () => true), requestReview: jest.fn(async () => {}) }));

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_000 * DAY;

beforeEach(async () => { await AsyncStorage.clear(); jest.clearAllMocks(); });

test('due from the third game, then only after 120 days and 3 more games', () => {
  expect(ratingDue(null, 2, NOW)).toBe(false);
  expect(ratingDue(null, 3, NOW)).toBe(true);
  expect(ratingDue({ askedGames: 3, askedAt: NOW - 200 * DAY }, 5, NOW)).toBe(false);
  expect(ratingDue({ askedGames: 3, askedAt: NOW - 100 * DAY }, 40, NOW)).toBe(false);
  expect(ratingDue({ askedGames: 3, askedAt: NOW - 120 * DAY }, 6, NOW)).toBe(true);
});

test('asks the store once, and remembers it', async () => {
  await askForRating(3, NOW);
  await askForRating(4, NOW + DAY);
  expect(StoreReview.requestReview).toHaveBeenCalledTimes(1);
});

test('where the store has no prompt nothing is asked, and a later game may try again', async () => {
  jest.mocked(StoreReview.isAvailableAsync).mockResolvedValueOnce(false);
  await askForRating(3, NOW);
  expect(StoreReview.requestReview).not.toHaveBeenCalled();
  await askForRating(4, NOW);
  expect(StoreReview.requestReview).toHaveBeenCalledTimes(1);
});

test('a store error never reaches the game', async () => {
  jest.mocked(StoreReview.requestReview).mockRejectedValueOnce(new Error('no'));
  await expect(askForRating(3, NOW)).resolves.toBeUndefined();
});

test('the game that brings up the support nudge is marked, also after "not now"', async () => {
  let saved: NudgeState | null = { ...EMPTY_NUDGE, games: 8 };
  const nudge = createNudge({ get: async () => saved, set: async (s) => { saved = s; } }, () => NOW, 10);
  expect(await nudge.gameFinished('a')).toEqual({ games: 9, nudged: false });
  expect(await nudge.gameFinished('b')).toEqual({ games: 10, nudged: true });
  await nudge.dismiss();
  expect(await nudge.gameFinished('b')).toEqual({ games: 10, nudged: true });
  expect(await nudge.gameFinished('c')).toEqual({ games: 11, nudged: false });
});
