export type SpmbPeriod = {
  start_date?: string | null;
  end_date?: string | null;
  period_label?: string | null;
};

const DEFAULT_LABEL = 'Juni – Juli';

function formatDate(value: string, lang: 'id' | 'en') {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(lang === 'en' ? 'en-GB' : 'id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatSpmbPeriod(period: SpmbPeriod | null | undefined, lang: 'id' | 'en' = 'id') {
  if (period?.start_date && period?.end_date) {
    return `${formatDate(period.start_date, lang)} – ${formatDate(period.end_date, lang)}`;
  }
  return period?.period_label?.trim() || DEFAULT_LABEL;
}
