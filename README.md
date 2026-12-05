# Word Trainer — MVP

Тренажёр английских слов с прогрессом, серией дней и mock-агентом, который
определяет стартовый уровень на первом заходе и генерирует дополнительные
упражнения под ошибки пользователя.

Это веб-MVP. PWA, service worker, offline-режим и Android-приложение в эту
итерацию не входят.

## Стек

- **Frontend:** React 18, Vite, TypeScript, обычный CSS.
- **Backend:** FastAPI, Python 3.11+, SQLAlchemy 2.
- **БД:** SQLite.
- **AI-агент:** детерминированная mock-функция, без реального вызова LLM.

## Что уже есть

- Онбординг на первом заходе: mock AI-агент задаёт 5 вопросов и определяет
  уровень A1, A2 или B1.
- После онбординга приложение показывает слова, подходящие уровню: A1, A1–A2
  или A1–B1.
- Главный экран с крупным блоком тренировки, двумя плитками прогресса и
  кнопками «Учить» и «Словарь».
- Тренировка: показывается английское слово, пользователь выбирает один из
  четырёх вариантов перевода. Правильный вариант подсвечивается сразу, дальше
  одна кнопка «Следующее».
- Проверка ответа на backend, фидбек «верно/неверно» и правильный перевод.
- Прогресс: изученные слова, процент, серия дней, количество ответов.
- При неверном ответе frontend вызывает `/api/agent/generate` и показывает
  дополнительное упражнение от mock-агента.
- Офлайн-словарь на 20 000 англо-русских слов с поиском на русском и
  английском (`/dictionary`).
- Прогресс и ошибки сохраняются в SQLite.
- URL-роутинг: `/onboarding` — знакомство, `/` — главный экран, `/train` —
  тренировка, `/dictionary` — словарь.

## Структура

```text
.
├─ backend/
│  ├─ app/
│  │  ├─ main.py              # FastAPI app, CORS, lifespan
│  │  ├─ config.py            # env-переменные и настройки
│  │  ├─ database.py          # engine, SessionLocal, Base
│  │  ├─ dependencies.py      # demo-пользователь (задел под JWT)
│  │  ├─ models.py            # SQLAlchemy-модели
│  │  ├─ schemas.py           # Pydantic-схемы
│  │  ├─ seed.py              # 40 стартовых слов и demo-пользователь
│  │  ├─ seed_dictionary.py   # засев офлайн-словаря из gzip TSV
│  │  ├─ data/
│  │  │  └─ dictionary.tsv.gz # 20 000 слов, ~0.4 МБ
│  │  ├─ routers/
│  │  │  ├─ words.py
│  │  │  ├─ answers.py
│  │  │  ├─ progress.py
│  │  │  ├─ dictionary.py
│  │  │  └─ agent.py
│  │  └─ services/
│  │     ├─ learning.py       # нормализация ответа, streak, фильтр уровней
│  │     └─ agent.py          # MOCK AI-агента: онбординг и упражнения
│  ├─ scripts/
│  │  └─ build_dictionary.py  # сборка dictionary.tsv.gz из открытых словарей
│  ├─ requirements.txt
│  └─ .env.example
├─ docs/
│  └─ AGENT.md                # инструкции по замене mock на реальный LLM
├─ frontend/
│  ├─ src/
│  │  ├─ App.tsx
│  │  ├─ api.ts
│  │  ├─ types.ts
│  │  ├─ styles.css
│  │  └─ components/
│  │     ├─ OnboardingScreen.tsx
│  │     ├─ ProgressSummary.tsx
│  │     ├─ DictionaryScreen.tsx
│  │     └─ TrainingScreen.tsx
│  ├─ index.html
│  ├─ package.json
│  ├─ tsconfig.json
│  └─ vite.config.ts
├─ dev.ps1                    # запуск всего проекта одной командой
├─ package.json               # concurrently для backend + frontend
└─ README.md
```

## Быстрый запуск

### Windows: одна команда

Из корня проекта:

```powershell
powershell -ExecutionPolicy Bypass -File .\dev.ps1
```

Скрипт сам:
1. создаст `backend/.venv`;
2. установит Python-зависимости;
3. установит npm-зависимости;
4. запустит FastAPI и Vite.

После запуска:

- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- Swagger: http://localhost:8000/docs

Если PowerShell блокирует `npm.ps1`, это ожидаемо: скрипт использует
`npm.cmd`. При ручном запуске тоже используйте `npm.cmd` или запускайте
команды из `cmd.exe`.

### Ручной запуск

