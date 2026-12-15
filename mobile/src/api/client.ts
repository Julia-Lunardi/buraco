import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';

import { createRefresher, isSessionEnded, KEYS, RefreshError, type TokenPair } from '../auth/session';
import { API_URL } from '../config';
import { describeHttpError } from './errors';

// eslint-disable-next-line import/no-named-as-default-member -- axios.create is axios's documented API
export const api = axios.create({ baseURL: API_URL, timeout: 15000 });

// The refresh call uses bare axios: it must not carry the expired Bearer token, and must
// not loop through the response interceptor below.
export const refreshSession = createRefresher(SecureStore, async (refreshToken) => {
  const { data } = await axios.post<TokenPair>(`${API_URL}/auth/refresh`, { refresh_token: refreshToken },
                                               { timeout: 10000 });
  return data;
});

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(KEYS.access).catch(() => null);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onSessionEnded: (reason: 'refresh_rejected' | 'no_refresh_token') => void = () => {};

/** AuthContext registers what "signed out" means for the UI. */
export function setSessionEndedHandler(handler: typeof onSessionEnded): void {
  onSessionEnded = handler;
}

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
  if (error.response?.status !== 401 || !original || original._retry || original.url?.includes('/auth/')) {
    throw error;
  }
  original._retry = true;
  try {
    await refreshSession();
  } catch (refreshError) {
    if (isSessionEnded(refreshError)) {
      onSessionEnded(refreshError instanceof RefreshError && refreshError.missing ? 'no_refresh_token' : 'refresh_rejected');
    }
    throw refreshError;
  }
  return api(original);
});

/** The player-facing reason for a failed call: a translated explanation for known error
 * codes, otherwise the backend's own `detail`, otherwise `fallback` (see api/errors.ts). */
export function errorDetail(error: unknown, fallback: string): string {
  return describeHttpError(error, fallback);
}
