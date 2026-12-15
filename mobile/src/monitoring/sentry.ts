/**
 * Crash reporting (Sentry): native crashes, uncaught JS errors and a trail of breadcrumbs
 * before each one. Off without EXPO_PUBLIC_SENTRY_DSN and in development builds' Metro
 * sessions, so local work never reports.
 *
 * Privacy: no IP address, email or name is sent (sendDefaultPii off). Only the account's
 * opaque id goes along, so a crash can be matched to that account's rows on the server.
 */
import * as Sentry from '@sentry/react-native';

import { API_URL } from '../config';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || '';

export const crashReportingOn = DSN !== '' && !__DEV__;

export function initCrashReporting(): void {
  if (!crashReportingOn) return;
  Sentry.init({
    dsn: DSN,
    environment: API_URL.includes('buraco-pr') ? 'production' : 'development',
    sendDefaultPii: false,
    // Crashes and errors only: no performance tracing, session replay or profiling.
    tracesSampleRate: 0,
    enableAutoSessionTracking: true, // crash-free session rate
  });
}

// The root component takes no props; Sentry.wrap's typing wants a props record.
export const withCrashReporting = (App: React.ComponentType): React.ComponentType =>
  crashReportingOn ? Sentry.wrap(App as React.ComponentType<Record<string, unknown>>) as React.ComponentType : App;

export function setReportedUser(id: string | null): void {
  if (!crashReportingOn) return;
  Sentry.setUser(id ? { id } : null);
}

/** Why the app ended a session. Everything but the player's own choice is worth a report:
 * on 29.11.2026 a session vanished on the phone after a crash with no trace on the server. */
export type SessionEndReason =
  | 'signed_out' | 'account_deleted' // the player's choice
  | 'refresh_rejected' // the server answered 401 to /auth/refresh
  | 'no_refresh_token' // nothing stored to refresh with
  | 'apple_revoked' | 'apple_not_found'; // iOS's answer about Sign in with Apple

export function reportSessionEnded(reason: SessionEndReason): void {
  if (!crashReportingOn) return;
  Sentry.addBreadcrumb({ category: 'auth', message: `session ended: ${reason}`, level: 'info' });
  if (reason !== 'signed_out' && reason !== 'account_deleted') {
    Sentry.captureMessage(`Session ended: ${reason}`, { level: 'warning', tags: { session_end: reason } });
  }
}