Backend:

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --app-dir backend --port 8000
```

Frontend, в отдельном терминале:

```powershell
npm.cmd install --prefix frontend
npm.cmd --prefix frontend run dev
```

Либо запустить оба процесса из корня:

```powershell
npm.cmd install
$env:PATH = "$PWD\backend\.venv\Scripts;$env:PATH"
npm.cmd run dev
```

На macOS/Linux команда `npm run dev` работает при активированном venv.

## Переменные окружения

Backend читает `backend/.env`, если файл существует. Пример лежит в
`backend/.env.example`.

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `DATABASE_URL` | `sqlite:///.../backend/words.db` | Подключение к SQLite |
| `FRONTEND_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | CORS |
| `DEMO_USER_EMAIL` | `demo@example.com` | Пользователь MVP |
| `MASTERY_THRESHOLD` | `3` | Сколько правильных ответов нужно для «изучено» |
| `LLM_API_KEY` | не задан | Зарезервировано под реальный LLM |

Frontend использует необязательную переменную:

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Базовый URL API |

Секретов в репозитории нет. Реальный `.env` и база `words.db` исключены из Git.

## Авторизация

В MVP авторизации нет. Это осознанное упрощение:

- в БД создаётся demo-пользователь `demo@example.com`;
- все запросы работают от его имени;
- таблица `users` и поле `password_hash` оставлены как задел на будущее;
- `get_current_user` в `backend/app/dependencies.py` — точка замены на JWT.

Перед публичным запуском авторизацию нужно добавить: иначе все посетители
будут менять прогресс одного и того же пользователя.

## API

### `GET /api/words`

Список слов, доступных текущему уровню. До онбординга возвращает все 40 слов;
после онбординга — только слова уровня пользователя и ниже (A1, A1–A2 или
A1–B1).

```json
[
  { "id": 1, "en": "apple", "ru": "яблоко", "level": "A1" }
]
```

### `POST /api/answer`

```json
{ "word_id": 1, "answer": "яблоко" }
```

Ответ:

```json
{
  "word_id": 1,
  "correct": true,
  "correct_answer": "яблоко"
}
```

Правила проверки:
- регистр не важен;
- `ё` и `е` считаются одинаковыми;
- лишние пробелы и пунктуация по краям игнорируются;
- варианты перевода можно разделять через `,`, `/` или `;`.

При неверном ответе создаётся запись в `mistakes`, увеличивается `wrong_count`.
При верном — увеличивается `correct_count`.

### `GET /api/progress`

```json
{
  "studied_words": 3,
  "total_words": 40,
  "percent": 7.5,
  "current_streak": 2,
  "last_study_date": "2026-12-03",
  "correct_answers": 12,
  "wrong_answers": 4,
  "mastery_threshold": 3,
  "onboarding_completed": true,
  "level": "A2"
}
```

«Изучено» — слово с `correct_count >= MASTERY_THRESHOLD`. `total_words` и
остальная статистика считаются только по словам, доступным текущему уровню.

Streak (серия дней) хранится в `users.current_streak` и `users.last_study_date`.
Любой ответ считается учебной активностью. Если последняя активность была
раньше «вчера», эффективная серия равна 0. Дни считаются по UTC.

### `GET /api/dictionary`

Офлайн-словарь на 20 000 англо-русских слов. Поиск работает и по английскому,
и по русскому слову.

Параметры:

| Параметр | По умолчанию | Назначение |
|---|---|---|
| `q` | `""` | Строка поиска (до 100 символов) |
| `limit` | `40` | Сколько результатов вернуть (1–100) |

```text
GET /api/dictionary?q=яблоко
GET /api/dictionary?q=apple
```

```json
[
  {
    "en": "apple",
    "ru": "яблоко, яблоня",
    "pos": "noun",
    "transcription": "[æpl]",
    "level": "A1"
  }
]
```

`level` заполняется только для слов, которые входят в тренировочный набор
(40 слов); для остальных он `null`.

Поиск нормализует регистр и `ё → е` на стороне Python при засеве, потому что
SQLite `lower()` не понимает кириллицу. Результаты сортируются по
релевантности: точное совпадение, затем совпадение с начала слова, затем
подстрока.

### `GET /api/agent/onboarding`

Возвращает 5 вопросов онбординга от mock-агента.

```json
{
  "questions": [
    {
      "id": "q1",
      "prompt": "Как переводится слово «apple»?",
      "options": [
        { "id": "apple", "text": "яблоко" },
        { "id": "book", "text": "книга" }
      ]
    }
  ],
  "source": "mock"
}
```

### `POST /api/agent/onboarding`

Принимает ответы, определяет уровень и сохраняет его в профиль demo-пользователя.

```json
{
  "answers": [
    { "question_id": "q1", "option_id": "apple" },
    { "question_id": "q2", "option_id": "friend" }
  ]
}
```

Ответ:

```json
{
  "level": "A2",
  "score": 3,
  "total": 5,
  "message": "Подберём слова уровней A1–A2: база плюс немного нового.",
  "source": "mock"
}
```

Правила: 0–2 правильных ответа — A1, 3–4 — A2, 5 — B1.

### `POST /api/agent/generate`

```json
{
  "word": "apple",
  "level": "A1",
  "mistakes": ["яблокоо"]
}
```

Ответ mock-агента:

```json
{
  "type": "sentence",
  "prompt": "Составьте предложение на английском со словом «apple».",
  "answer": null,
  "hint": "Уровень A1. Недавние ошибки: яблокоо.",
  "source": "mock"
}
```

## Где mock агента и как заменить его на LLM

Mock находится в:

```text
backend/app/services/agent.py
```

Функции:

```python
get_onboarding_questions() -> OnboardingQuestionsOut
evaluate_onboarding(answers: list[OnboardingAnswer]) -> OnboardingResult
generate_exercise(word: str, level: str, mistakes: list[str]) -> AgentExercise
```

Подробные инструкции, промпты и чек-лист для будущего реального агента лежат в
[`docs/AGENT.md`](docs/AGENT.md).

Чтобы подключить реальный LLM:

1. Добавьте ключ в `backend/.env`:
   ```text
   LLM_API_KEY=...
   ```
   Ключ не должен попадать в Git и не должен передаваться на frontend.
2. Добавьте HTTP-клиент, например `httpx`, в `backend/requirements.txt`.
3. В `get_onboarding_questions` сгенерируйте вопросы и провалидируйте их через
   `OnboardingQuestionsOut`.
4. В `evaluate_onboarding` оцените ответы через LLM и провалидируйте результат
   через `OnboardingResult`.
5. В `generate_exercise` сформируйте промпт из `word`, `level` и `mistakes`.
6. Вызовите провайдера с timeout.
7. Провалидируйте ответ через соответствующую Pydantic-схему.
8. При ошибке провайдера верните mock-реализацию как fallback.
9. Оставьте `source="llm"` для реального ответа и `source="mock"` для заглушки.

Эндпоинт и frontend при этом менять не нужно: контракт остаётся прежним.

## База данных

Файл по умолчанию: `backend/words.db`.

Таблицы создаются автоматически при старте. Отдельных миграций в MVP нет.
Профиль demo-пользователя хранит `level` и `onboarding_completed`. Если база
была создана до появления онбординга, удалите `backend/words.db` и
перезапустите backend — слова и demo-пользователь создадутся заново.

Таблица `dictionary_entries` заполняется при старте из
`backend/app/data/dictionary.tsv.gz`, если она пуста. Пересобрать файл:

```powershell
backend\.venv\Scripts\python.exe backend\scripts\build_dictionary.py `
  <base.json> <freedict-min.json> backend\app\data\dictionary.tsv.gz
```

