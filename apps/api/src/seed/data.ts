/**
 * Демо-данные MyDoc. Все клиники, врачи и пациенты вымышлены.
 * Адреса — существующие здания (координаты из OpenStreetMap), взяты только для демонстрации маршрута:
 * медицинских организаций MyDoc по этим адресам нет.
 * Даты строятся относительно сегодняшнего дня, чтобы демо всегда было «живым».
 */
import { daysFromNow, workdaysFromNow, toISODate, toISODateTime } from './date.ts';
import type {
  Appointment,
  Branch,
  Clinic,
  ClinicalProtocol,
  Doctor,
  LabResult,
  MedDocument,
  Patient,
  Prescription,
  Specialty,
  User,
  Visit,
} from './types.ts';

// Приёмы ставятся только на рабочие дни, чтобы не попадать в выходные филиалов
const dt = (days: number, h: number, m = 0) => toISODateTime(workdaysFromNow(days, h, m));
const d = (days: number) => toISODate(daysFromNow(days));

export const clinics: Clinic[] = [
  { id: 'c1', name: 'Клиника «Денсаулық»', city: 'Астана', rating: 4.8, logoColor: '#1E6FD9', description: 'Многопрофильная клиника: консультации, диагностика, лаборатория.' },
  { id: 'c2', name: 'Медцентр «Шипагер»', city: 'Алматы', rating: 4.7, logoColor: '#0E9F8A', description: 'Сеть медицинских центров с собственной лабораторией.' },
  { id: 'c3', name: 'Семейная клиника «Мейірім»', city: 'Астана', rating: 4.9, logoColor: '#E0663C', description: 'Семейная медицина и педиатрия, прикрепление ПМСП.' },
  { id: 'c4', name: 'Многопрофильная больница «Арқау Мед»', city: 'Астана', rating: 4.7, logoColor: '#7A4FD0', description: 'Круглосуточный стационар и поликлиника: хирургия, травматология, терапия.' },
  { id: 'c5', name: 'Детская больница «Ботақан»', city: 'Алматы', rating: 4.9, logoColor: '#D94F8A', description: 'Детский стационар и консультации детских специалистов.' },
  { id: 'c6', name: 'Диагностический центр «Айқын»', city: 'Астана', rating: 4.6, logoColor: '#2B8FB3', description: 'УЗИ, функциональная диагностика и консультации специалистов.' },
  { id: 'c7', name: 'Больница «Оңтүстік Шипа»', city: 'Шымкент', rating: 4.6, logoColor: '#C9871F', description: 'Многопрофильный стационар с поликлиническим отделением.' },
  { id: 'c8', name: 'Больница «Кенші Мед»', city: 'Караганда', rating: 4.7, logoColor: '#4C6B8A', description: 'Многопрофильная больница: терапия, хирургия, травматология.' },
  { id: 'c9', name: 'Хирургическая больница «Тірек»', city: 'Алматы', rating: 4.8, logoColor: '#3F8F4F', description: 'Плановая хирургия, травматология и гинекология.' },
  { id: 'c10', name: 'Многопрофильная больница «Ақсұңқар»', city: 'Петропавловск', rating: 4.7, logoColor: '#A0522D', description: 'Вымышленная демо-клиника: стационар, хирургия, травматология, кардиология.' },
  { id: 'c11', name: 'Семейная поликлиника «Жеті Қайың»', city: 'Петропавловск', rating: 4.7, logoColor: '#2E8B57', description: 'Вымышленная демо-клиника: семейная медицина, прикрепление ПМСП.' },
  { id: 'c12', name: 'Детская больница «Күншуақ»', city: 'Петропавловск', rating: 4.7, logoColor: '#C2560C', description: 'Вымышленная демо-клиника: педиатрия и детские специалисты.' },
  { id: 'c13', name: 'Диагностический центр «Анық»', city: 'Петропавловск', rating: 4.7, logoColor: '#3558A8', description: 'Вымышленная демо-клиника: УЗИ, лаборатория, консультации.' },
];

