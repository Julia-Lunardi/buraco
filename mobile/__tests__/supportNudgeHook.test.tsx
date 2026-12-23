import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { NUDGE_EVERY_GAMES } from '../src/features/support/nudge';
import { createMockStore } from '../src/features/support/tipJar.mock';
import { TipJarProvider, useSupportNudge } from '../src/features/support/useTipJar';

jest.mock('expo-constants', () => ({ __esModule: true, default: {}, ExecutionEnvironment: {} }));

beforeEach(() => AsyncStorage.clear());

async function open(store: ReturnType<typeof createMockStore>) {
  const wrapper = ({ children }: { children: ReactNode }) => <TipJarProvider store={store}>{children}</TipJarProvider>;
  const hook = await renderHook(() => useSupportNudge(), { wrapper });
  await act(async () => {});
  return hook;
}

const finish = (hook: Awaited<ReturnType<typeof open>>, n: number) => act(async () => {
  for (let i = 0; i < n; i++) await hook.result.current.gameFinished(`table-${i}`);
});

test('the sheet comes on the third finished game', async () => {
  expect(NUDGE_EVERY_GAMES).toBe(3);
  const hook = await open(createMockStore());
  await finish(hook, 2);
  expect(hook.result.current.visible).toBe(false);
  await finish(hook, 3);
  expect(hook.result.current).toMatchObject({ visible: true, games: 3 });
});

test('the store was down at launch: it is asked again when the sheet is due', async () => {
  const store = createMockStore();
  const connect = jest.spyOn(store, 'connect').mockRejectedValueOnce(new Error('offline'));
  const hook = await open(store);
  await finish(hook, 3);
  await waitFor(() => expect(hook.result.current.visible).toBe(true));
  expect(connect).toHaveBeenCalledTimes(2);
});

test('a store that stays down is not asked over and over, and nothing is shown', async () => {
  const store = createMockStore();
  const connect = jest.spyOn(store, 'connect').mockRejectedValue(new Error('offline'));
  const hook = await open(store);
  await finish(hook, 3);
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(connect).toHaveBeenCalledTimes(2);
  expect(hook.result.current.visible).toBe(false);
  expect(hook.result.current.canOffer()).toBe(false); // so the rating prompt may come instead
});
