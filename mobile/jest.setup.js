// Native modules the unit tests touch indirectly.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(), wrap: (c) => c, setUser: jest.fn(), addBreadcrumb: jest.fn(), captureMessage: jest.fn(),
}));
