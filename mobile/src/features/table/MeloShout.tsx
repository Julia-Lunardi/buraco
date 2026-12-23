import * as Haptics from 'expo-haptics';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing, type SharedValue, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence,
  withSpring, withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../../theme';
import {
  FIRST_LANDS_AT, type Home, HOME_AT, LAST_LANDS_AT, leavesAt, MELO_MS, poseAt, rattleAt, shakeAt, STAGGER_MS, THROW_AT,
} from './meloFlight';
import { useCardSizes } from './sizes';

const YELL_AT = 450;
const BUZZ_EVERY_MS = 110;

/** One thing lying on the table that can be thrown. */
interface Item {
  seed: number;
  view: View;
  /** What flies, and what shows when it's turned over (a face-down card: the same). */
  front: ReactNode;
  back: ReactNode;
  /** A stack or a closed hand: how many cards come out of it, and how far apart they lie. */
  n: number;
  step: number;
  /** Of these cards only the tops show in their place. */
  tucked: boolean;
}

interface MeloMotion {
  /** Time since it started, in ms (0: nothing is happening). Everything follows from it. */
  beat: SharedValue<number>;
  /** 1 once the flying cards are ready (MeloLayer), so nothing leaves the table without them. */
  ready: SharedValue<number>;
  takeOff(): void;
  playing: boolean;
  items: Map<string, Item>;
}

const MeloContext = createContext<MeloMotion | null>(null);
export const MeloProvider = MeloContext.Provider;

/** The motion while someone "turns the table": `motion` for the cards (MeloProvider, MeloLayer),
 * and `tableStyle` for the table, which stays in place and only shakes. With the phone's Reduce
 * Motion on nothing moves; the yell (MeloShout) still shows. */
export function useMeloMotion(playing: boolean) {
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  const ready = useSharedValue(0);
  const [items] = useState(() => new Map<string, Item>());
  const moving = playing && !still;

  useEffect(() => {
    if (!moving) return undefined;
    beat.value = 0;
    beat.value = withTiming(MELO_MS, { duration: MELO_MS, easing: Easing.linear });
    // Gone halfway (the screen closed, the game ended): next time everything is in its place.
    return () => { beat.value = 0; ready.value = 0; };
  }, [beat, moving, ready]);

  const tableStyle = useAnimatedStyle(() => {
    const shake = shakeAt(beat.value);
    return {
      transform: [
        { translateX: shake * 7 * Math.sin(beat.value / 15) },
        { translateY: shake * 5 * Math.sin(beat.value / 11) },
      ],
    };
  });
  const takeOff = useCallback(() => ready.set(1), [ready]);
  const motion = useMemo<MeloMotion>(() => ({ beat, ready, takeOff, playing: moving, items }), [beat, items, moving, ready, takeOff]);
  return { motion, tableStyle };
}

interface LooseProps {
  seed: number;
  /** What is seen flying: `front`, and `back` when it's turned over (default: the same). */
  front: ReactNode;
  back?: ReactNode;
  n?: number;
  step?: number;
  tucked?: boolean;
  style?: ViewStyle;
  children: ReactNode;
}

/** Something loose on the table (a card, a stack, a closed hand). It rattles in its place; while
 * its cards are thrown about (MeloLayer draws those) it isn't there. */
export function Loose({ seed, front, back = front, n = 1, step = 0, tucked = false, style, children }: LooseProps) {
  const melo = useContext(MeloContext);
  const id = useId();
  const ref = useRef<View>(null);
  const items = melo?.items;
  const beat = melo?.beat;
  const ready = melo?.ready;
  useEffect(() => { // every render: the copy that flies is the card as it looks now
    if (ref.current) items?.set(id, { seed, view: ref.current, front, back, n, step, tucked });
  });
  useEffect(() => () => { items?.delete(id); }, [id, items]);

  const inPlace = useAnimatedStyle(() => {
    const ms = beat ? beat.value : 0;
    const rattle = rattleAt(ms, seed);
    const gone = !!ready && ready.value === 1 && ms > (n > 1 ? THROW_AT + STAGGER_MS : leavesAt(seed)) && ms < HOME_AT;
    return {
      opacity: gone ? 0 : 1,
      transform: [{ translateX: rattle.x }, { translateY: rattle.y }, { rotate: `${rattle.spin}deg` }],
    };
  }, [beat, n, ready, seed]);
  return (
    <Animated.View style={[style, inPlace]}>
      <View ref={ref} collapsable={false}>{children}</View>
    </Animated.View>
  );
}

interface Flyer extends Home {
  key: string;
  seed: number;
  front: ReactNode;
  back: ReactNode;
  tucked: boolean;
}

const place = (view: View) => new Promise<{ x: number; y: number; w: number; h: number }>((resolve) => {
  view.measureInWindow((x, y, w, h) => resolve({ x, y, w, h }));
});

/** The thrown cards, over everything on the table: they fall anywhere on it, and inside the
 * table they'd go under the panels. Copies of what lies there, made as the rattling starts. */
