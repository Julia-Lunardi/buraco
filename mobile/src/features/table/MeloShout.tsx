import * as Haptics from 'expo-haptics';
import { createContext, type ReactNode, useContext, useEffect, useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../../theme';

// The moment, in ms: the table rattles, goes over with its cards in the air, hangs there while
// the yell is on screen, and drops back into place.
const TIP_AT = 600;
const TIP_MS = 420;
const HANG_MS = 900;
const DROP_MS = 380;
const LANDS_AT = TIP_AT + TIP_MS + HANG_MS + DROP_MS;
export const MELO_MS = LANDS_AT + 650;
const YELL_AT = 450;
const BUZZ_EVERY_MS = 110;

interface MeloMotion {
  /** Time since it started, in ms: what the shaking follows. */
  beat: SharedValue<number>;
  /** How hard everything shakes, 0..1. */
  shake: SharedValue<number>;
  /** How far the table is over and its cards are thrown, 0..1. */
  toss: SharedValue<number>;
}

const MeloContext = createContext<MeloMotion | null>(null);
export const MeloProvider = MeloContext.Provider;

/** The table's motion while someone flips it: `motion` for the cards (MeloProvider), `tableStyle`
 * for the table itself. Everything is back at exactly zero at the end. With the phone's Reduce
 * Motion on nothing moves; the yell (MeloShout) still shows. */
export function useMeloMotion(playing: boolean) {
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  const shake = useSharedValue(0);
  const toss = useSharedValue(0);

  useEffect(() => {
    if (!playing || still) return undefined;
    beat.value = 0;
    beat.value = withTiming(MELO_MS, { duration: MELO_MS, easing: Easing.linear });
    shake.value = withSequence(
      withTiming(1, { duration: TIP_AT, easing: Easing.in(Easing.quad) }),
      withDelay(TIP_MS + HANG_MS - 250, withTiming(0.25, { duration: 250 })),
      withDelay(DROP_MS, withTiming(0.9, { duration: 30 })), // it lands with a jolt
      withTiming(0, { duration: 420, easing: Easing.out(Easing.quad) }));
    toss.value = withDelay(TIP_AT, withSequence(
      withTiming(1, { duration: TIP_MS, easing: Easing.out(Easing.back(1.4)) }),
      withDelay(HANG_MS, withTiming(0, { duration: DROP_MS, easing: Easing.in(Easing.quad) })),
      withTiming(0.07, { duration: 110, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 110, easing: Easing.in(Easing.quad) })));
    // Gone mid-flip (the screen closed, the game ended): next time the table is in its place.
    return () => { beat.value = 0; shake.value = 0; toss.value = 0; };
  }, [beat, playing, shake, still, toss]);

  const tableStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { translateX: shake.value * 9 * Math.sin(beat.value / 15) },
      { translateY: shake.value * 6 * Math.sin(beat.value / 11) - toss.value * 30 },
      { rotateX: `${toss.value * 56}deg` },
      { rotateZ: `${shake.value * 1.4 * Math.sin(beat.value / 19) - toss.value * 8}deg` },
      { scale: 1 - toss.value * 0.1 },
    ],
  }));
  const motion = useMemo<MeloMotion>(() => ({ beat, shake, toss }), [beat, shake, toss]);
  return { motion, tableStyle };
}

