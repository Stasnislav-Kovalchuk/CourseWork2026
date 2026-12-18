# MedBook — система запису до лікаря онлайн

Курсова робота з дисципліни **«Документування програмного забезпечення та шаблони проектування»**
(Національний університет «Львівська політехніка»), **варіант 9 — «Система запису до лікаря онлайн»**.

MedBook — вебзастосунок клініки. Пацієнт реєструється, обирає лікаря за спеціалізацією, бачить лише справді вільний час і записується в кілька кліків. Підтвердження та нагадування за добу до прийому надходять на e-mail або SMS. Лікар веде свій розклад, а адміністратор керує клінікою й переглядає звіти з графіками.

- **Демо онлайн:** https://stasnislav-kovalchuk.github.io/CourseWork2026/ (вхід за [демо-акаунтами](#демо-акаунти))
- **API:** https://coursework2026-production.up.railway.app/api/health
- **Відео-демо (80 с):** [docs/demo/medbook-demo.mp4](docs/demo/medbook-demo.mp4) — гість, запис пацієнта, кабінет лікаря, адмін-панель і звіти

[![Демо MedBook](docs/demo/medbook-demo.gif)](docs/demo/medbook-demo.mp4)

## Зміст

- [Можливості](#можливості)
- [Технології](#технології)
- [Швидкий старт](#швидкий-старт)
- [Демо-акаунти](#демо-акаунти)
- [Скріншоти](#скріншоти)
- [Архітектура](#архітектура)
- [Шаблони проектування (GoF)](#шаблони-проектування-gof)
- [UML-діаграми](#uml-діаграми)
- [База даних](#база-даних)
- [REST API](#rest-api)
- [Бізнес-правила запису](#бізнес-правила-запису)
- [Тести](#тести)
- [Налаштування (.env)](#налаштування-env)
- [Розгортання](#розгортання)
- [Безпека](#безпека)
- [Структура проєкту](#структура-проєкту)

## Можливості

Вимоги варіанту і де вони реалізовані:

| Вимога | Реалізація |
|---|---|
| Реєстрація пацієнтів | форма реєстрації, JWT-автентифікація, вибір каналу нагадувань (e-mail, SMS, обидва) |
| Каталог лікарів за спеціалізацією | фільтр за спеціалізацією з кількістю лікарів, пошук за ПІБ (кирилиця без урахування регістру) |
| Онлайн-запис на вільні слоти | календар на 14 днів, сітка слотів з урахуванням графіка лікаря і зайнятого часу, 6 правил перевірки |
| Нагадування e-mail/SMS | підтвердження одразу після запису, автоматичне нагадування за 24 години, журнал усіх повідомлень |
| Кабінет лікаря | розклад на день, підтвердження, завершення, неявка, висновок для пацієнта, історія своїх пацієнтів |
| Кабінет адміністратора | лікарі та їхні графіки, спеціалізації, пацієнти, записи через реєстратуру, розсилка, журнал подій |
| Звіти | кількість прийомів (за днями, місяцями, лікарями), завантаженість лікарів, нові пацієнти; графіки й експорт у CSV |

**Пацієнт** записується і скасовує запис до початку прийому. У кабінеті він бачить майбутні прийоми, історію з висновками лікаря та всі отримані сповіщення, а також редагує профіль.

**Лікар** працює з розкладом на будь-який день. Доступні дії залежать від стану запису. Лікар бачить історію пацієнта, але лише того, хто записувався саме до нього.

**Адміністратор** бачить дашборд із 6 показниками і трьома графіками. Він додає та редагує лікарів і їхній тижневий графік. Лікаря не видаляють, а деактивують, тому його історія зберігається. Адміністратор також записує пацієнта через реєстратуру, запускає розсилку нагадувань вручну і переглядає журнал подій.

## Технології

| Частина | Стек |
|---|---|
| Бекенд | Node.js 22, TypeScript, Express 5, better-sqlite3 (SQLite), zod 4, JWT (jsonwebtoken), bcryptjs, nodemailer |
| Фронтенд | React 19, Vite, TypeScript, React Router 7, Recharts, шрифти Arsenal і Manrope |
| Тести | вбудований `node:test` + `tsx`, окрема БД у пам'яті для кожного тесту |
| Документація | PlantUML (8 діаграм), скріншоти в `docs/` |

## Швидкий старт

Потрібні **Node.js 22 LTS** (або 20.19+) і npm. Docker не потрібен: база даних SQLite — це один файл.

```bash
git clone https://github.com/Stasnislav-Kovalchuk/CourseWork2026.git
cd CourseWork2026
```

**1. Бекенд** (термінал 1):

```bash
cd backend
npm install
npm run seed      # створює backend/data/medbook.db з демо-даними
npm run dev       # API на http://localhost:4000
```

Перевірка: http://localhost:4000/api/health має повернути `{"status":"ok",...}`.

**2. Фронтенд** (термінал 2):

```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
```

Vite проксіює всі запити `/api` на `localhost:4000`, тому відкривати треба лише http://localhost:5173.

> `npm run seed` щоразу перестворює базу. Демо-дані генеруються відносно поточної дати: минулі прийоми вже завершені, майбутні заплановані.

**Збірка для продакшну:** `npm run build` у `backend` (далі `npm start`) і `npm run build` у `frontend` (статичні файли в `frontend/dist`).

## Демо-акаунти

| Роль | E-mail | Пароль |
|---|---|---|
| Адміністратор | `admin@medbook.ua` | `admin123` |
| Лікар (терапевт) | `doctor@medbook.ua` | `doctor123` |
| Пацієнт | `patient@medbook.ua` | `patient123` |

На сторінці входу є кнопки, що підставляють ці дані. Seed також створює 8 спеціалізацій, 10 лікарів, 151 пацієнта (зареєстровані протягом 8 місяців) і близько 5 400 записів: 4 місяці історії та 3 тижні наперед. Тож звіти й графіки одразу мають дані.

## Скріншоти

### Гість

| Каталог лікарів | Вхід |
|---|---|
| ![Каталог](docs/screenshots/03-doctors.png) | ![Вхід](docs/screenshots/04-login.png) |

<details>
<summary>Головна сторінка повністю і реєстрація</summary>

![Головна](docs/screenshots/02-home-full.png)
![Реєстрація](docs/screenshots/05-register.png)

</details>

### Пацієнт

| Вибір дати й вільного слоту | Запис створено |
|---|---|
| ![Запис](docs/screenshots/06-booking.png) | ![Успіх](docs/screenshots/07-booking-success.png) |

| Мої записи | Історія з висновками лікаря |
|---|---|
| ![Мої записи](docs/screenshots/08-my-appointments.png) | ![Історія](docs/screenshots/09-my-history.png) |

| Сповіщення (e-mail / SMS) | Профіль і канал нагадувань |
|---|---|
| ![Сповіщення](docs/screenshots/10-notifications.png) | ![Профіль](docs/screenshots/11-profile.png) |

### Лікар

| Розклад на день | Історія пацієнта |
|---|---|
| ![Розклад](docs/screenshots/12-doctor-schedule.png) | ![Історія пацієнта](docs/screenshots/13-doctor-patient-history.png) |

![Історія прийомів лікаря](docs/screenshots/14-doctor-history.png)

### Адміністратор

![Дашборд](docs/screenshots/15-admin-dashboard.png)

| Прийоми за місяцями | Прийоми за лікарями |
|---|---|
| ![Звіт за місяцями](docs/screenshots/16-report-by-month.png) | ![Звіт за лікарями](docs/screenshots/17-report-by-doctor.png) |

| Завантаженість лікарів | Нові пацієнти |
|---|---|
| ![Завантаженість](docs/screenshots/18-report-workload.png) | ![Нові пацієнти](docs/screenshots/19-report-new-patients.png) |

<details>
<summary>Керування клінікою: лікарі, спеціалізації, пацієнти, записи, сповіщення</summary>

| Лікарі | Редагування лікаря і графіка |
|---|---|
| ![Лікарі](docs/screenshots/20-admin-doctors.png) | ![Редагування](docs/screenshots/21-admin-doctor-edit.png) |

| Спеціалізації | Пацієнти |
|---|---|
| ![Спеціалізації](docs/screenshots/22-admin-specializations.png) | ![Пацієнти](docs/screenshots/23-admin-patients.png) |

| Записи | Запис через реєстратуру |
|---|---|
| ![Записи](docs/screenshots/24-admin-appointments.png) | ![Реєстратура](docs/screenshots/25-admin-booking.png) |

| Надіслані сповіщення | Журнал подій |
|---|---|
| ![Сповіщення](docs/screenshots/26-admin-notifications.png) | ![Журнал](docs/screenshots/27-admin-audit.png) |

</details>

## Архітектура

Клієнт-серверний застосунок. React SPA звертається до REST API, а бекенд поділено на шари:

![Архітектура](docs/images/architecture.png)

| Шар | Папка | Відповідальність |
|---|---|---|
| API | `backend/src/api` | маршрути Express, JWT і перевірка ролей, валідація запитів (zod), єдиний обробник помилок |
| Сервіси | `backend/src/services` | сценарії: запис, нагадування, автентифікація, адміністрування, звіти |
| Домен | `backend/src/domain` | сутність запису і її стани, Builder, шина подій, інтерфейси репозиторіїв |
| Інфраструктура | `backend/src/infrastructure` | SQLite, реалізації репозиторіїв, канали e-mail/SMS |

Залежності спрямовані всередину: сервіси працюють з **інтерфейсами** репозиторіїв (`domain/repositories.ts`), а не з SQLite напряму. Усі об'єкти створює і з'єднує одне місце, **Composition Root** (`backend/src/container.ts`). Тому в тестах ту саму систему легко зібрати на базі в пам'яті.

Помилки мають власні класи (`shared/errors.ts`) і перетворюються на HTTP-коди в одному місці: 400 валідація, 401, 403, 404, 409 порушення бізнес-правила.

## Шаблони проектування (GoF)

У проєкті 11 патернів, і кожен розв'язує конкретну задачу предметної області:

| Патерн | Тип | Де в коді | Навіщо |
|---|---|---|---|
| **Singleton** | породжувальний | `infrastructure/database/Database.ts`, `domain/events/EventBus.ts` | одне з'єднання з БД і одна шина подій на весь застосунок |
| **Builder** | породжувальний | `domain/appointment/AppointmentBuilder.ts` | покрокове створення запису з перевіркою обов'язкових полів і розрахунком часу завершення |
| **Factory Method** | породжувальний | `infrastructure/notifications/creators.ts` | `EmailNotificationCreator` і `SmsNotificationCreator` самі вирішують, який канал створити |
| **Adapter** | структурний | `infrastructure/notifications/adapters.ts` | приводить nodemailer і API SMS-шлюзу до спільного інтерфейсу `NotificationChannel` |
| **Decorator** | структурний | `infrastructure/notifications/decorators.ts` | `RetryChannelDecorator` повторює відправку, `PersistingChannelDecorator` записує результат у БД |
| **Facade** | структурний | `services/booking/BookingFacade.ts` | одна точка входу для запису: слоти, перевірки, Builder, збереження, події |
| **Chain of Responsibility** | поведінковий | `services/booking/validators.ts` | 6 правил запису ланцюжком: учасники → часове вікно → графік → вільний слот → накладки пацієнта → денний ліміт |
| **State** | поведінковий | `domain/appointment/AppointmentState.ts` | кожен статус запису сам визначає, які переходи дозволені |
| **Observer** | поведінковий | `domain/events/EventBus.ts`, `services/observers.ts` | після подій запису пацієнт отримує сповіщення, а журнал фіксує дію, і `BookingFacade` про них не знає |
| **Template Method** | поведінковий | `services/reports/AbstractReport.ts` | однаковий алгоритм звіту (нормалізація → вибірка → агрегація → підсумки), різні кроки в нащадках |
| **Strategy** | поведінковий | `services/reports/grouping.ts` | групування звіту за днями, місяцями чи лікарями без змін у самому звіті |

Як патерни працюють разом, видно під час запису на прийом. **Facade** проганяє запит **ланцюжком** валідаторів, створює запис **Builder**-ом у стані `SCHEDULED` (**State**) і публікує подію в **EventBus** (**Singleton** + **Observer**). Спостерігач викликає **Factory Method**, а той створює канал **Decorator → Decorator → Adapter**.

![Послідовність запису](docs/images/sequence-booking.png)

## UML-діаграми

Вихідні файли PlantUML лежать у [`docs/diagrams`](docs/diagrams), картинки в [`docs/images`](docs/images). Як їх перегенерувати, описано в [`docs/diagrams/README.md`](docs/diagrams/README.md).

| Діаграма | |
|---|---|
| Прецедентів | [use-case.png](docs/images/use-case.png) |
| Класів з GoF-патернами | [class-diagram.png](docs/images/class-diagram.png) |
| Класів підсистеми сповіщень | [classes-notifications.png](docs/images/classes-notifications.png) |
| Станів запису | [state-appointment.png](docs/images/state-appointment.png) |
| Послідовності: запис на прийом | [sequence-booking.png](docs/images/sequence-booking.png) |
| Послідовності: нагадування | [sequence-reminder.png](docs/images/sequence-reminder.png) |
| Архітектура | [architecture.png](docs/images/architecture.png) |
| ER-діаграма | [er-diagram.png](docs/images/er-diagram.png) |

![Діаграма класів](docs/images/class-diagram.png)

## База даних

SQLite, 8 таблиць. Схему описано в `backend/src/infrastructure/database/schema.ts`, і вона створюється автоматично під час старту.

![ER-діаграма](docs/images/er-diagram.png)

- Час зберігається як локальний рядок `YYYY-MM-DDTHH:mm`, тому діапазони порівнюються звичайним порівнянням рядків.
- Статуси, ролі й тривалість слоту (10–120 хв) захищені `CHECK`-обмеженнями.
- Лікаря не видаляють, а деактивують через `is_active`, тож історія прийомів і звіти лишаються цілими.
- Для пошуку кирилицею без урахування регістру зареєстровано SQL-функцію `ulower`.

## REST API

Базова адреса `http://localhost:4000/api`. Захищені маршрути вимагають заголовок `Authorization: Bearer <token>`.

| Метод | Шлях | Доступ | Опис |
|---|---|---|---|
| GET | `/health` | усі | перевірка роботи сервера |
| POST | `/auth/register` | усі | реєстрація пацієнта → токен |
| POST | `/auth/login` | усі | вхід → токен |
| GET | `/auth/me` | авторизовані | поточний користувач |
| GET | `/specializations` | усі | спеціалізації з кількістю активних лікарів |
| GET | `/doctors?specializationId=&search=` | усі | каталог лікарів |
| GET | `/doctors/:id` | усі | профіль і графік лікаря |
| GET | `/doctors/:id/slots?date=YYYY-MM-DD` | усі | слоти на день з ознакою `available` |
| GET | `/appointments?from=&to=&status=` | авторизовані | свої записи (адмін бачить усі) |
| POST | `/appointments` | пацієнт, адмін | записатися на прийом |
| GET | `/appointments/:id` | учасники запису, адмін | один запис |
| PATCH | `/appointments/:id/cancel` | учасники запису, адмін | скасувати з причиною |
| PATCH | `/appointments/:id/status` | лікар, адмін | `confirm`, `complete`, `no-show` |
| PATCH | `/appointments/:id/notes` | лікар, адмін | висновок лікаря |
| GET, PUT | `/me/profile` | пацієнт | профіль пацієнта |
| GET | `/me/notifications` | авторизовані | мої сповіщення |
| GET | `/me/doctor` | лікар | профіль лікаря |
| GET | `/me/doctor/patients/:id/history` | лікар | історія пацієнта (лише свого) |
| GET | `/admin/stats` | адмін | показники для дашборду |
| POST, PUT | `/admin/specializations[/:id]` | адмін | створити або змінити спеціалізацію |
| GET, POST, PUT | `/admin/doctors[/:id]` | адмін | лікарі, включно з неактивними |
| PATCH | `/admin/doctors/:id/deactivate` | адмін | деактивувати (якщо немає майбутніх записів) |
| PUT | `/admin/doctors/:id/schedule` | адмін | тижневий графік |
| GET, PUT | `/admin/patients[/:id]` | адмін | пацієнти |
| GET | `/admin/notifications` | адмін | останні 200 сповіщень |
| POST | `/admin/reminders/run` | адмін | запустити розсилку нагадувань зараз |
| GET | `/admin/audit` | адмін | журнал подій |
| GET | `/admin/reports/:type?from=&to=&groupBy=&format=csv` | адмін | звіти: `appointments-count`, `doctor-workload`, `new-patients` |

Приклад:

```bash
TOKEN=$(curl -s localhost:4000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"patient@medbook.ua","password":"patient123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl -s "localhost:4000/api/doctors/1/slots?date=2026-12-21"
curl -s localhost:4000/api/appointments -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"doctorId":1,"startsAt":"2026-12-21T10:00","reason":"Огляд"}'
```

Помилки мають єдиний формат: `{"error":{"code":"DOMAIN_RULE","message":"Цей час уже зайнятий"}}`.

## Бізнес-правила запису

Перевіряються ланцюжком валідаторів і станами запису на сервері, тож обійти їх запитом напряму не вийде:

1. Лікар активний, пацієнт існує.
2. Час у майбутньому, не далі ніж через 60 днів, точно на сітці слотів лікаря.
3. Прийом повністю в межах робочих годин лікаря в цей день тижня.
4. Слот не зайнятий іншим пацієнтом.
5. У пацієнта немає іншого прийому, що перетинається за часом, і він не записаний до цього ж лікаря того ж дня.
6. Не більше 3 записів пацієнта на день.
7. Скасувати можна лише до початку прийому. Завершити прийом або відмітити неявку можна лише після його початку.
8. Нагадування позначається надісланим тільки після успішної доставки хоча б одним каналом. Інакше система повторить спробу на наступному запуску (щохвилини).

Без налаштованого SMTP листи формуються, але не відправляються (`jsonTransport`). SMS йдуть через імітацію шлюзу (`ThirdPartySmsGateway`). Усі спроби доставки з результатом записуються в таблицю `notifications`, і їх видно в кабінетах.

## Тести

```bash
cd backend
npm test          # 29 тестів
npm run typecheck # перевірка типів разом з тестами
```

Кожен тест збирає систему через `createContainer()` на окремій базі в пам'яті:

| Набір | Що перевіряє |
|---|---|
| `domain.test.ts` | Builder (обов'язкові поля, час завершення), State (дозволені й заборонені переходи, скасування минулого прийому) |
| `booking.test.ts` | Facade + Chain of Responsibility: слоти, зайнятий час, правила сітки й графіка, денний ліміт, права доступу, деактивація лікаря |
| `notifications.test.ts` | Adapter SMS-шлюзу, Retry- і Persisting-декоратори, Observer надсилає по одному листу |
| `reports.test.ts` | Strategy групування (дні, місяці через Новий рік), Template Method, розрахунок завантаженості |
| `api.test.ts` | REST API наскрізно: каталог, реєстрація (зокрема перевірка дати народження), вхід, запис, доступ до адмінки й до історії пацієнтів |

## Налаштування (.env)

Усі змінні необов'язкові, значення за замовчуванням підходять для локального запуску. Щоб змінити їх, скопіюйте `backend/.env.example` у `backend/.env`.

| Змінна | За замовчуванням | Опис |
|---|---|---|
| `PORT` | `4000` | порт API |
| `DB_FILE` | `backend/data/medbook.db` | файл бази SQLite |
| `JWT_SECRET` | `medbook-dev-secret-change-me` | секрет підпису токенів (змінити в продакшні) |
| `JWT_EXPIRES_IN` | `7d` | термін дії токена |
| `MAX_BOOKING_DAYS_AHEAD` | `60` | на скільки днів наперед можна записатися |
| `MAX_APPOINTMENTS_PER_DAY` | `3` | ліміт записів пацієнта на день |
| `REMINDER_HOURS_BEFORE` | `24` | за скільки годин надсилати нагадування |
| `REMINDER_INTERVAL_MS` | `60000` | як часто перевіряти, кому час нагадати |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | — | SMTP-сервер для справжньої відправки листів |
| `MAIL_FROM` | `MedBook <no-reply@medbook.local>` | відправник листів |
| `CORS_ORIGIN` | усі джерела | з яких адрес фронтенду дозволені запити (через кому) |
| `SEED_IF_EMPTY` | `false` | `true`: заповнити порожню базу демо-даними під час старту |
| `TZ` | `Europe/Kyiv` | часовий пояс сервера для розкладу і нагадувань |

## Розгортання

Застосунок розгорнуто у двох частинах:

| Частина | Де | Як |
|---|---|---|
| Бекенд + база SQLite | [Railway](https://railway.com) | збірка з `backend/` за `backend/railway.json`, файл бази на томі `/data`, перевірка стану `/api/health` |
| Фронтенд | GitHub Pages | workflow `.github/workflows/deploy-frontend.yml` збирає Vite-застосунок під шлях `/CourseWork2026/` і публікує його |

Змінні середовища на Railway:

```
DB_FILE=/data/medbook.db
JWT_SECRET=<довгий випадковий рядок, напр. openssl rand -hex 32>
SEED_IF_EMPTY=true
CORS_ORIGIN=https://stasnislav-kovalchuk.github.io
```

Адресу бекенду фронтенд отримує під час збірки зі змінної `VITE_API_URL` (змінна репозиторію в GitHub Actions; без неї використовується адреса на Railway). GitHub Pages не знає про маршрути React, тому workflow копіює `index.html` у `404.html`, і прямі посилання на кшталт `/doctors/3` теж відкриваються.

## Безпека

- Паролі зберігаються лише як bcrypt-хеші.
- Доступ до API — за JWT-токеном; кожен маршрут перевіряє роль, а лікар бачить історію тільки своїх пацієнтів.
- Усі вхідні дані перевіряються zod-схемами, SQL-запити параметризовані.
- CORS у продакшні дозволяє запити лише з адреси фронтенду.
- E-mail без налаштованого SMTP і SMS-шлюз працюють у режимі симуляції: повідомлення пишуться в журнал, нікому нічого не надсилається.
- Дані в демо вигадані, а паролі демо-акаунтів публічні, тому вводити туди справжні персональні дані не слід.
- Для реальної клініки варто додати обмеження частоти запитів на вхід (rate limiting), підтвердження e-mail і HTTPS-only cookie замість токена в localStorage.

## Структура проєкту

```
CourseWork2026/
├── .github/workflows/       # деплой фронтенду на GitHub Pages
├── backend/
│   ├── railway.json         # налаштування деплою на Railway
│   └── src/
│       ├── api/                 # маршрути Express, JWT-middleware, zod-схеми, обробка помилок
│       ├── domain/              # Appointment + State, Builder, EventBus, типи, інтерфейси репозиторіїв
│       ├── infrastructure/
│       │   ├── database/        # Database (Singleton), схема, генератор демо-даних
│       │   ├── notifications/   # канали: Factory Method, Adapter, Decorator
│       │   └── repositories/    # реалізації репозиторіїв на SQLite
│       ├── services/
│       │   ├── booking/         # BookingFacade, SlotService, ланцюжок валідаторів
│       │   ├── reports/         # Template Method, Strategy, ReportFactory
│       │   └── ...              # Auth, ClinicAdmin, Reminder, Notification, Dashboard, observers
│       ├── tests/               # 29 тестів node:test
│       ├── container.ts         # Composition Root
│       ├── app.ts               # Express-застосунок
│       └── index.ts             # точка входу
├── frontend/
│   └── src/
│       ├── api/                 # HTTP-клієнт і типи відповідей
│       ├── auth/                # AuthContext (JWT), стартова сторінка для ролі
│       ├── components/          # Layout, SlotPicker, UI-компоненти
│       └── pages/               # публічні сторінки, patient/, doctor/, admin/
└── docs/
    ├── diagrams/                # UML у PlantUML
    ├── images/                  # згенеровані діаграми
    └── screenshots/             # скріншоти інтерфейсу
```

## Автор

Станіслав Ковальчук, Національний університет «Львівська політехніка», 2026.
