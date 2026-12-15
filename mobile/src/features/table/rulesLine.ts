import type { TableView } from '../../api/tables';
import { t } from '../../i18n';

/** The table's rules in a few words, for the top of the table and the lobby: the mode of the
 * current round (it can change between rounds), what the host changed from that mode (trincas
 * off, a clean canastra to go out; STBL's name already says both), and live or at your pace.
 * "Aberto · Sem trinca · Bate com limpa · No seu tempo". */
export function rulesLine(table: Pick<TableView, 'preset' | 'trincas_allowed' | 'clean_to_go_out' | 'mode'>): string[] {
  const stbl = table.preset === 'stbl';
  return [
    t(`newTable.${table.preset}`),
    ...(table.trincas_allowed || stbl ? [] : [t('newTable.noTrincas')]),
    ...(table.clean_to_go_out && !stbl ? [t('newTable.cleanTag')] : []),
    table.mode === 'live' ? t('newTable.live') : t('newTable.async'),
  ];
}
