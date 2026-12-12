// Цвета с контрастом не ниже WCAG AA (4.5:1) для основного текста
export const light = {
  bg: '#F3F5F9',
  card: '#FFFFFF',
  text: '#0B1726',
  muted: '#4A5A70',
  border: '#D5DCE6',
  primary: '#1557B0',
  primarySoft: '#E3EEFC',
  onPrimary: '#FFFFFF',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  warning: '#8A5300',
  warningSoft: '#FFF3DB',
  success: '#146C43',
  successSoft: '#E3F5EA',
};
export type Colors = typeof light;
export const dark: Colors = {
  bg: '#0B1220',
  card: '#152033',
  text: '#F1F5FB',
  muted: '#B4C0D3',
  border: '#2B3A52',
  primary: '#7DB3FF',
  primarySoft: '#1B2D4A',
  onPrimary: '#0B1220',
  danger: '#FF8A80',
  dangerSoft: '#3A1A1A',
  warning: '#FFC266',
  warningSoft: '#3A2C12',
  success: '#6FDB9F',
  successSoft: '#123222',
};
