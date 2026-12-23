import { existsSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

// Native projects (ios/, android/) are never committed: EAS runs `expo prebuild` from this
// file on every build. A committed ios/ went stale in Salvie and silently dropped the Sign in
// with Apple entitlement and the Google redirect scheme.

const BUNDLE_ID = 'com.buraco.app';
const platform = process.env.EAS_BUILD_PLATFORM; // set by EAS; undefined locally

// Google's iOS OAuth client redirects back through its *reversed* client id. Without that
// URL scheme, expo-auth-session never gets an idToken and /auth/google is never called.
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const reversedIosClientId = iosClientId ? iosClientId.split('.').reverse().join('.') : null;

// Firebase config for Android push (FCM). The file is gitignored, so EAS builds get it from
// the file variable GOOGLE_SERVICES_JSON (`eas env:create --type file`); local builds use a
// copy in mobile/. Without either, the build still works, just without Android pushes.
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
  ?? (existsSync('./google-services.json') ? './google-services.json' : undefined);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Buraco Lounge',
  slug: 'buraco',
  scheme: 'buraco',
  version: '1.2.0', // above 1.1, the version live in the App Store
  // Both orientations; the player picks automatic, portrait or landscape in Settings
  // (expo-screen-orientation locks at runtime).
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    supportsTablet: true,
    bundleIdentifier: BUNDLE_ID,
    usesAppleSignIn: true,
    infoPlist: {
      // The home screen cuts "Buraco Lounge" short; the store listing keeps the full name
      // (App Store Connect). Prebuild leaves this alone instead of copying `name` in.
      CFBundleDisplayName: 'Buraco',
      ITSAppUsesNonExemptEncryption: false,
      // Opts out of iPad Split View / Slide Over, which runtime orientation locks need.
      UIRequiresFullScreen: true,
      // Setting CFBundleURLTypes makes prebuild ignore `scheme`, so every scheme is listed.
      CFBundleURLTypes: [
        { CFBundleURLSchemes: ['buraco', BUNDLE_ID] },
        ...(reversedIosClientId ? [{ CFBundleURLSchemes: [reversedIosClientId] }] : []),
      ],
    },
  },
  android: {
    package: BUNDLE_ID,
    ...(googleServicesFile ? { googleServicesFile } : {}),
    // Launchers show only the middle 72 of the 108 dp layer and mask it to a circle or squircle.
    // The foreground is the artwork at 88% on the felt (farthest corner 29.5% from the centre,
    // inside the 30.6% safe circle); a full-bleed foreground came out zoomed and cropped in
    // Salvie and Woddie.
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#275243',
    },
    predictiveBackGestureEnabled: false,
    // Request only what is used: extra permissions trigger Play declarations (Salvie).
    permissions: [],
    // Blocked because `permissions: []` doesn't remove what the prebuild template and libraries
    // add: overlay (template), storage (expo-file-system), biometrics (expo-secure-store, used
    // here without requireAuthentication). Check against the merged release manifest.
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
    ],
  },
  plugins: [
    'expo-secure-store',
    'expo-web-browser',
    // The languages the App Store lists for the app: without this it said English only.
    ['expo-localization', { supportedLocales: { ios: ['pt-BR', 'en', 'da'] } }],
    [
      'expo-font',
      {
        fonts: [
          './node_modules/@expo-google-fonts/atkinson-hyperlegible-next/400Regular/AtkinsonHyperlegibleNext_400Regular.ttf',
          './node_modules/@expo-google-fonts/atkinson-hyperlegible-next/600SemiBold/AtkinsonHyperlegibleNext_600SemiBold.ttf',
          './node_modules/@expo-google-fonts/atkinson-hyperlegible-next/700Bold/AtkinsonHyperlegibleNext_700Bold.ttf',
          './node_modules/@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf',
        ],
      },
    ],
    ['expo-splash-screen', { backgroundColor: '#275243', image: './assets/splash-icon.png', imageWidth: 200 }],
    ['expo-screen-orientation', { initialOrientation: 'DEFAULT' }],
    // Permission is asked only after the player's first table, never at launch.
    // Android draws the small notification icon as a white silhouette; without one it is a grey square.
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#275243' }],
    // Store billing for the optional contributions (adds Android's BILLING permission).
    'expo-iap',
    // Crash reporting. At build time it uploads source maps and native debug symbols so
    // reports show our code, not minified bundles: needs SENTRY_AUTH_TOKEN as an EAS secret.
    // Off for now (SENTRY_DISABLE_AUTO_UPLOAD in eas.json): Android's upload has no
    // allow-failure switch, so a missing token would fail the build. Crashes still report.
    ['@sentry/react-native/expo', {
      organization: process.env.SENTRY_ORG, // the Sentry organization's slug (EAS env)
      project: process.env.SENTRY_PROJECT ?? 'buraco',
      url: 'https://sentry.io/',
    }],
    // Sign in with Apple: iOS only. Native Google Sign-In: Android only (iOS uses
    // expo-auth-session; see also package.json expo.autolinking.ios.exclude).
    ...(platform !== 'android' ? ['expo-apple-authentication'] : []),
    ...(platform !== 'ios' ? ['@react-native-google-signin/google-signin'] : []),
  ],
  extra: {
    // Written by `eas init` (runbook): extra.eas.projectId.
    ...config.extra,
  },
});