/** A fixed scatter in -1..1 for (seed, i): each card flies its own way, the same on every frame. */
const scatter = (seed: number, i: number) => {
  const x = Math.sin((seed + 1) * 12.9898 + i * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

/** Something loose on the table (a card, a stack): it rattles and flies when the table is
 * flipped, and is always back in its own place afterwards. */
export function Loose({ seed, children }: { seed: number; children: ReactNode }) {
  const melo = useContext(MeloContext);
  const dx = scatter(seed, 1) * 85;
  const dy = scatter(seed, 2) * 95;
  const turn = scatter(seed, 3) * 75;
  const phase = scatter(seed, 4) * 6;
  const style = useAnimatedStyle(() => {
    const shake = melo ? melo.shake.value : 0;
    const toss = melo ? melo.toss.value : 0;
    const beat = melo ? melo.beat.value : 0;
    return {
      transform: [
        { translateX: shake * 3 * Math.sin(beat / 13 + phase) + toss * dx },
        { translateY: shake * 4 * Math.sin(beat / 10 + phase * 2) + toss * dy },
        { rotate: `${shake * 7 * Math.sin(beat / 16 + phase) + toss * turn}deg` },
      ],
    };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** "MELÔ!" across the table, with who did it. Covers the table while it's over, so a tap meant
 * for a card can't land on another one. The phone rattles along and thumps as the table lands. */
export default function MeloShout({ by, onDone }: { by: string; onDone(): void }) {
  const { c, type } = useTheme();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const yell = useSharedValue(0);
  const shiver = useSharedValue(0);
  const echo = useSharedValue(0);

  useEffect(() => {
    const at = still ? 0 : YELL_AT;
    yell.value = withDelay(at, withSequence(
      withSpring(1, { damping: 7, stiffness: 210, mass: 0.7 }),
      withDelay(Math.max(0, LANDS_AT - at - 900), withTiming(0, { duration: 260, easing: Easing.in(Easing.quad) }))));
    if (!still) {
      shiver.value = withRepeat(withSequence(withTiming(1, { duration: 40 }), withTiming(-1, { duration: 40 })), -1, true);
      echo.value = withDelay(at + 120, withRepeat(withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) }), 3, false));
    }
    const thump = () => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); };
    const timers = still ? [setTimeout(thump, 0)] : [
      ...Array.from({ length: Math.floor((LANDS_AT - DROP_MS) / BUZZ_EVERY_MS) }, (_, i) => setTimeout(thump, i * BUZZ_EVERY_MS)),
      setTimeout(thump, LANDS_AT),
    ];
    timers.push(setTimeout(onDone, MELO_MS));
    return () => timers.forEach(clearTimeout);
  }, [echo, onDone, shiver, still, yell]);

  const yellStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, yell.value * 3),
    transform: [{ translateX: shiver.value * 3 }, { rotate: `${-9 + shiver.value * 1.2}deg` }, { scale: 0.3 + 0.7 * yell.value }],
  }));
  // The yell carries: copies of it grow and fade out.
  const echoStyle = useAnimatedStyle(() => ({
    opacity: echo.value === 0 || echo.value === 1 ? 0 : 0.45 * (1 - echo.value) * Math.min(1, yell.value),
    transform: [{ rotate: '-9deg' }, { scale: 1 + 0.9 * echo.value }],
  }));
  const byStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, yell.value)) }));

  const fontSize = Math.min(150, width * 0.25, height * 0.32);
  const word = { fontFamily: type.score.fontFamily, fontSize, lineHeight: fontSize * 1.35, color: c.accent, textAlign: 'center' as const,
                 textShadowColor: 'rgba(0, 0, 0, 0.6)', textShadowOffset: { width: 0, height: 5 }, textShadowRadius: 12 };
  return (
    <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive" accessibilityLabel={`${MELO} ${by}`}
          style={[StyleSheet.absoluteFill, { zIndex: 300, alignItems: 'center', justifyContent: 'center' }]}>
      <View>
        <Animated.View style={[StyleSheet.absoluteFill, echoStyle]}>
          <Text allowFontScaling={false} numberOfLines={1} style={word}>{MELO}</Text>
        </Animated.View>
        <Animated.View style={yellStyle}>
          <Text allowFontScaling={false} numberOfLines={1} style={word}>{MELO}</Text>
        </Animated.View>
      </View>
      <Animated.View style={[{ marginTop: 10, maxWidth: '86%', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 14,
                               backgroundColor: c.tableRaised, boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)' }, byStyle]}>
        <Text style={[type.bodyStrong, { color: c.tableInk, textAlign: 'center' }]}>{by}</Text>
      </Animated.View>
    </View>
  );
}

/** The same word in every language: it's what Brazilians yell. */
const MELO = 'MELÔ!';
