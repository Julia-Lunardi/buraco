import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../i18n';
import { useTheme } from '../theme';

const SECTIONS = ['basics', 'deal', 'turn', 'melds', 'canastras', 'morto', 'out', 'scoring', 'variants', 'modes'] as const;

/** Settings › Rules of the game: how Buraco is played here, as the engine plays it (docs/rules:
 * aberto.md, fechado.md, stbl.md). Each section is a title and lines of text; the card values
 * are a small table. */
export default function RulesScreen() {
  const { c, space, radius, type } = useTheme();
  const insets = useSafeAreaInsets();

  const lines = (key: string) => t(key).split('\n').map((line, i) => (
    <Text key={i} style={[type.body, { color: c.ink }]}>{line}</Text>
  ));

  const cardValues = (
    <View style={{ backgroundColor: c.surfaceRaised, borderWidth: 1, borderColor: c.line, borderRadius: radius.radiusMd,
                   paddingHorizontal: space.space4, paddingVertical: 4 }}>
      <Text style={[type.caption, { color: c.inkSoft, paddingTop: 8, paddingBottom: 4 }]}>{t('rules.cardValuesTitle')}</Text>
      {t('rules.cardValues').split('\n').map((row, i) => {
        const [cards, points] = row.split('|');
        return (
          <View key={i} accessible style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8,
                                            borderTopWidth: 1, borderTopColor: c.line }}>
            <Text style={[type.body, { color: c.ink }]}>{cards}</Text>
            <Text style={[type.bodyStrong, { color: c.ink, fontVariant: ['tabular-nums'] }]}>{points}</Text>
          </View>
        );
      })}
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.surface }}
                contentContainerStyle={{ padding: space.space4, paddingBottom: insets.bottom + space.space6,
                                         gap: space.space5, maxWidth: 600, width: '100%', alignSelf: 'center' }}>
      {SECTIONS.map((section) => (
        <View key={section} style={{ gap: space.space2 }}>
          <Text style={[type.heading, { color: c.ink }]} accessibilityRole="header">{t(`rules.${section}Title`)}</Text>
          {section === 'scoring' ? cardValues : null}
          {lines(`rules.${section}Body`)}
        </View>
      ))}
    </ScrollView>
  );
}
