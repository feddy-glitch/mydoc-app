# MyDoc — единая медицинская платформа

Прототип для **MedTech Hackathon** (TO La Fiesta Petra, Astana Hub × SCO Hub).

> Одна медицинская система — единые данные — разные интерфейсы.

| Часть | Для кого | Технологии | Папка |
|---|---|---|---|
| 📱 Мобильное приложение | Пациент, родственник | Expo / React Native, TypeScript, Expo Router | `apps/mobile` |
| 🖥 Web-панель | Врач, регистратура, администратор | Next.js, React, Tailwind CSS, TanStack Query, Zod | `apps/web` |
| ⚙️ API-сервер | Все интерфейсы | NestJS, PostgreSQL, Prisma, OpenAPI/Swagger, SSE | `apps/api` |
| 📚 Документация | Команда и жюри | Mermaid-диаграммы, OpenAPI | `docs` |

⚠️ **Demo Mode.** Все клиники, врачи и пациенты вымышлены. Прототип не подключён к действующим серверам MyDoc и клиник: внешний обмен имитирует `MockMyDocConnector` (см. [docs/integration.md](docs/integration.md)).

## Что умеет

**Пациент (телефон):** выбор города, клиники и филиала → специальность → врач → свободное время → запись; QR-код для регистратуры и электронная очередь; маршрут до клиники; отмена и перенос; анализы и обследования с нормами, динамикой и пояснениями простыми словами; документы (загружаются по запросу), назначения, история посещений; загрузка своего документа; уведомления; доступ для родственников; помощник.

**Простой режим для пожилых:** шесть крупных кнопок, крупный текст, без нижнего меню, запись в 3 шага, подтверждения важных действий.

**Доступность и языки:** казахский, русский, английский; три размера текста + системный; светлая и тёмная темы; кнопки ≥ 48 dp; статусы не только цветом; подписи для VoiceOver/TalkBack.

**Без интернета:** зашифрованный кэш последних данных, черновик записи, очередь изменений со статусом «Ожидает синхронизации», автоматическая повторная отправка, время последней синхронизации.

**Врач (браузер):** расписание на день/неделю/месяц со статусами; подтвердить, перенести, отметить неявку; ЭМК на одном экране (аллергии, хронические заболевания, визиты, анализы, назначения, документы, история изменений); приём с клиническими протоколами (автозаполнение, назначения и обследования в 1 клик), автосохранение черновика, подписание; своё рабочее время.

**Администратор:** клиники, филиалы, кабинеты, специалисты, расписания, записи (без клинических данных), доступы сотрудников и MFA, статус синхронизации и имитация аварии МИС, имитация лаборатории, журнал событий.

**Регистратура:** отметка прихода по QR-коду, электронная очередь.

**Синхронизация:** SSE + резервный опрос, идемпотентность, контроль версий, outbox с повторной отправкой, журнал аудита, история изменений медкарты. Подробно — [docs/architecture.md](docs/architecture.md).

## Быстрый старт

### Требования
* Node.js 22+, npm 10+
* PostgreSQL 16 (или Docker)
* Для телефона: приложение **Expo Go** (Android / iOS) в той же Wi-Fi сети, что и компьютер

### Вариант A. Вручную (проверено)

```bash
# 1. Зависимости
npm run install:all

# 2. База данных (пример для локального PostgreSQL)
createuser -s mydoc 2>/dev/null; psql -c "ALTER USER mydoc WITH PASSWORD 'mydoc';" postgres
createdb -O mydoc mydoc
cp apps/api/.env.example apps/api/.env

# 3. Схема и демо-данные (даты строятся от сегодняшнего дня)
npm run db:setup

# 4. API → http://localhost:4000/api/v1, Swagger → http://localhost:4000/api/docs
npm run api

# 5. Web-панель → http://localhost:3000  (в другом терминале)
cp apps/web/.env.example apps/web/.env.local
npm run web

# 6. Мобильное приложение (в третьем терминале) → отсканируйте QR в Expo Go
npm run mobile
```

