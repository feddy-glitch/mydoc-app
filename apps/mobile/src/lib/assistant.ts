/**
 * Необязательный помощник. Понимает простые фразы на русском, казахском и английском.
 * Работает на устройстве по ключевым словам: никакие фразы пациента не уходят во внешние AI-сервисы.
 */
export type Intent =
  | { kind: 'book'; specialty?: string }
  | { kind: 'next' }
  | { kind: 'results' }
  | { kind: 'clinic' }
  | { kind: 'documents' }
  | { kind: 'unknown' };

const SPECIALTIES: Record<string, string[]> = {
  s1: ['терапевт', 'терапевтке', 'gp', 'therapist', 'general'],
  s2: ['кардиолог', 'сердц', 'жүрек', 'cardio'],
  s3: ['невролог', 'невропатолог', 'neuro'],
  s5: ['эндокринолог', 'endocrin'],
  s7: ['офтальмолог', 'окулист', 'глаз', 'көз', 'eye'],
  s8: ['лор', 'ухо', 'горло', 'ent'],
};

export function parse(text: string): Intent {
  const s = text.toLowerCase();
  if (/(запиш|записат|жаз|book|appointment with)/.test(s)) {
    const spec = Object.entries(SPECIALTIES).find(([, words]) => words.some((w) => s.includes(w)))?.[0];
    return { kind: 'book', specialty: spec };
  }
  if (/(когда|следующ|қашан|келесі|next|when)/.test(s)) return { kind: 'next' };
  if (/(анализ|результат|талдау|нәтиже|result|test)/.test(s)) return { kind: 'results' };
  if (/(где|адрес|клиник|қайда|емхана|where|clinic|address)/.test(s)) return { kind: 'clinic' };
  if (/(документ|справк|құжат|document)/.test(s)) return { kind: 'documents' };
  return { kind: 'unknown' };
}

export const SUGGESTIONS: Record<'ru' | 'kk' | 'en', string[]> = {
  ru: ['Запиши меня к терапевту', 'Когда у меня следующий приём?', 'Покажи результаты последних анализов', 'Где находится моя клиника?'],
  kk: ['Мені терапевтке жаз', 'Келесі қабылдауым қашан?', 'Соңғы талдау нәтижелерін көрсет', 'Менің емханам қайда?'],
  en: ['Book me a GP', 'When is my next appointment?', 'Show my latest test results', 'Where is my clinic?'],
};
