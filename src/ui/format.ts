export function formatBtc(sat: number, lang: string): string {
  return (
    (sat / 1e8).toLocaleString(lang === 'it' ? 'it-IT' : 'en-US', { minimumFractionDigits: 8, maximumFractionDigits: 8 }) + ' BTC'
  );
}

export function short(hex: string, n = 8): string {
  return hex.length <= n * 2 + 1 ? hex : `${hex.slice(0, n)}…${hex.slice(-n)}`;
}

export function formatDate(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(lang === 'it' ? 'it-IT' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
}