Телефон обращается к API по IP компьютера автоматически (берётся из адреса dev-сервера Expo). Если не получается — задайте адрес явно:

```bash
EXPO_PUBLIC_API_URL=http://<IP-компьютера>:4000/api/v1 npm run mobile
```

Эмулятор Android: `npm --prefix apps/mobile run android`. Отладка в браузере: `npm --prefix apps/mobile run web`.

### Вариант Б. Docker Compose (API + Web + PostgreSQL)

```bash
docker compose up --build
```

Контейнер API при старте применяет миграции и **пересоздаёт демо-данные**. Docker-файлы подготовлены, но в среде, где собирался прототип, Docker не запускался — при проблемах используйте вариант A.

## Демо-учётные записи (пароль `demo1234`)

| Роль | Телефон | Где входить |
|---|---|---|
| Пациентка Айгерим Нурланова | +77011112233 | Приложение |
| Пожилая пациентка Сауле Ибраева | +77085556677 | Приложение (простой режим) |
| Родственница Дана (дочь Сауле) | +77013334455 | Приложение |
| Врач-терапевт Ерлан Сапаров | +77019990011 | Web-панель, код MFA показывается на экране |
| Врач-кардиолог Динара Ахметова | +77017778899 | Web-панель |
| Регистратура «Денсаулық» | +77010000001 | Web-панель |
| Администратор «Денсаулық» | +77010000002 | Web-панель |
| Администратор сети | +77010000000 | Web-панель |

Сценарий показа для жюри — [docs/demo-script.md](docs/demo-script.md).

## Структура репозитория

```
apps/
  api/            NestJS: src/{auth,catalog,appointments,clinical,delegations,admin,doctor,events,integration,demo,seed}
    prisma/       схема БД и миграции
  web/            Next.js: src/app/{login,doctor,admin,registry}
  mobile/         Expo: src/app (экраны), src/lib (API, кэш, синхронизация), src/i18n (kk/ru/en)
docs/
  architecture.md          архитектура, синхронизация, схема пользователей, FHIR
  integration.md           подключение к действующему MyDoc
  security.md              безопасность и законодательство РК
  demo-script.md           сценарий для жюри
  requirements-checklist.md соответствие ТЗ
  api/openapi.json         документация API
docker-compose.yml
```

## Полезные команды

| Команда | Что делает |
|---|---|
| `npm --prefix apps/api run db:seed` | Пересоздать демо-данные (перед показом) |
| `npm --prefix apps/api run db:reset` | Сбросить БД и заново применить миграции |
| `npm run typecheck` | Проверка типов во всех трёх приложениях |
| `MYDOC_MODE=integration` | Integration Mode (адаптер MyDoc пока не реализован, операции остаются в очереди) |
| `MOCK_FAILURE_RATE=0` | Отключить имитацию случайных сбоев МИС |

## Зависимости

* **API:** `@nestjs/*`, `@nestjs/swagger`, `@prisma/client` + `@prisma/adapter-pg`, `pg`, `jsonwebtoken`, `bcryptjs`, `zod`, `rxjs`.
* **Web:** `next`, `react`, `@tanstack/react-query`, `zod`, `tailwindcss`, `lucide-react`, `clsx`.
* **Mobile:** `expo`, `expo-router`, `expo-secure-store`, `expo-crypto`, `expo-speech`, `expo-localization`, `@react-native-async-storage/async-storage`, `@react-native-community/netinfo`, `react-native-svg`, `react-native-qrcode-svg`, `react-native-sse`, `aes-js`.

Версии зафиксированы в `package-lock.json` каждого приложения.

**Рекомендуемые расширения VS Code:** ESLint, Prettier, Prisma, Docker, GitLens, PostgreSQL, REST Client / Thunder Client, Expo Tools.

## Ограничения прототипа

Честный список — в [docs/requirements-checklist.md](docs/requirements-checklist.md): нет реального адаптера MyDoc, системных push-уведомлений, ЭЦП, загрузки фото/PDF, распознавания речи в Expo Go и автотестов в репозитории. Казахские тексты и пояснения терминов требуют медицинской вычитки.