Для production стоит добавить Alembic.

## Словарь и лицензии

Словарь собран из открытых источников и хранится в репозитории как
`backend/app/data/dictionary.tsv.gz` (~0.4 МБ, 20 036 слов).

| Источник | Что берём | Лицензия |
|---|---|---|
| [rever273/english-russian-dictionary-json](https://github.com/rever273/english-russian-dictionary-json) | 20 036 слов: основной перевод, часть речи, транскрипция | открытые данные (см. README репозитория) |
| [FreeDict eng-rus 2026.11.26](https://freedict.org/) | до 2 дополнительных значений к уже существующим словам | CC BY-SA 4.0 |

Скрипт `backend/scripts/build_dictionary.py` объединяет источники: базовый
перевод всегда первый, дополнительные значения из FreeDict добавляются только
к существующим словам, без фраз и мусорных пометок (не длиннее 22 символов,
только кириллица, максимум 3 значения на слово).

При публикации проекта атрибуцию FreeDict (CC BY-SA 4.0) нужно сохранить.

## Ограничения MVP

- Нет регистрации и входа.
- Нет реального LLM: онбординг и упражнения работают на mock-агенте.
- Словарь статический: 20 000 слов, без озвучки и примеров употребления.
- Нет offline-режима и PWA.
- Нет мобильной вёрстки под Android, но сайт открывается в мобильном браузере.
- Нет push-уведомлений, лидербордов, звуков и социальных функций.
- Нет миграций БД.

## Что дальше

1. Подключить реальный LLM для онбординга и упражнений, с timeout, retry и
   fallback на mock.
2. Добавить JWT-авторизацию и реального пользователя вместо demo.
3. Сделать интервальное повторение и умную очередь слов.
4. Добавить другие типы упражнений: multiple choice, аудирование, cloze.
5. Покрыть API тестами pytest, а компоненты — Vitest.
