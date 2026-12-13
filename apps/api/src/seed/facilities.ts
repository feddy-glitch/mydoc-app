/**
 * Справочник настоящих медицинских учреждений Петропавловска. Собран вручную из открытых источников.
 * Учреждения НЕ подключены к MyDoc: записи, врачей и расписаний у них здесь нет, только адрес, телефон и маршрут.
 * При расхождении адресов и телефонов взят официальный сайт. Координаты — © участники OpenStreetMap.
 */
export const VERIFIED_AT = '2026-12-12';

const REGION = 'https://pharmgorodok.kz/%D0%BD%D0%B0%D1%81%D0%B5%D0%BB%D0%B5%D0%BD%D0%B8%D1%8E/18-%D0%BF%D0%BE%D0%BB%D0%B8%D0%BA%D0%BB%D0%B8%D0%BD%D0%B8%D0%BA%D0%B8-%D0%B8-%D0%B1%D0%BE%D0%BB%D1%8C%D0%BD%D0%B8%D1%86%D1%8B.html'; // Центр фармацевтической информации СКО
const OB = 'https://ob.sko.kz/ob.sko.kz/page/read/contacts2139.html?lang=ru';
const GP2 = 'https://2gorpol.kz/ru/kontakty';
const SPRAV = 'https://petropavlovsk-kz.spravker.ru/polikliniki/';
const MEDEL = 'https://company.medelement.com/search/filter/государственные-больницы-петропавловск';
const OSM = 'https://www.openstreetmap.org';

export interface Facility {
  id: string;
  kind: 'hospital' | 'polyclinic' | 'center' | 'emergency' | 'private';
  name: string;
  address: string;
  phones: string[];
  coords?: [number, number];
  website?: string;
  sources: string[];
}