export const branches: Branch[] = [
  { id: 'b1', clinicId: 'c1', name: 'Филиал Есиль', address: '010000, Астана, район Есиль, ул. Сарайшык, 34', phone: '+7 7172 55 00 01', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b2', clinicId: 'c1', name: 'Филиал Сарыарка', address: '010000, Астана, район Сарыарка, пр. Сарыарка, 31', phone: '+7 7172 55 00 02', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b3', clinicId: 'c2', name: 'Филиал Бостандык', address: '050040, Алматы, Бостандыкский район, пр. Аль-Фараби, 77', phone: '+7 727 300 10 10', workHours: 'Пн–Сб 08:00–21:00' },
  { id: 'b4', clinicId: 'c2', name: 'Филиал Алмалы', address: '050012, Алматы, Алмалинский район, ул. Толе би, 101', phone: '+7 727 300 10 20', workHours: 'Пн–Сб 09:00–20:00' },
  { id: 'b5', clinicId: 'c3', name: 'Главный корпус', address: '010000, Астана, район Байконур, ул. Жубанова, 10', phone: '+7 7172 77 30 30', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b6', clinicId: 'c4', name: 'Стационар', address: '010000, Астана, район Нура, ул. Сыганак, 18', phone: '+7 700 000 04 06', workHours: 'Круглосуточно, приём врачей Пн–Сб 08:00–20:00' },
  { id: 'b7', clinicId: 'c4', name: 'Поликлиника', address: '010000, Астана, район Байконур, пр. Абая, 63', phone: '+7 700 000 04 07', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b8', clinicId: 'c5', name: 'Детский стационар', address: '050008, Алматы, Бостандыкский район, пр. Абая, 52', phone: '+7 700 000 05 08', workHours: 'Круглосуточно, приём врачей Пн–Сб 08:00–20:00' },
  { id: 'b9', clinicId: 'c5', name: 'Детское консультативное отделение', address: '050051, Алматы, Медеуский район, пр. Достык, 132', phone: '+7 700 000 05 09', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b10', clinicId: 'c6', name: 'Центральный филиал', address: '010000, Астана, район Байконур, пр. Республики, 24', phone: '+7 700 000 06 10', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b11', clinicId: 'c6', name: 'Филиал Алматинский', address: '010000, Астана, район Алматы, ул. Петрова, 18', phone: '+7 700 000 06 11', workHours: 'Пн–Сб 09:00–20:00' },
  { id: 'b12', clinicId: 'c7', name: 'Стационар', address: '160011, Шымкент, Аль-Фарабийский район, пр. Тауке хана, 43', phone: '+7 700 000 07 12', workHours: 'Круглосуточно, приём врачей Пн–Сб 08:00–20:00' },
  { id: 'b13', clinicId: 'c7', name: 'Поликлиническое отделение', address: '160042, Шымкент, район Туран, пр. Кунаева, 59', phone: '+7 700 000 07 13', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b14', clinicId: 'c8', name: 'Стационар', address: '100017, Караганда, пр. Нурсултана Назарбаева, 33', phone: '+7 700 000 08 14', workHours: 'Круглосуточно, приём врачей Пн–Сб 08:00–20:00' },
  { id: 'b15', clinicId: 'c8', name: 'Поликлиника', address: '100012, Караганда, ул. Ермекова, 52', phone: '+7 700 000 08 15', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b16', clinicId: 'c9', name: 'Главный корпус', address: '050004, Алматы, Алмалинский район, пр. Абылай хана, 60', phone: '+7 700 000 09 16', workHours: 'Круглосуточно, приём врачей Пн–Сб 08:00–20:00' },
  { id: 'b17', clinicId: 'c10', name: 'Стационар', address: '150000, Петропавловск, ул. Конституции Казахстана, 28', phone: '+7 700 000 10 17', workHours: 'Круглосуточно, приём врачей Пн–Сб 08:00–20:00' },
  { id: 'b18', clinicId: 'c11', name: 'Филиал Центр', address: '150000, Петропавловск, ул. Жамбыла, 174', phone: '+7 700 000 11 18', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b19', clinicId: 'c11', name: 'Филиал на Абая', address: '150000, Петропавловск, ул. Абая, 90', phone: '+7 700 000 11 19', workHours: 'Пн–Сб 08:00–20:00' },
  { id: 'b20', clinicId: 'c12', name: 'Главный корпус', address: '150000, Петропавловск, ул. Сатпаева, 30', phone: '+7 700 000 12 20', workHours: 'Круглосуточно, приём врачей Пн–Сб 08:00–20:00' },
  { id: 'b21', clinicId: 'c13', name: 'Лаборатория и диагностика', address: '150000, Петропавловск, ул. Букетова, 31', phone: '+7 700 000 13 21', workHours: 'Пн–Сб 08:00–20:00' },
];

export const specialties: Specialty[] = [
  { id: 's1', name: 'Терапевт', icon: 'medkit-outline' },
  { id: 's2', name: 'Кардиолог', icon: 'heart-outline' },
  { id: 's3', name: 'Невролог', icon: 'flash-outline' },
  { id: 's4', name: 'Педиатр', icon: 'happy-outline' },
  { id: 's5', name: 'Эндокринолог', icon: 'water-outline' },
  { id: 's6', name: 'Гастроэнтеролог', icon: 'nutrition-outline' },
  { id: 's7', name: 'Офтальмолог', icon: 'eye-outline' },
  { id: 's8', name: 'ЛОР', icon: 'ear-outline' },
  { id: 's9', name: 'Хирург', icon: 'bandage-outline' },
  { id: 's10', name: 'Травматолог', icon: 'body-outline' },
  { id: 's11', name: 'Гинеколог', icon: 'woman-outline' },
  { id: 's12', name: 'Врач УЗИ', icon: 'scan-outline' },
];

export const doctors: Doctor[] = [
  { id: 'd1', fullName: 'Сапаров Ерлан Маратович', specialtyId: 's1', branchIds: ['b1', 'b2', 'b5'], experienceYears: 12, category: 'Высшая категория', rating: 4.9, price: 9000 },
  { id: 'd2', fullName: 'Ахметова Динара Кайратовна', specialtyId: 's2', branchIds: ['b1'], experienceYears: 18, category: 'Высшая категория, к.м.н.', rating: 4.9, price: 14000 },
  { id: 'd3', fullName: 'Ли Сергей Александрович', specialtyId: 's3', branchIds: ['b2'], experienceYears: 9, category: 'Первая категория', rating: 4.6, price: 11000 },
  { id: 'd4', fullName: 'Оспанова Гульнар Ермековна', specialtyId: 's5', branchIds: ['b1', 'b2'], experienceYears: 15, category: 'Высшая категория', rating: 4.8, price: 12000 },
  { id: 'd5', fullName: 'Бекова Асель Нуржановна', specialtyId: 's7', branchIds: ['b2'], experienceYears: 7, category: 'Первая категория', rating: 4.7, price: 10000 },
  { id: 'd6', fullName: 'Касымов Тимур Берикович', specialtyId: 's1', branchIds: ['b3', 'b4'], experienceYears: 10, category: 'Первая категория', rating: 4.7, price: 10000 },
  { id: 'd7', fullName: 'Иванова Ольга Петровна', specialtyId: 's2', branchIds: ['b3'], experienceYears: 22, category: 'Высшая категория', rating: 4.9, price: 15000 },
  { id: 'd8', fullName: 'Нурпеисов Азамат Ерланович', specialtyId: 's6', branchIds: ['b3', 'b4'], experienceYears: 11, category: 'Высшая категория', rating: 4.8, price: 13000 },
  { id: 'd9', fullName: 'Жакупова Мадина Сериковна', specialtyId: 's8', branchIds: ['b4'], experienceYears: 6, category: 'Вторая категория', rating: 4.5, price: 9000 },
  { id: 'd10', fullName: 'Абенова Камила Маратовна', specialtyId: 's4', branchIds: ['b5'], experienceYears: 14, category: 'Высшая категория', rating: 5.0, price: 8000 },
  { id: 'd11', fullName: 'Мусин Руслан Аскарович', specialtyId: 's1', branchIds: ['b5'], experienceYears: 8, category: 'Первая категория', rating: 4.8, price: 7000 },
  { id: 'd12', fullName: 'Ким Виктория Игоревна', specialtyId: 's3', branchIds: ['b5', 'b1'], experienceYears: 13, category: 'Высшая категория', rating: 4.8, price: 12000 },
  { id: 'd13', fullName: 'Тлеубаев Нурлан Сабитович', specialtyId: 's9', branchIds: ['b6', 'b7'], experienceYears: 17, category: 'Высшая категория', rating: 4.8, price: 13000 },
  { id: 'd14', fullName: 'Серикбай Жанар Ануарбековна', specialtyId: 's10', branchIds: ['b6'], experienceYears: 12, category: 'Высшая категория', rating: 4.7, price: 12000 },
  { id: 'd15', fullName: 'Абдрахманов Даулет Канатович', specialtyId: 's1', branchIds: ['b7', 'b6'], experienceYears: 9, category: 'Первая категория', rating: 4.6, price: 8500 },
  { id: 'd16', fullName: 'Юсупова Камшат Бауыржановна', specialtyId: 's11', branchIds: ['b7'], experienceYears: 14, category: 'Высшая категория', rating: 4.8, price: 12000 },
  { id: 'd17', fullName: 'Есимова Айнур Толегеновна', specialtyId: 's4', branchIds: ['b8', 'b9'], experienceYears: 16, category: 'Высшая категория', rating: 4.9, price: 11000 },
  { id: 'd18', fullName: 'Рахимов Санжар Ильясович', specialtyId: 's9', branchIds: ['b8'], experienceYears: 11, category: 'Первая категория', rating: 4.7, price: 13000 },
  { id: 'd19', fullName: 'Петренко Наталья Андреевна', specialtyId: 's8', branchIds: ['b9'], experienceYears: 10, category: 'Первая категория', rating: 4.7, price: 10000 },
  { id: 'd20', fullName: 'Байжанов Алмас Кайсарович', specialtyId: 's3', branchIds: ['b9', 'b8'], experienceYears: 13, category: 'Высшая категория', rating: 4.8, price: 12500 },
  { id: 'd21', fullName: 'Калиева Сабина Маратовна', specialtyId: 's12', branchIds: ['b10', 'b11'], experienceYears: 8, category: 'Первая категория', rating: 4.6, price: 9000 },
  { id: 'd22', fullName: 'Омаров Бекзат Нурланович', specialtyId: 's2', branchIds: ['b10'], experienceYears: 15, category: 'Высшая категория', rating: 4.7, price: 13500 },
  { id: 'd23', fullName: 'Цой Марина Львовна', specialtyId: 's5', branchIds: ['b11', 'b10'], experienceYears: 12, category: 'Высшая категория', rating: 4.7, price: 11500 },
  { id: 'd24', fullName: 'Турсунов Фархад Рустамович', specialtyId: 's9', branchIds: ['b12'], experienceYears: 19, category: 'Высшая категория', rating: 4.8, price: 10000 },
  { id: 'd25', fullName: 'Мырзабекова Лаура Сакеновна', specialtyId: 's1', branchIds: ['b13', 'b12'], experienceYears: 7, category: 'Первая категория', rating: 4.6, price: 7000 },
  { id: 'd26', fullName: 'Исмаилова Зарина Бахтияровна', specialtyId: 's11', branchIds: ['b13'], experienceYears: 11, category: 'Первая категория', rating: 4.7, price: 9000 },
  { id: 'd27', fullName: 'Досжанов Ержан Муратович', specialtyId: 's10', branchIds: ['b12', 'b13'], experienceYears: 10, category: 'Первая категория', rating: 4.6, price: 9500 },
  { id: 'd28', fullName: 'Шмидт Андрей Викторович', specialtyId: 's9', branchIds: ['b14'], experienceYears: 21, category: 'Высшая категория', rating: 4.9, price: 11000 },
  { id: 'd29', fullName: 'Кенжебаев Олжас Талгатович', specialtyId: 's10', branchIds: ['b14', 'b15'], experienceYears: 9, category: 'Первая категория', rating: 4.6, price: 9500 },
  { id: 'd30', fullName: 'Садыкова Меруерт Жанатовна', specialtyId: 's1', branchIds: ['b15'], experienceYears: 13, category: 'Высшая категория', rating: 4.8, price: 7500 },
  { id: 'd31', fullName: 'Галиева Алия Ринатовна', specialtyId: 's2', branchIds: ['b15', 'b14'], experienceYears: 16, category: 'Высшая категория', rating: 4.8, price: 11000 },
  { id: 'd32', fullName: 'Нургалиев Арман Бейбитович', specialtyId: 's9', branchIds: ['b16'], experienceYears: 18, category: 'Высшая категория', rating: 4.9, price: 16000 },
  { id: 'd33', fullName: 'Власова Екатерина Юрьевна', specialtyId: 's11', branchIds: ['b16'], experienceYears: 12, category: 'Высшая категория', rating: 4.8, price: 14000 },
  { id: 'd34', fullName: 'Жаксылыков Диас Еркинович', specialtyId: 's10', branchIds: ['b16'], experienceYears: 6, category: 'Вторая категория', rating: 4.5, price: 11000 },
  { id: 'd35', fullName: 'Айтбаев Серик Жомартович', specialtyId: 's9', branchIds: ['b17'], experienceYears: 20, category: 'Высшая категория', rating: 4.8, price: 9500 },
  { id: 'd36', fullName: 'Мельник Ирина Владимировна', specialtyId: 's1', branchIds: ['b17'], experienceYears: 15, category: 'Высшая категория', rating: 4.7, price: 7000 },
  { id: 'd37', fullName: 'Темирханов Ануар Болатович', specialtyId: 's10', branchIds: ['b17'], experienceYears: 10, category: 'Первая категория', rating: 4.6, price: 8500 },
  { id: 'd38', fullName: 'Шаймерденова Ляззат Кабдуловна', specialtyId: 's2', branchIds: ['b17'], experienceYears: 17, category: 'Высшая категория', rating: 4.8, price: 10500 },
  { id: 'd39', fullName: 'Козлова Татьяна Николаевна', specialtyId: 's1', branchIds: ['b18', 'b19'], experienceYears: 19, category: 'Высшая категория', rating: 4.9, price: 6000 },
  { id: 'd40', fullName: 'Утегенов Марат Сагынович', specialtyId: 's3', branchIds: ['b18'], experienceYears: 11, category: 'Первая категория', rating: 4.6, price: 8000 },
  { id: 'd41', fullName: 'Бердибаева Индира Асхатовна', specialtyId: 's11', branchIds: ['b19', 'b18'], experienceYears: 13, category: 'Высшая категория', rating: 4.7, price: 8500 },
  { id: 'd42', fullName: 'Ташенова Гаухар Ермуратовна', specialtyId: 's4', branchIds: ['b20'], experienceYears: 14, category: 'Высшая категория', rating: 4.9, price: 7500 },
  { id: 'd43', fullName: 'Литвин Павел Олегович', specialtyId: 's8', branchIds: ['b20'], experienceYears: 8, category: 'Первая категория', rating: 4.6, price: 8000 },
  { id: 'd44', fullName: 'Нургожина Аида Сериковна', specialtyId: 's12', branchIds: ['b21'], experienceYears: 9, category: 'Первая категория', rating: 4.7, price: 7500 },
  { id: 'd45', fullName: 'Сейтжанов Адиль Русланович', specialtyId: 's5', branchIds: ['b21'], experienceYears: 12, category: 'Высшая категория', rating: 4.7, price: 8500 },
];

export const patients: Patient[] = [
  { id: 'p1', fullName: 'Нурланова Айгерим Болатовна', birthDate: '1991-04-17', gender: 'F', iin: '910417450123', phone: '+7 701 111 22 33', bloodType: 'A(II) Rh+', allergies: ['Пенициллин'], chronic: ['Железодефицитная анемия лёгкой степени'], surgeries: ['Аппендэктомия (2012)'], attachedClinicId: 'c1' },
  { id: 'p2', fullName: 'Ахметов Данияр Серикович', birthDate: '1968-09-02', gender: 'M', iin: '680902300456', phone: '+7 702 222 33 44', bloodType: 'O(I) Rh+', allergies: [], chronic: ['Артериальная гипертензия II ст.'], surgeries: [], attachedClinicId: 'c1' },
  { id: 'p3', fullName: 'Ким Елена Викторовна', birthDate: '1983-12-25', gender: 'F', iin: '831225400789', phone: '+7 705 333 44 55', bloodType: 'B(III) Rh-', allergies: ['Сульфаниламиды'], chronic: ['Сахарный диабет 2 типа'], surgeries: [], attachedClinicId: 'c1' },
  { id: 'p4', fullName: 'Жумабеков Арман Талгатович', birthDate: '2001-06-11', gender: 'M', iin: '010611500321', phone: '+7 707 444 55 66', bloodType: 'A(II) Rh-', allergies: [], chronic: [], surgeries: [] },
  { id: 'p5', fullName: 'Ибраева Сауле Кенжебековна', birthDate: '1957-02-08', gender: 'F', iin: '570208400654', phone: '+7 708 555 66 77', bloodType: 'AB(IV) Rh+', allergies: ['Аспирин'], chronic: ['ИБС, стенокардия напряжения', 'Хронический гастрит'], surgeries: ['Холецистэктомия (2015)'], attachedClinicId: 'c1' },
  { id: 'p6', fullName: 'Сапаров Ерлан Маратович', birthDate: '1986-03-30', gender: 'M', iin: '860330300987', phone: '+7 701 999 00 11', bloodType: 'O(I) Rh+', allergies: [], chronic: [], surgeries: [], attachedClinicId: 'c1' },
  { id: 'p7', fullName: 'Мукашев Тимур Асылбекович', birthDate: '1979-10-21', gender: 'M', iin: '791021300852', phone: '+7 701 666 77 88', bloodType: 'A(II) Rh+', allergies: [], chronic: [], surgeries: [], attachedClinicId: 'c11' },
  // Без учётных записей: на них держится история приёмов для статистики администратора
  { id: 'p8', fullName: 'Тестова Анна Демоевна', birthDate: '1988-05-14', gender: 'F', iin: '880514400111', phone: '+7 700 000 80 08', allergies: [], chronic: [], surgeries: [] },
  { id: 'p9', fullName: 'Примеров Олег Демоевич', birthDate: '1975-11-03', gender: 'M', iin: '751103300222', phone: '+7 700 000 80 09', allergies: [], chronic: [], surgeries: [] },
  { id: 'p10', fullName: 'Үлгібаева Жанна Демоқызы', birthDate: '1996-01-27', gender: 'F', iin: '960127400333', phone: '+7 700 000 80 10', allergies: [], chronic: [], surgeries: [] },
];

export const users: User[] = [
  { id: 'u1', fullName: 'Айгерим Нурланова', phone: '+7 701 111 22 33', iin: '910417450123', roles: ['patient'], patientId: 'p1' },
  { id: 'u2', fullName: 'Ерлан Сапаров', phone: '+7 701 999 00 11', iin: '860330300987', roles: ['doctor', 'patient'], doctorId: 'd1', patientId: 'p6' },
  { id: 'u3', fullName: 'Динара Ахметова', phone: '+7 701 777 88 99', iin: '780515400111', roles: ['doctor'], doctorId: 'd2' },
];

export const appointments: Appointment[] = [
  // Сегодня у терапевта Сапарова (d1)
  { id: 'a1', patientId: 'p2', doctorId: 'd1', branchId: 'b1', clinicId: 'c1', start: dt(0, 9, 0), end: dt(0, 9, 30), status: 'completed', reason: 'Контроль давления', visitId: 'v10' },
  { id: 'a2', patientId: 'p3', doctorId: 'd1', branchId: 'b1', clinicId: 'c1', start: dt(0, 10, 0), end: dt(0, 10, 30), status: 'scheduled', reason: 'Повышенный сахар, слабость' },
  { id: 'a3', patientId: 'p1', doctorId: 'd1', branchId: 'b1', clinicId: 'c1', start: dt(0, 11, 30), end: dt(0, 12, 0), status: 'scheduled', reason: 'Результаты анализов, утомляемость' },
  { id: 'a4', patientId: 'p4', doctorId: 'd1', branchId: 'b1', clinicId: 'c1', start: dt(0, 14, 0), end: dt(0, 14, 30), status: 'scheduled', reason: 'Температура, кашель 3 дня' },
  { id: 'a5', patientId: 'p5', doctorId: 'd1', branchId: 'b2', clinicId: 'c1', start: dt(0, 16, 0), end: dt(0, 16, 30), status: 'scheduled', reason: 'Боли в эпигастрии' },
  // Вторая клиника того же врача: расписание и карта не смешиваются с первой
  { id: 'a13', patientId: 'p4', doctorId: 'd1', branchId: 'b5', clinicId: 'c3', start: dt(0, 18, 0), end: dt(0, 18, 30), status: 'scheduled', reason: 'Повторный осмотр после ОРВИ' },
  { id: 'a14', patientId: 'p8', doctorId: 'd1', branchId: 'b5', clinicId: 'c3', start: dt(0, 18, 30), end: dt(0, 19, 0), status: 'scheduled', reason: 'Профилактический осмотр' },
  { id: 'a15', patientId: 'p4', doctorId: 'd1', branchId: 'b5', clinicId: 'c3', start: dt(-7, 18, 0), end: dt(-7, 18, 30), status: 'completed', visitId: 'v13' },
  // Завтра
  { id: 'a6', patientId: 'p2', doctorId: 'd1', branchId: 'b2', clinicId: 'c1', start: dt(1, 9, 30), end: dt(1, 10, 0), status: 'scheduled', reason: 'Справка 086/у' },
  { id: 'a7', patientId: 'p5', doctorId: 'd1', branchId: 'b2', clinicId: 'c1', start: dt(1, 12, 0), end: dt(1, 12, 30), status: 'scheduled', reason: 'Повторный приём' },
  // Будущие записи пациентки Айгерим
  { id: 'a8', patientId: 'p1', doctorId: 'd2', branchId: 'b1', clinicId: 'c1', start: dt(3, 15, 0), end: dt(3, 15, 30), status: 'scheduled', reason: 'Консультация кардиолога по ЭКГ' },
  // Прошлые
  { id: 'a9', patientId: 'p1', doctorId: 'd1', branchId: 'b1', clinicId: 'c1', start: dt(-40, 10, 0), end: dt(-40, 10, 30), status: 'completed', visitId: 'v1' },
  { id: 'a10', patientId: 'p1', doctorId: 'd4', branchId: 'b2', clinicId: 'c1', start: dt(-21, 11, 0), end: dt(-21, 11, 30), status: 'completed', visitId: 'v2' },
  { id: 'a11', patientId: 'p1', doctorId: 'd9', branchId: 'b4', clinicId: 'c2', start: dt(-120, 17, 0), end: dt(-120, 17, 30), status: 'completed', visitId: 'v3' },
  // Пациент-врач Ерлан тоже записан к офтальмологу
  { id: 'a12', patientId: 'p6', doctorId: 'd5', branchId: 'b2', clinicId: 'c1', start: dt(5, 18, 0), end: dt(5, 18, 30), status: 'scheduled', reason: 'Профосмотр' },
];

export const visits: Visit[] = [
  {
    id: 'v1', appointmentId: 'a9', patientId: 'p1', doctorId: 'd1', branchId: 'b1', date: dt(-40, 10, 0),
    complaints: 'Слабость, быстрая утомляемость, головокружение при вставании.',
    anamnesis: 'Симптомы около 2 месяцев. Обильные менструации.',
    objective: 'Кожные покровы бледные. АД 105/70, ЧСС 88. Тоны сердца ясные.',
    diagnosis: { code: 'D50.9', name: 'Железодефицитная анемия неуточнённая' },
    recommendations: 'ОАК, ферритин в динамике. Препараты железа 3 месяца. Контроль через 6 недель.',
    protocolId: 'pr4',
  },
  {
    id: 'v2', appointmentId: 'a10', patientId: 'p1', doctorId: 'd4', branchId: 'b2', date: dt(-21, 11, 0),
    complaints: 'Плановая консультация, сердцебиение.',
    anamnesis: 'У матери гипотиреоз.',
    objective: 'Щитовидная железа не увеличена, узлы не пальпируются.',
    diagnosis: { code: 'Z01.8', name: 'Плановое обследование' },
    recommendations: 'ТТГ, УЗИ щитовидной железы. Данных за патологию щитовидной железы нет.',
  },
  {
    id: 'v3', appointmentId: 'a11', patientId: 'p1', doctorId: 'd9', branchId: 'b4', date: dt(-120, 17, 0),
    complaints: 'Заложенность носа, боль в горле, t 37.8.',
    anamnesis: 'Болеет 3 дня.',
    objective: 'Зев гиперемирован, миндалины не увеличены.',
    diagnosis: { code: 'J06.9', name: 'ОРВИ' },
    recommendations: 'Обильное питьё, промывание носа, парацетамол при t > 38.5.',
    protocolId: 'pr2',
  },
  {
    id: 'v10', appointmentId: 'a1', patientId: 'p2', doctorId: 'd1', branchId: 'b1', date: dt(0, 9, 0),
    complaints: 'Периодические головные боли, АД до 160/100.',
    anamnesis: 'АГ 8 лет. Принимает лизиноприл 10 мг нерегулярно.',
    objective: 'АД 150/95, ЧСС 76. Отёков нет.',
    diagnosis: { code: 'I11.9', name: 'Гипертензивная болезнь сердца' },
    recommendations: 'Приём препаратов ежедневно, дневник АД, ограничение соли. Контроль через 2 недели.',
    protocolId: 'pr1',
  },
  {
    id: 'v13', appointmentId: 'a15', patientId: 'p4', doctorId: 'd1', branchId: 'b5', date: dt(-7, 18, 0),
    complaints: 'Насморк, кашель, t 37.6.', anamnesis: 'Болеет 2 дня.', objective: 'Зев гиперемирован. В лёгких дыхание везикулярное, хрипов нет.',
    diagnosis: { code: 'J06.9', name: 'Острая инфекция верхних дыхательных путей' },
    recommendations: 'Обильное питьё, покой. Повторный осмотр через неделю.', protocolId: 'pr2',
  },
  {
    id: 'v11', patientId: 'p3', doctorId: 'd4', branchId: 'b1', date: dt(-60, 9, 0),
    complaints: 'Жажда, сухость во рту.', anamnesis: 'СД 2 типа 3 года.', objective: 'ИМТ 31. АД 130/85.',
    diagnosis: { code: 'E11.9', name: 'Сахарный диабет 2 типа без осложнений' },
    recommendations: 'Метформин 1000 мг 2 р/д. HbA1c через 3 месяца.', protocolId: 'pr3',
  },
  {
    id: 'v12', patientId: 'p5', doctorId: 'd8', branchId: 'b3', date: dt(-90, 12, 0),
    complaints: 'Тяжесть в эпигастрии после еды.', anamnesis: 'Гастрит много лет.', objective: 'Живот мягкий, болезненный в эпигастрии.',
    diagnosis: { code: 'K29.5', name: 'Хронический гастрит' }, recommendations: 'ФГДС, тест на H. pylori. Диета.', protocolId: 'pr5',
  },
];

export const labResults: LabResult[] = [
  {
    id: 'l1', patientId: 'p1', title: 'Общий анализ крови', category: 'lab', orderedBy: 'd1', branchId: 'b1', date: d(-39), status: 'ready',
    values: [
      { name: 'Гемоглобин', value: 98, unit: 'г/л', refRange: '120–140', flag: 'low' },
      { name: 'Эритроциты', value: 3.6, unit: '×10¹²/л', refRange: '3.9–4.7', flag: 'low' },
      { name: 'Лейкоциты', value: 6.1, unit: '×10⁹/л', refRange: '4.0–9.0', flag: 'normal' },
      { name: 'Тромбоциты', value: 260, unit: '×10⁹/л', refRange: '180–320', flag: 'normal' },
      { name: 'СОЭ', value: 12, unit: 'мм/ч', refRange: '2–15', flag: 'normal' },
    ],
  },
  {
    id: 'l2', patientId: 'p1', title: 'Общий анализ крови', category: 'lab', orderedBy: 'd1', branchId: 'b1', date: d(-2), status: 'ready',
    values: [
      { name: 'Гемоглобин', value: 112, unit: 'г/л', refRange: '120–140', flag: 'low' },
      { name: 'Эритроциты', value: 4.0, unit: '×10¹²/л', refRange: '3.9–4.7', flag: 'normal' },
      { name: 'Лейкоциты', value: 5.8, unit: '×10⁹/л', refRange: '4.0–9.0', flag: 'normal' },
      { name: 'Тромбоциты', value: 245, unit: '×10⁹/л', refRange: '180–320', flag: 'normal' },
      { name: 'СОЭ', value: 9, unit: 'мм/ч', refRange: '2–15', flag: 'normal' },
    ],
  },
  {
    id: 'l3', patientId: 'p1', title: 'Биохимический анализ крови', category: 'lab', orderedBy: 'd1', branchId: 'b1', date: d(-2), status: 'ready',
    values: [
      { name: 'Ферритин', value: 14, unit: 'нг/мл', refRange: '15–150', flag: 'low' },
      { name: 'Глюкоза', value: 4.9, unit: 'ммоль/л', refRange: '3.9–6.1', flag: 'normal' },
      { name: 'Холестерин общий', value: 5.6, unit: 'ммоль/л', refRange: '< 5.2', flag: 'high' },
      { name: 'АЛТ', value: 21, unit: 'Ед/л', refRange: '< 33', flag: 'normal' },
      { name: 'Креатинин', value: 71, unit: 'мкмоль/л', refRange: '44–80', flag: 'normal' },
    ],
  },
  {
    id: 'l4', patientId: 'p1', title: 'ТТГ', category: 'lab', orderedBy: 'd4', branchId: 'b2', date: d(-20), status: 'ready',
    values: [{ name: 'ТТГ', value: 2.1, unit: 'мМЕ/л', refRange: '0.4–4.0', flag: 'normal' }],
  },
  {
    id: 'l5', patientId: 'p1', title: 'УЗИ щитовидной железы', category: 'imaging', orderedBy: 'd4', branchId: 'b2', date: d(-19), status: 'ready', values: [],
    conclusion: 'Щитовидная железа расположена типично, объём 11.2 мл. Эхоструктура однородная. Узловых образований не выявлено. Заключение: эхо-признаков патологии не выявлено.',
  },
  {
    id: 'l6', patientId: 'p1', title: 'ЭКГ', category: 'functional', orderedBy: 'd1', branchId: 'b1', date: d(-2), status: 'ready', values: [],
    conclusion: 'Ритм синусовый, ЧСС 92 уд/мин. Нормальное положение ЭОС. Синусовая тахикардия. Рекомендована консультация кардиолога.',
  },
  { id: 'l7', patientId: 'p1', title: 'Витамин D (25-OH)', category: 'lab', orderedBy: 'd1', branchId: 'b1', date: d(0), status: 'in_progress', values: [] },
  {
    id: 'l20', patientId: 'p2', title: 'Липидный профиль', category: 'lab', orderedBy: 'd1', branchId: 'b1', date: d(-7), status: 'ready',
    values: [
      { name: 'Холестерин общий', value: 6.4, unit: 'ммоль/л', refRange: '< 5.2', flag: 'high' },
      { name: 'ЛПНП', value: 4.1, unit: 'ммоль/л', refRange: '< 3.0', flag: 'high' },
      { name: 'ЛПВП', value: 1.0, unit: 'ммоль/л', refRange: '> 1.0', flag: 'normal' },
      { name: 'Триглицериды', value: 2.0, unit: 'ммоль/л', refRange: '< 1.7', flag: 'high' },
    ],
  },
  {
    id: 'l30', patientId: 'p3', title: 'Гликированный гемоглобин (HbA1c)', category: 'lab', orderedBy: 'd4', branchId: 'b1', date: d(-5), status: 'ready',
    values: [{ name: 'HbA1c', value: 8.1, unit: '%', refRange: '< 6.0', flag: 'high' }],
  },
  {
    id: 'l31', patientId: 'p3', title: 'Глюкоза крови натощак', category: 'lab', orderedBy: 'd4', branchId: 'b1', date: d(-5), status: 'ready',
    values: [{ name: 'Глюкоза', value: 9.4, unit: 'ммоль/л', refRange: '3.9–6.1', flag: 'high' }],
  },
  {
    id: 'l50', patientId: 'p5', title: 'ФГДС', category: 'imaging', orderedBy: 'd8', branchId: 'b3', date: d(-85), status: 'ready', values: [],
    conclusion: 'Поверхностный гастрит антрального отдела. Тест на H. pylori отрицательный.',
  },
];

export const prescriptions: Prescription[] = [
  { id: 'rx1', patientId: 'p1', doctorId: 'd1', visitId: 'v1', drug: 'Железа сульфат + аскорбиновая кислота', dosage: '100 мг', schedule: '1 таблетка 2 раза в день до еды', durationDays: 90, startDate: d(-40), status: 'active', note: 'Не запивать чаем и молоком' },
  { id: 'rx2', patientId: 'p1', doctorId: 'd1', visitId: 'v1', drug: 'Колекальциферол (витамин D3)', dosage: '2000 МЕ', schedule: '1 раз в день во время еды', durationDays: 60, startDate: d(-40), status: 'active' },
  { id: 'rx3', patientId: 'p1', doctorId: 'd9', visitId: 'v3', drug: 'Парацетамол', dosage: '500 мг', schedule: 'При t > 38.5, не чаще 4 раз в день', durationDays: 5, startDate: d(-120), status: 'completed' },
  { id: 'rx10', patientId: 'p2', doctorId: 'd1', visitId: 'v10', drug: 'Лизиноприл', dosage: '10 мг', schedule: '1 раз утром', durationDays: 180, startDate: d(0), status: 'active' },
  { id: 'rx11', patientId: 'p2', doctorId: 'd1', visitId: 'v10', drug: 'Аторвастатин', dosage: '20 мг', schedule: '1 раз вечером', durationDays: 180, startDate: d(0), status: 'active' },
  { id: 'rx30', patientId: 'p3', doctorId: 'd4', visitId: 'v11', drug: 'Метформин', dosage: '1000 мг', schedule: '2 раза в день во время еды', durationDays: 180, startDate: d(-60), status: 'active' },
];

export const documents: MedDocument[] = [
  { id: 'doc1', patientId: 'p1', type: 'conclusion', title: 'Консультативное заключение терапевта', date: d(-40), issuedBy: 'Сапаров Е. М.', branchId: 'b1', body: 'Диагноз: D50.9 Железодефицитная анемия неуточнённая.\n\nРекомендовано: препараты железа 3 месяца, контроль ОАК и ферритина через 6 недель, консультация гинеколога.' },
  { id: 'doc2', patientId: 'p1', type: 'referral', title: 'Направление на консультацию кардиолога', date: d(-2), issuedBy: 'Сапаров Е. М.', branchId: 'b1', body: 'Направляется на консультацию кардиолога.\nПричина: синусовая тахикардия по ЭКГ (ЧСС 92).\nСрок действия: 30 дней.' },
  { id: 'doc3', patientId: 'p1', type: 'certificate', title: 'Медицинская справка форма 075/у', date: d(-150), issuedBy: 'Медцентр «Шипагер»', branchId: 'b3', body: 'Справка выдана для предоставления по месту работы.\nПротивопоказаний к работе не выявлено.' },
  { id: 'doc4', patientId: 'p1', type: 'sick_leave', title: 'Лист временной нетрудоспособности', date: d(-120), issuedBy: 'Жакупова М. С.', branchId: 'b4', body: 'Период нетрудоспособности: 5 дней.\nДиагноз: J06.9 ОРВИ.\nЭлектронный лист зарегистрирован.' },
  { id: 'doc5', patientId: 'p1', type: 'discharge', title: 'Выписка из медицинской карты', date: d(-21), issuedBy: 'Оспанова Г. Е.', branchId: 'b2', body: 'Результаты обследования щитовидной железы: ТТГ 2.1 мМЕ/л (норма), УЗИ без патологии.\nДиагноз: Z01.8 Плановое обследование.' },
];

export const protocols: ClinicalProtocol[] = [
  {
    id: 'pr1', title: 'Артериальная гипертензия', icd: ['I10', 'I11.9'], specialtyIds: ['s1', 's2'],
    diagnosis: { code: 'I10', name: 'Эссенциальная (первичная) гипертензия' },
    summary: 'Стойкое повышение САД ≥ 140 и/или ДАД ≥ 90 мм рт. ст.',
    criteria: ['Офисное АД ≥ 140/90 при повторных измерениях', 'СМАД: среднесуточное ≥ 130/80', 'Исключение вторичных гипертензий'],
    exams: ['ОАК', 'Липидный профиль', 'Креатинин, СКФ', 'Глюкоза', 'ЭКГ', 'ОАМ'],
    labOrders: ['Липидный профиль', 'Креатинин крови', 'ЭКГ', 'Общий анализ мочи'],
    treatment: [
      { drug: 'Лизиноприл', dosage: '10 мг', schedule: '1 раз утром', durationDays: 180 },
      { drug: 'Амлодипин', dosage: '5 мг', schedule: '1 раз в день', durationDays: 180 },
    ],
    template: {
      complaints: 'Головные боли, повышение АД до ___/___ мм рт. ст.',
      anamnesis: 'АГ в течение ___ лет. Принимает: ___.',
      objective: 'АД ___/___ мм рт. ст., ЧСС ___. Отёков нет.',
      recommendations: 'Ежедневный приём антигипертензивных препаратов, дневник АД, ограничение соли < 5 г/сут. Контроль через 2 недели.',
    },
  },
  {
    id: 'pr2', title: 'ОРВИ у взрослых', icd: ['J06.9'], specialtyIds: ['s1', 's8', 's4'],
    diagnosis: { code: 'J06.9', name: 'Острая инфекция верхних дыхательных путей' },
    summary: 'Острое инфекционное заболевание дыхательных путей вирусной этиологии.',
    criteria: ['Острое начало, лихорадка', 'Катаральные явления', 'Отсутствие признаков бактериальной инфекции'],
    exams: ['Осмотр, термометрия', 'ОАК — по показаниям'],
    labOrders: ['Общий анализ крови'],
    treatment: [
      { drug: 'Парацетамол', dosage: '500 мг', schedule: 'При t > 38.5, до 4 раз в день', durationDays: 5 },
      { drug: 'Натрия хлорид 0.9% (спрей)', dosage: '2 впрыска', schedule: '3–4 раза в день', durationDays: 7 },
    ],
    template: {
      complaints: 'Повышение температуры до ___, кашель, насморк, боль в горле.',
      anamnesis: 'Болеет ___ дня. Контакт с больными: ___.',
      objective: 't ___ °C. Зев гиперемирован. Дыхание везикулярное, хрипов нет. SpO2 ___%.',
      recommendations: 'Обильное питьё, домашний режим. При ухудшении — повторное обращение.',
    },
  },
  {
    id: 'pr3', title: 'Сахарный диабет 2 типа', icd: ['E11.9'], specialtyIds: ['s1', 's5'],
    diagnosis: { code: 'E11.9', name: 'Сахарный диабет 2 типа без осложнений' },
    summary: 'Хроническая гипергликемия вследствие инсулинорезистентности.',
    criteria: ['Глюкоза натощак ≥ 7.0 ммоль/л', 'HbA1c ≥ 6.5%', 'Случайная глюкоза ≥ 11.1 ммоль/л с симптомами'],
    exams: ['HbA1c', 'Глюкоза натощак', 'Липидный профиль', 'Креатинин, СКФ', 'Микроальбуминурия', 'Осмотр глазного дна'],
    labOrders: ['Гликированный гемоглобин (HbA1c)', 'Глюкоза крови натощак', 'Липидный профиль', 'Креатинин крови'],
    treatment: [{ drug: 'Метформин', dosage: '1000 мг', schedule: '2 раза в день во время еды', durationDays: 90 }],
    template: {
      complaints: 'Жажда, сухость во рту, слабость.',
      anamnesis: 'СД 2 типа ___ лет. Самоконтроль гликемии: ___.',
      objective: 'ИМТ ___. АД ___/___. Стопы: чувствительность сохранена.',
      recommendations: 'Диета, физическая активность 150 мин/нед, самоконтроль гликемии. HbA1c через 3 месяца.',
    },
  },
  {
    id: 'pr4', title: 'Железодефицитная анемия', icd: ['D50.9'], specialtyIds: ['s1'],
    diagnosis: { code: 'D50.9', name: 'Железодефицитная анемия неуточнённая' },
    summary: 'Анемия вследствие дефицита железа в организме.',
    criteria: ['Hb < 120 г/л у женщин, < 130 г/л у мужчин', 'Ферритин < 30 нг/мл', 'Микроцитоз, гипохромия'],
    exams: ['ОАК с ретикулоцитами', 'Ферритин', 'Сывороточное железо', 'Поиск источника кровопотери'],
    labOrders: ['Общий анализ крови', 'Ферритин', 'Сывороточное железо'],
    treatment: [{ drug: 'Железа сульфат + аскорбиновая кислота', dosage: '100 мг', schedule: '1 таблетка 2 раза в день до еды', durationDays: 90 }],
    template: {
      complaints: 'Слабость, утомляемость, головокружение.',
      anamnesis: 'Симптомы ___ месяцев. Принимает препараты железа: ___.',
      objective: 'Кожа ___. АД ___/___, ЧСС ___.',
      recommendations: 'Продолжить препараты железа. ОАК и ферритин через 6 недель.',
    },
  },
  {
    id: 'pr5', title: 'Хронический гастрит', icd: ['K29.5'], specialtyIds: ['s1', 's6'],
    diagnosis: { code: 'K29.5', name: 'Хронический гастрит неуточнённый' },
    summary: 'Хроническое воспаление слизистой оболочки желудка.',
    criteria: ['Диспепсия', 'Эндоскопические и морфологические признаки гастрита'],
    exams: ['ФГДС с биопсией', 'Тест на H. pylori', 'ОАК'],
    labOrders: ['ФГДС', 'Тест на H. pylori', 'Общий анализ крови'],
    treatment: [{ drug: 'Омепразол', dosage: '20 мг', schedule: '2 раза в день за 30 мин до еды', durationDays: 28 }],
    template: {
      complaints: 'Боль/тяжесть в эпигастрии после еды, изжога.',
      anamnesis: 'Жалобы в течение ___. Связь с приёмом пищи: ___.',
      objective: 'Живот мягкий, болезненный в эпигастрии. Симптомы раздражения брюшины отрицательные.',
      recommendations: 'Дробное питание, исключить НПВС. Контроль после ФГДС.',
    },
  },
  {
    id: 'pr6', title: 'Мигрень', icd: ['G43.9'], specialtyIds: ['s3', 's1'],
    diagnosis: { code: 'G43.9', name: 'Мигрень неуточнённая' },
    summary: 'Первичная головная боль с приступами пульсирующей боли.',
    criteria: ['≥ 5 приступов длительностью 4–72 ч', 'Односторонняя пульсирующая боль', 'Тошнота, фото/фонофобия'],
    exams: ['Неврологический осмотр', 'Дневник головной боли', 'МРТ — при «красных флагах»'],
    labOrders: ['МРТ головного мозга'],
    treatment: [{ drug: 'Ибупрофен', dosage: '400 мг', schedule: 'В начале приступа', durationDays: 30 }],
    template: {
      complaints: 'Приступообразная пульсирующая головная боль, ___ раз в месяц.',
      anamnesis: 'Головные боли с ___ лет. Провоцирующие факторы: ___.',
      objective: 'Неврологический статус без очаговой симптоматики.',
      recommendations: 'Дневник головной боли, режим сна, избегать триггеров.',
    },
  },
];
