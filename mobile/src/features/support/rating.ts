import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

/**
 * The store's own rating prompt, asked for on the game-over screen. The App Store and Google
 * Play decide whether it really appears (Apple shows it at most three times a year) and never
 * say what the player answered, so nothing here depends on the answer.
 *
 * - never before RATING_FIRST_GAMES finished games: someone who just installed has no opinion yet
 *   (the support nudge is due on the third, so in practice this comes on the fourth);
 * - never on a game that brought up the support nudge: a rating and money are two separate asks;
 * - again only after RATING_DAYS_APART days (Apple's three a year) and RATING_GAMES_APART more games.
 */
export const RATING_FIRST_GAMES = 3;
export const RATING_GAMES_APART = 3;
export const RATING_DAYS_APART = 120;
/** The result gets a moment on screen first. */
export const RATING_SETTLE_MS = 2500;

const DAY_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY = 'ratingPrompt';

export interface RatingState {
  /** Finished games when the prompt was last asked for. */
  askedGames: number;
  askedAt: number;
}

export function ratingDue(last: RatingState | null, games: number, now: number): boolean {
  if (games < RATING_FIRST_GAMES) return false;
  if (!last) return true;
  return games - last.askedGames >= RATING_GAMES_APART && now - last.askedAt >= RATING_DAYS_APART * DAY_MS;
}

/** Ask the store for its rating prompt if one is due. Never throws: a rating is never worth an error. */
export async function askForRating(games: number, now: number = Date.now()): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!ratingDue(raw ? (JSON.parse(raw) as RatingState) : null, games, now)) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ askedGames: games, askedAt: now }));
    await StoreReview.requestReview();
  } catch {
    // no prompt this time
  }
}