export const facilities: Facility[] = [
  { id: 'f1', kind: 'hospital', name: 'Многопрофильная областная больница', address: 'ул. Брусиловского, 20', phones: ['+7 7152 63-03-80', '+7 7152 63-01-09'], coords: [54.874213, 69.126551], website: 'https://ob.sko.kz', sources: [OB, REGION] },
  { id: 'f2', kind: 'hospital', name: 'Первая городская больница', address: 'ул. Сатпаева, 3', phones: ['+7 7152 35-00-40', '+7 7152 50-15-63'], coords: [54.859574, 69.177547], website: 'https://gb1.sko.kz', sources: ['https://gb1.sko.kz/old/page/read/Kontakty2139.html?lang=ru', REGION] },
  { id: 'f3', kind: 'hospital', name: 'Многопрофильная городская больница скорой медицинской помощи', address: 'ул. Тауфика Мухамед-Рахимова, 27', phones: ['+7 7152 51-56-51'], coords: [54.891842, 69.136519], website: 'https://www.kbka.sko.kz', sources: ['https://www.kbka.sko.kz/ru/kontakty', OSM] },
  { id: 'f4', kind: 'hospital', name: 'Многопрофильная детская областная больница', address: 'ул. Пушкина, 23', phones: ['+7 7152 63-02-04'], coords: [54.867857, 69.118145], website: 'https://mdob.kz', sources: ['https://mdob.kz/kontakty/', REGION] },
  { id: 'f5', kind: 'hospital', name: 'Многопрофильная детская областная больница, инфекционное отделение', address: 'ул. Жукова, 46', phones: ['+7 7152 39-71-96'], coords: [54.913224, 69.161167], website: 'https://mdob.kz', sources: ['https://mdob.kz/kontakty/', REGION] },
  { id: 'f6', kind: 'center', name: 'Областной перинатальный центр', address: 'ул. Казахстанской правды, 233', phones: ['+7 7152 42-18-97', '+7 7152 42-19-06'], coords: [54.888923, 69.137975], website: 'https://ob.sko.kz', sources: [OB, REGION] },
  { id: 'f7', kind: 'center', name: 'Кардиологический центр', address: 'ул. Васильева, 123', phones: ['+7 7152 63-00-70', '+7 7152 33-04-68'], coords: [54.868554, 69.15818], website: 'https://ob.sko.kz', sources: [OB, REGION] },
  { id: 'f8', kind: 'center', name: 'Онкологический центр', address: 'ул. Ауэзова, 133', phones: ['+7 7152 35-00-08', '+7 7152 46-60-08'], coords: [54.861026, 69.136363], website: 'https://ob.sko.kz', sources: [REGION, SPRAV] },
  { id: 'f9', kind: 'center', name: 'Кожно-венерологический центр', address: 'ул. Интернациональная, 90', phones: ['+7 7152 33-89-89', '+7 7152 33-15-30'], coords: [54.862723, 69.152791], website: 'https://ob.sko.kz', sources: [OB, REGION] },
  { id: 'f10', kind: 'center', name: 'Областной центр фтизиопульмонологии', address: 'ул. 4-я Линия, 2', phones: ['+7 7152 53-80-40', '+7 7152 62-57-75'], coords: [54.917222, 69.154957], website: 'https://optd.sko.kz', sources: ['https://optd.sko.kz/ru/contacts-ru/', REGION] },
  { id: 'f11', kind: 'center', name: 'Центр психического здоровья', address: 'ул. Рижская, 6', phones: ['+7 7152 52-43-53', '+7 7152 46-85-01'], coords: [54.877448, 69.125159], website: 'https://pnd-sko.kz', sources: ['https://pnd-sko.kz/?setlang=ru', REGION] },
  { id: 'f12', kind: 'center', name: 'Областной центр крови', address: 'ул. Театральная, 56', phones: ['+7 7152 46-57-97', '+7 7152 46-75-86'], coords: [54.876778, 69.125085], website: 'http://ock.sko.kz', sources: ['http://ock.sko.kz', MEDEL] },
  { id: 'f13', kind: 'center', name: 'Областная стоматологическая поликлиника', address: 'ул. Абая, 43А', phones: ['+7 7152 35-00-35', '+7 7152 46-75-93'], coords: [54.873004, 69.140652], sources: [REGION, MEDEL] },
  { id: 'f14', kind: 'polyclinic', name: 'Городская поликлиника № 1', address: 'ул. Ауэзова, 130', phones: ['+7 7152 62-62-26', '+7 7152 46-40-60'], coords: [54.861518, 69.133718], website: 'https://1gorpol.kz', sources: ['https://1gorpol.kz/contacts/', REGION] },
  { id: 'f15', kind: 'polyclinic', name: 'Городская поликлиника № 1, корпус на Ульянова', address: 'ул. Ульянова, 64', phones: ['+7 7152 62-56-26'], coords: [54.86557, 69.12905], website: 'https://1gorpol.kz', sources: [REGION, SPRAV] },
  { id: 'f16', kind: 'polyclinic', name: 'Городская поликлиника № 2', address: 'ул. Васильева, 123', phones: ['+7 7152 50-46-46', '+7 7152 33-03-60'], coords: [54.868536, 69.158099], website: 'https://2gorpol.kz', sources: [GP2, REGION] },
  { id: 'f17', kind: 'polyclinic', name: 'Городская поликлиника № 2, филиал на Сатпаева', address: 'ул. Сатпаева, 19', phones: ['+7 7152 50-20-66', '+7 7152 50-46-46'], coords: [54.858572, 69.164814], website: 'https://2gorpol.kz', sources: [GP2, REGION] },
  { id: 'f18', kind: 'polyclinic', name: 'Городская поликлиника № 3', address: 'ул. Жалела Кизатова (бывшая Юбилейная), 7А', phones: ['+7 7152 62-55-55', '+7 7152 53-82-91'], coords: [54.919807, 69.142723], sources: [REGION, SPRAV] },
  { id: 'f19', kind: 'polyclinic', name: 'Городская поликлиника № 3, Центр семейного здоровья', address: 'ул. Тауфика Мухамед-Рахимова, 27', phones: ['+7 7152 62-55-00'], coords: [54.891842, 69.136519], sources: [REGION, SPRAV] },
  { id: 'f20', kind: 'polyclinic', name: 'Госпиталь с поликлиникой Департамента полиции СКО', address: 'ул. Алматинская, 55', phones: ['+7 7152 61-26-88'], coords: [54.866693, 69.154156], sources: [REGION, SPRAV] },
  { id: 'f21', kind: 'emergency', name: 'Областной центр скорой медицинской помощи', address: 'ул. Ульянова, 98', phones: ['103', '+7 7152 46-53-58'], coords: [54.861956, 69.134636], website: 'https://ambulance-sko.kz', sources: ['https://ambulance-sko.kz', REGION] },
  { id: 'f22', kind: 'private', name: 'Медицинский центр «Денсаулык»', address: 'ул. Шухова, 34', phones: ['+7 7152 62-54-44', '+7 7152 51-19-38'], sources: [REGION, SPRAV] },
  { id: 'f23', kind: 'private', name: 'Клиника Zein', address: 'ул. Ауэзова, 133', phones: ['+7 7152 50-19-53', '+7 771 029-00-33'], coords: [54.86053, 69.137172], website: 'https://zeinclinic.kz', sources: ['https://zeinclinic.kz', OSM] },
  { id: 'f24', kind: 'private', name: 'Клиника Zein («Есиль-диагностик»)', address: 'ул. Театральная, 49А', phones: ['+7 7152 63-00-89'], coords: [54.872986, 69.12183], website: 'https://zeinclinic.kz', sources: ['https://zeinclinic.kz', OSM] },
  { id: 'f25', kind: 'private', name: 'Медицинский центр «Митралия»', address: 'ул. Казахстанской правды, 33/1', phones: ['+7 705 172-92-33', '+7 747 178-53-61'], coords: [54.86475, 69.120103], website: 'https://mitraliya.kz', sources: ['https://mitraliya.kz', OSM] },
  { id: 'f26', kind: 'private', name: 'Медицинский центр «ДЕЯ»', address: 'ул. Назарбаева, 246А', phones: ['+7 747 035-00-30'], coords: [54.89129, 69.144396], website: 'https://dea.kz', sources: ['https://dea.kz', OSM] },
  { id: 'f27', kind: 'private', name: 'Медицинский центр «ДЕЯ», филиал на Букетова', address: 'ул. Букетова, 5', phones: ['+7 747 035-00-30'], coords: [54.873347, 69.129557], website: 'https://dea.kz', sources: ['https://dea.kz', OSM] },
];
