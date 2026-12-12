import type { Lang } from './index';

/**
 * Понятные пояснения медицинских терминов для пациента.
 * Показываются ОТДЕЛЬНО от оригинального заключения врача и не меняют его.
 * Тексты демонстрационные; для реального внедрения требуют медицинской редактуры.
 */
type Entry = Record<Lang, string>;

const G: Record<string, Entry> = {
  'Гемоглобин': {
    ru: 'Белок в крови, который переносит кислород. Если он ниже нормы, может быть слабость и быстрая утомляемость.',
    kk: 'Қандағы оттегін тасымалдайтын ақуыз. Қалыптан төмен болса, әлсіздік пен тез шаршау болуы мүмкін.',
    en: 'A blood protein that carries oxygen. If it is low, you may feel weak and tired.',
  },
  'Эритроциты': {
    ru: 'Красные клетки крови. Они переносят кислород по организму.',
    kk: 'Қанның қызыл жасушалары. Олар денеге оттегін тасымалдайды.',
    en: 'Red blood cells. They carry oxygen around the body.',
  },
  'Лейкоциты': {
    ru: 'Белые клетки крови, защищают от инфекций. Повышение часто бывает при воспалении.',
    kk: 'Қанның ақ жасушалары, инфекциядан қорғайды. Қабыну кезінде жиі жоғарылайды.',
    en: 'White blood cells that fight infections. They often rise during inflammation.',
  },
  'Тромбоциты': {
    ru: 'Клетки, которые помогают крови сворачиваться и останавливают кровотечение.',
    kk: 'Қанның ұюына көмектесетін және қан кетуді тоқтататын жасушалар.',
    en: 'Cells that help blood clot and stop bleeding.',
  },
  'СОЭ': {
    ru: 'Скорость оседания эритроцитов. Общий показатель воспаления в организме.',
    kk: 'Эритроциттердің тұну жылдамдығы. Ағзадағы қабынудың жалпы көрсеткіші.',
    en: 'Erythrocyte sedimentation rate — a general marker of inflammation.',
  },
  'Ферритин': {
    ru: 'Показывает запасы железа в организме. Низкий ферритин — признак нехватки железа.',
    kk: 'Ағзадағы темір қорын көрсетеді. Төмен болса — темір жетіспейді.',
    en: 'Shows how much iron your body has stored. Low ferritin means iron deficiency.',
  },
  'Глюкоза': {
    ru: 'Сахар в крови. Высокий уровень может говорить о риске диабета.',
    kk: 'Қандағы қант. Жоғары деңгейі диабет қаупін көрсетуі мүмкін.',
    en: 'Blood sugar. High levels may indicate a risk of diabetes.',
  },
  'Холестерин общий': {
    ru: 'Жироподобное вещество в крови. Повышенный уровень увеличивает риск болезней сердца и сосудов.',
    kk: 'Қандағы майға ұқсас зат. Жоғары деңгейі жүрек-қантамыр ауруларының қаупін арттырады.',
    en: 'A fat-like substance in the blood. High levels raise the risk of heart and vessel disease.',
  },
  'АЛТ': {
    ru: 'Фермент печени. Показывает, нет ли повреждения печени.',
    kk: 'Бауыр ферменті. Бауырдың зақымдалуын көрсетеді.',
    en: 'A liver enzyme. Helps check for liver damage.',
  },
  'Креатинин': {
    ru: 'Показывает, как хорошо работают почки.',
    kk: 'Бүйректің қаншалықты жақсы жұмыс істейтінін көрсетеді.',
    en: 'Shows how well your kidneys are working.',
  },
  'ТТГ': {
    ru: 'Гормон, который управляет работой щитовидной железы.',
    kk: 'Қалқанша безінің жұмысын басқаратын гормон.',
    en: 'A hormone that controls the thyroid gland.',
  },
  'HbA1c': {
    ru: 'Средний уровень сахара в крови за последние 3 месяца.',
    kk: 'Соңғы 3 айдағы қандағы қанттың орташа деңгейі.',
    en: 'Your average blood sugar over the last 3 months.',
  },
  'ЛПНП': {
    ru: '«Плохой» холестерин. Чем он ниже, тем лучше для сосудов.',
    kk: '«Жаман» холестерин. Неғұрлым төмен болса, тамырларға соғұрлым жақсы.',
    en: '“Bad” cholesterol. Lower is better for your blood vessels.',
  },
  'ЭКГ': {
    ru: 'Запись электрической работы сердца. Показывает ритм и частоту сердцебиения.',
    kk: 'Жүректің электрлік жұмысының жазбасы. Ырғақ пен жиілікті көрсетеді.',
    en: 'A recording of the heart’s electrical activity: rhythm and rate.',
  },
  'УЗИ': {
    ru: 'Безболезненное исследование органов с помощью ультразвука.',
    kk: 'Ультрадыбыс арқылы мүшелерді ауырсынусыз зерттеу.',
    en: 'A painless scan of organs using ultrasound.',
  },
  'тахикардия': {
    ru: 'Учащённое сердцебиение (больше 90 ударов в минуту в покое).',
    kk: 'Жүректің жиі соғуы (тыныштықта минутына 90-нан көп).',
    en: 'A fast heartbeat (over 90 beats per minute at rest).',
  },
  'анемия': {
    ru: 'Малокровие: в крови мало гемоглобина, органы получают меньше кислорода.',
    kk: 'Қаназдық: қанда гемоглобин аз, мүшелер оттегін аз алады.',
    en: 'Anaemia: too little haemoglobin, so organs get less oxygen.',
  },
  'ОРВИ': {
    ru: 'Простуда, вызванная вирусом.',
    kk: 'Вирус тудырған суық тию.',
    en: 'A common cold caused by a virus.',
  },
};

/** Найти все известные термины в тексте и вернуть пояснения */
export function explain(text: string, lang: Lang): { term: string; text: string }[] {
  const lower = text.toLowerCase();
  return Object.entries(G)
    .filter(([term]) => lower.includes(term.toLowerCase()))
    .map(([term, e]) => ({ term, text: e[lang] }));
}

export function explainTerm(term: string, lang: Lang): string | undefined {
  return G[term]?.[lang];
}
