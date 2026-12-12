# Справочник организаций

Клиент-серверное веб-приложение на **Node.js + Express + MongoDB**: учёт организаций (название, тип, количество сотрудников, средний заработок) с поиском, фильтрами, сортировкой, пагинацией и сводной статистикой.

**Демо:** https://org-directory-885q.netlify.app

![Главная страница](docs/desktop.png)

## Возможности

- **CRUD**: добавление, редактирование, удаление (с подтверждением) и быстрое переименование прямо в таблице.
- **Поиск** по названию «на лету» с подсветкой совпадений (клавиша `/` — фокус на поиск).
- **Фильтры**: тип организации, диапазон числа сотрудников и среднего заработка.
- **Сортировка** по клику на заголовок столбца (название, сотрудники, заработок).
- **Пагинация** на стороне сервера, выбор количества записей на странице.
- **Сводка**: количество организаций, производственных, общее число сотрудников и средний заработок по текущему фильтру (агрегация MongoDB).
- **Состояние в адресной строке**: ссылку с применёнными фильтрами можно сохранить или отправить.
- **Валидация** на клиенте и на сервере: понятные сообщения под каждым полем, запрет дублей названий.
- **Адаптивная вёрстка**: на телефоне таблица превращается в карточки.
- **Выборка по условию задания**: организации со средним заработком ниже порога и производственные организации с числом сотрудников больше порога (вывод на страницу и в `console.log`).

| Фильтры и сортировка | Валидация формы | Телефон |
|---|---|---|
| ![](docs/filters.png) | ![](docs/validation.png) | ![](docs/mobile.png) |

## Технологии

- Backend: Node.js 18+, Express 4, Mongoose 8
- База данных: MongoDB (локально или MongoDB Atlas)
- Frontend: HTML, CSS, JavaScript без фреймворков

## Структура

```
├── server.js                         # точка входа, подключение к БД, обработка ошибок
├── models/organization.js            # схема Mongoose
├── controllers/organizationController.js  # логика API
├── routes/organizationRoutes.js      # маршруты
├── middleware/validate.js            # валидация входных данных
├── scripts/seed.js                   # демо-данные
├── public/                           # клиент (index.html, app.js, style.css)
├── netlify/functions/api.js          # API как serverless-функция для Netlify
├── netlify.toml                      # настройки деплоя на Netlify
└── render.yaml                       # настройки деплоя на Render
```

## Запуск локально

1. Установите [Node.js](https://nodejs.org/) 18+ и [MongoDB Community](https://www.mongodb.com/try/download/community) (или используйте бесплатный кластер Atlas).
2. Установите зависимости и создайте файл настроек:
   ```bash
   npm install
   cp .env.example .env      # в Windows: copy .env.example .env
   ```
3. При необходимости поменяйте `MONGO_URI` в `.env`.
4. Заполните базу демо-данными (по желанию) и запустите сервер:
   ```bash
   npm run seed
   npm start                 # или npm run dev — с автоперезапуском
   ```
5. Откройте http://localhost:3000

## API

| Метод | Путь | Описание |
|---|---|---|
| GET | `/api/organizations` | список с параметрами `q`, `type` (`production` / `other`), `minEmployees`, `maxEmployees`, `minSalary`, `maxSalary`, `sort` (`name` / `employees` / `avgSalary`), `order` (`asc` / `desc`), `page`, `limit` |
| GET | `/api/organizations/stats` | сводка по тем же фильтрам |
| GET | `/api/organizations/report?maxAvgSalary=1500&minEmployees=100` | выборка по условию задания |
| GET | `/api/organizations/:id` | одна организация |
| POST | `/api/organizations` | создать |
| PUT | `/api/organizations/:id` | изменить |
| PATCH | `/api/organizations/:id/rename` | переименовать (`{ "newName": "..." }`) |
| DELETE | `/api/organizations/:id` | удалить |
| GET | `/api/health` | проверка работоспособности |

Пример ответа списка:

```json
{ "items": [ { "_id": "...", "name": "Банк «Надёжный»", "isProduction": false, "employees": 16500, "avgSalary": 2400 } ],
  "total": 25, "page": 1, "pages": 3, "limit": 10 }
```

Ошибки валидации возвращаются со статусом `422`:

```json
{ "message": "Проверьте поля формы", "errors": { "name": "Название не короче 2 символов" } }
```

## Деплой (Netlify + MongoDB Atlas)

1. В [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) создайте бесплатный кластер M0 и пользователя базы данных, в Network Access добавьте адрес `0.0.0.0/0`. Скопируйте строку подключения и допишите имя базы: `.../org_db?retryWrites=true&w=majority`.
2. В [Netlify](https://www.netlify.com) выберите **Add new site → Import an existing project → GitHub** и этот репозиторий. Настройки берутся из `netlify.toml`: страница раздаётся из `public/`, а API работает как serverless-функция `netlify/functions/api.js`.
3. Добавьте переменную окружения `MONGO_URI` (Site configuration → Environment variables) и запустите деплой.
4. При первом запуске пустая база автоматически заполняется демо-данными (отключается переменной `SEED_ON_EMPTY=false`).

Приложение также готово к деплою на Vercel (`server.js` экспортирует Express-приложение) и на Render (`render.yaml`).

## Лицензия

MIT