export function MeloLayer({ motion }: { motion: MeloMotion }) {
  const { beat, items, playing, ready, takeOff } = motion;
  const { width, height } = useWindowDimensions();
  const { w: cardW, h: cardH } = useCardSizes().table;
  const layer = useRef<View>(null);
  const [flyers, setFlyers] = useState<Flyer[]>([]);

  useEffect(() => {
    if (!playing || !layer.current) return undefined;
    let alive = true;
    const all = [...items.entries()];
    void Promise.all([place(layer.current), ...all.map(([, item]) => place(item.view))]).then(([origin, ...places]) => {
      if (!alive) return;
      const next = all.flatMap(([id, item], i) => {
        const { x, y, w, h } = places[i];
        if (!w || !h) return [];
        return Array.from({ length: item.n }, (_, k): Flyer => ({
          key: `${id}:${k}`, seed: item.seed + k, front: item.front, back: item.back, tucked: item.tucked,
          x: x - origin.x + k * item.step, y: y - origin.y, w: item.tucked ? cardW : w, h: item.tucked ? cardH : h,
          screenW: width, screenH: height,
        }));
      });
      // Overlapping cards lie left to right and top to bottom: they come home in the same order.
      setFlyers(next.sort((a, b) => Math.round(a.y) - Math.round(b.y) || a.x - b.x));
    });
    return () => { alive = false; };
  }, [cardH, cardW, height, items, playing, width]);
  useEffect(() => { if (flyers.length) takeOff(); }, [flyers, takeOff]);

  return (
    <View ref={layer} collapsable={false} pointerEvents="none" importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden style={[StyleSheet.absoluteFill, { zIndex: 250 }]}>
      {playing ? flyers.map((flyer) => <Thrown key={flyer.key} flyer={flyer} beat={beat} ready={ready} />) : null}
    </View>
  );
}

function Thrown({ flyer, beat, ready }: { flyer: Flyer; beat: SharedValue<number>; ready: SharedValue<number> }) {
  const { seed, x, y, w, h, screenW, screenH, tucked, front, back } = flyer;
  const pose = useDerivedValue(() => poseAt(beat.value, seed, { x, y, w, h, screenW, screenH }));
  const flight = useAnimatedStyle(() => {
    const at = pose.value;
    const away = ready.value === 1 && beat.value > leavesAt(seed) && beat.value < HOME_AT;
    const sinking = tucked ? Math.min(1, (HOME_AT - beat.value) / 160) : 1; // back behind the edge of their panel
    return {
      opacity: away ? sinking : 0,
      transform: [
        { perspective: 700 },
        { translateX: at.x },
        { translateY: at.y },
        { rotate: `${at.spin}deg` },
        { rotateX: `${at.tiltX}deg` },
        { rotateY: `${at.turn}deg` },
        { scale: at.scale },
      ],
    };
  });
  const frontStyle = useAnimatedStyle(() => ({ opacity: pose.value.backUp ? 0 : 1 }));
  const backStyle = useAnimatedStyle(() => ({ opacity: pose.value.backUp ? 1 : 0 }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: w, height: h }, flight]}>
      <Animated.View style={frontStyle}>{front}</Animated.View>
      {/* Seen from behind, so drawn mirrored: turned over it reads the right way. */}
      <Animated.View style={[StyleSheet.absoluteFill, backStyle]}>
        <View style={{ transform: [{ scaleX: -1 }] }}>{back}</View>
      </Animated.View>
    </Animated.View>
  );
}

/** "MELÔ!" across the table, with who did it. Covers the table while the cards fly, so a tap
 * meant for a card can't land on another one. The phone rattles along, patters as they land,
 * and thumps once more when all are home. */
export default function MeloShout({ by, onDone }: { by: string; onDone(): void }) {
  const { c, type } = useTheme();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const yell = useSharedValue(0);
  const shiver = useSharedValue(0);
  const echo = useSharedValue(0);
  const over = useSharedValue(0);

  useEffect(() => {
    const at = still ? 0 : YELL_AT;
    yell.value = withDelay(at, withSpring(1, { damping: 7, stiffness: 210, mass: 0.7 }));
    // It makes way for the mess on the table (with nothing moving, it stays to the end).
    over.value = withDelay(still ? MELO_MS - 300 : LAST_LANDS_AT + 60, withTiming(1, { duration: 240, easing: Easing.in(Easing.quad) }));
    if (!still) {
      shiver.value = withRepeat(withSequence(withTiming(1, { duration: 40 }), withTiming(-1, { duration: 40 })), -1, true);
      echo.value = withDelay(at + 120, withRepeat(withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) }), 3, false));
    }
    const thump = (style = Haptics.ImpactFeedbackStyle.Heavy) => { void Haptics.impactAsync(style).catch(() => {}); };
    const timers = still ? [setTimeout(thump, 0)] : [
      ...Array.from({ length: Math.ceil(THROW_AT / BUZZ_EVERY_MS) + 1 }, (_, i) => setTimeout(thump, i * BUZZ_EVERY_MS)),
      ...Array.from({ length: 6 }, (_, i) => setTimeout(thump, FIRST_LANDS_AT + i * 90, Haptics.ImpactFeedbackStyle.Light)),
      setTimeout(thump, HOME_AT, Haptics.ImpactFeedbackStyle.Medium),
    ];
    timers.push(setTimeout(onDone, MELO_MS));
    return () => timers.forEach(clearTimeout);
  }, [echo, onDone, over, shiver, still, yell]);

  const yellStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, yell.value * 3) * (1 - over.value),
    transform: [{ translateX: shiver.value * 3 }, { rotate: `${-9 + shiver.value * 1.2}deg` }, { scale: 0.3 + 0.7 * yell.value }],
  }));
  // The yell carries: copies of it grow and fade out.
  const echoStyle = useAnimatedStyle(() => ({
    opacity: echo.value === 0 || echo.value === 1 ? 0 : 0.45 * (1 - echo.value) * Math.min(1, yell.value),
    transform: [{ rotate: '-9deg' }, { scale: 1 + 0.9 * echo.value }],
  }));
  const byStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, yell.value)) * (1 - over.value) }));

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
