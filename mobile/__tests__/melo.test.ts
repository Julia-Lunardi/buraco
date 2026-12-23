import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { type Melo, meloDue, useDoubleTap, useMelo } from '../src/features/table/melo';

beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('a flip is due once it is known not to have been played here', () => {
  expect(meloDue(null, 0)).toBeNull();
  expect(meloDue(undefined, 0)).toBeNull(); // an older server
  expect(meloDue({ n: 1, seat: 2 }, null)).toBeNull(); // what was seen isn't read yet
  expect(meloDue({ n: 1, seat: 2 }, 0)).toEqual({ n: 1, seat: 2 });
  expect(meloDue({ n: 1, seat: 2 }, 1)).toBeNull();
});

const open = (melo: Melo | null, ready = true) =>
  renderHook((p: { melo: Melo | null; ready: boolean }) => useMelo('t1', p.melo, p.ready), { initialProps: { melo, ready } });

test('missed while away: it plays when the table is opened, and not again the next time', async () => {
  const first = await open({ n: 3, seat: 1 });
  await waitFor(() => expect(first.result.current.playing).toEqual({ n: 3, seat: 1 }));
  await act(async () => first.result.current.done());
  expect(first.result.current.playing).toBeNull();
  await first.unmount();

  const second = await open({ n: 3, seat: 1 });
  await act(async () => {});
  expect(second.result.current.playing).toBeNull();
  await second.rerender({ melo: { n: 4, seat: 0 }, ready: true }); // a new one, live
  await waitFor(() => expect(second.result.current.playing).toEqual({ n: 4, seat: 0 }));
});

test('it waits until the table is in view', async () => {
  const hook = await open({ n: 1, seat: 1 }, false);
  await act(async () => {});
  expect(hook.result.current.playing).toBeNull();
  await hook.rerender({ melo: { n: 1, seat: 1 }, ready: true });
  await waitFor(() => expect(hook.result.current.playing).toEqual({ n: 1, seat: 1 }));
});

test('two quick taps count, two slow ones do not', async () => {
  const action = jest.fn();
  let now = 10_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  const { result } = await renderHook(() => useDoubleTap(action));
  const tap = (after: number) => { now += after; result.current(); };
  tap(0); tap(600);
  expect(action).not.toHaveBeenCalled();
  tap(200);
  expect(action).toHaveBeenCalledTimes(1);
  tap(100); // a third tap starts over
  expect(action).toHaveBeenCalledTimes(1);
});
