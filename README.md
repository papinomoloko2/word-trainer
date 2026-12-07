# Word Trainer — MVP

Тренажёр английских слов с прогрессом, серией дней и AI-агентом: детерминированный
онбординг определяет стартовый уровень, а Gemini генерирует упражнения под
ошибки пользователя и собирает смешанные практики в стиле Duolingo.

Это веб-MVP. PWA, service worker, offline-режим и Android-приложение в эту
итерацию не входят.

## Стек

- **Frontend:** React 18, Vite, TypeScript, обычный CSS.
- **Backend:** FastAPI, Python 3.11+, SQLAlchemy 2.
- **БД:** SQLite.
- **AI-агент:** Gemini free tier через OpenAI-совместимый API; онбординг
  детерминированный, упражнения — LLM с fallback на mock.

## Что уже есть

- Онбординг на первом заходе: агент задаёт 5 вопросов и детерминированно
  определяет уровень A1, A2 или B1.
- После онбординга приложение показывает слова, подходящие уровню: A1, A1–A2
  или A1–B1.
- Главный экран с крупным блоком тренировки, двумя плитками прогресса и
  кнопками «Учить», «Практика» и «Словарь».
- Тренировка: показывается английское слово, пользователь выбирает один из
  четырёх вариантов перевода. Правильный вариант подсвечивается сразу, дальше
  одна кнопка «Следующее».
- Практика (`/practice`): сессия из 10 смешанных заданий в стиле Duolingo —
  заполнить пропуск, перевести предложение из плиток, выбрать определение
  phrase по контексту. Ответы проверяются на клиенте, прогресс тренировки не
  затрагивается.
- Проверка ответа на backend, фидбек «верно/неверно» и правильный перевод.
- Прогресс: изученные слова, процент, серия дней, количество ответов.
- При неверном ответе frontend вызывает `/api/agent/generate` и показывает
  дополнительное упражнение от AI-агента (Gemini; при сбое — mock).
- Офлайн-словарь на 20 000 англо-русских слов с поиском на русском и
  английском (`/dictionary`).
- Озвучка английских слов и предложений: кнопка-динамик в тренировке, практике
  и словаре. Neural-голос Microsoft Edge через backend (`edge-tts`), без ключей;
  если сервис недоступен, используется браузерный `speechSynthesis` (`en-US`).
- Прогресс и ошибки сохраняются в SQLite.
- URL-роутинг: `/onboarding` — знакомство, `/` — главный экран, `/train` —
  тренировка, `/practice` — практика, `/dictionary` — словарь.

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
│  │  │  ├─ agent.py
│  │  │  └─ speech.py         # GET /api/speech и /api/speech/status
│  │  └─ services/
│  │     ├─ learning.py       # нормализация ответа, streak, фильтр уровней
│  │     ├─ agent.py          # AI-агент: онбординг и LLM-упражнения
│  │     └─ tts.py            # edge-tts, валидация и файловый кэш MP3
│  ├─ scripts/
│  │  └─ build_dictionary.py  # сборка dictionary.tsv.gz из открытых словарей
│  ├─ requirements.txt
│  └─ .env.example
├─ docs/
│  └─ AGENT.md                # устройство агента и подключение LLM
├─ frontend/
│  ├─ src/
│  │  ├─ App.tsx
│  │  ├─ api.ts
│  │  ├─ types.ts
│  │  ├─ styles.css
│  │  ├─ hooks/
│  │  │  └─ useSpeech.ts     # серверный TTS + fallback на браузер
│  │  └─ components/
│  │     ├─ OnboardingScreen.tsx
│  │     ├─ ProgressSummary.tsx
│  │     ├─ DictionaryScreen.tsx
│  │     ├─ ExerciseTask.tsx
│  │     ├─ PracticeScreen.tsx
│  │     ├─ SpeakerButton.tsx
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
| `LLM_API_KEY` | не задан | Ключ провайдера; без него работает mock |
| `LLM_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai` | OpenAI-совместимый endpoint |
| `LLM_MODEL` | `gemini-3.5-flash-lite` | Модель для упражнений |
| `LLM_TIMEOUT` | `12` | Таймаут запроса к LLM, секунды |
| `TTS_VOICE` | `en-US-AvaNeural` | Neural-голос Edge для озвучки |
| `TTS_RATE` | `-5%` | Темп речи, от `-50%` до `+50%` |
| `TTS_CACHE_DIR` | `backend/.cache/tts` | Куда складывать MP3-кэш |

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

### `GET /api/speech`

Озвучивает текст neural-голосом Microsoft Edge и возвращает `audio/mpeg`.
Ключ и регистрация не нужны. MP3 кэшируется на диске по хэшу
`voice + rate + text`, поэтому повторные запросы не ходят во внешний сервис.

| Параметр | По умолчанию | Назначение |
|---|---|---|
| `text` | обязательный | Текст, 1–300 символов |
| `voice` | `TTS_VOICE` | Например, `en-US-AvaNeural` |
| `rate` | `TTS_RATE` | Темп, например `-5%` |

```text
GET /api/speech?text=apple
```

Ответ: `200 OK`, `Content-Type: audio/mpeg`, заголовок `X-TTS-Cache: hit|miss`.
Если внешний сервис недоступен, возвращается `503`, и frontend переключается
на браузерный `speechSynthesis`.

### `GET /api/speech/status`

```json
{
  "available": true,
  "provider": "edge",
  "voice": "en-US-AvaNeural",
  "rate": "-5%"
}
```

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

Ответ агента (при сбое LLM — mock):

```json
{
  "type": "sentence",
  "prompt": "Переведите предложение: Я ем яблоко каждый день.",
  "answer": "I eat an apple every day.",
  "hint": "Используйте Present Simple.",
  "source": "llm"
}
```

### `POST /api/agent/practice`

Собирает сессию смешанных заданий по словам доступных пользователю уровней.

```json
{ "count": 10 }
```

`count` — от 1 до 20, по умолчанию 10. Ответ:

```json
{
  "tasks": [
    {
      "type": "fill_blank",
      "prompt": "Заполните пропуск",
      "word": "house",
      "sentence": "My family lives in a big ___ near the park.",
      "options": ["house", "horse", "mouse"],
      "tiles": [],
      "answer": "house",
      "hint": "Речь о здании, где живут люди.",
      "explanation": "House — дом, здание для жилья.",
      "source": "llm"
    },
    {
      "type": "translation",
      "prompt": "Напишите на русском",
      "word": "idea",
      "sentence": "I have a good idea for our project.",
      "options": [],
      "tiles": ["У", "меня", "есть", "хорошая", "идея", "для", "нашего", "проекта", "плохая"],
      "answer": "У меня есть хорошая идея для нашего проекта",
      "hint": null,
      "explanation": null,
      "source": "llm"
    }
  ],
  "source": "llm"
}
```

Типы заданий:

| `type` | Что видит пользователь | Проверка |
|---|---|---|
| `fill_blank` | предложение с `___` и 3 варианта | выбранный вариант = `answer` |
| `translation` | английское предложение и плитки русского перевода | собранная фраза = `answer` без учёта регистра и пунктуации |
| `meaning_context` | предложение с выделенной фразой и 3 английских определения | выбранный вариант = `answer` |
| `translate_choice` | слово и 4 перевода (fallback без LLM) | выбранный вариант = `answer` |

Недостающие задания генерируются одним пакетным запросом к LLM. Валидные
задания сохраняются в таблицу `agent_exercises` и переиспользуются между
сессиями; невалидные и недостающие заменяются детерминированным
`translate_choice`. `source` сессии: `llm`, `mock` (все задания fallback) или
`mixed`.

## AI-агент и подключение LLM

Агент живёт в `backend/app/services/agent.py`.

Онбординг остаётся детерминированным: 5 вопросов, счёт и уровень A1/A2/B1
считаются локально — это быстро, стабильно и не тратит квоту LLM.

`generate_exercise()` использует реальный LLM, если задан `LLM_API_KEY`:

- провайдер — любой OpenAI-совместимый (`LLM_BASE_URL`, `LLM_MODEL`);
- по умолчанию Gemini free tier, модель `gemini-3.5-flash-lite`;
- ответ валидируется схемой `AgentExercise`, дополнительно проверяется, что
  пример содержит целевое слово;
- результат кэшируется в памяти по паре `(word, level)`, поэтому повторные
  запросы по тому же слову не тратят квоту;
- при 429/5xx — один повтор, при любой ошибке (таймаут, битый JSON, лимит) —
  тихий откат на mock с `source="mock"`.

`generate_practice()` собирает сессию пакетно:

- кэш в SQLite (`agent_exercises`, ключ `word + level + type + prompt_version`)
  проверяется до запроса;
- все недостающие задания уходят одним запросом, чтобы не упереться в
  10–15 запросов в минуту бесплатного тира;
- каждое задание дополнительно проверяется: 3 варианта, `answer` внутри
  `options`, пропуск `___`, все слова ответа есть в плитках, целевое слово
  встречается в предложении/фразе;
- битые и пропущенные задания заменяются `translate_choice`, сессия всегда
  собирается полностью;
- после ответа прогресс тренировки не меняется — практика тренировочная.

Подключение:

1. Получите ключ в [AI Studio](https://aistudio.google.com/apikey).
2. Скопируйте `backend/.env.example` в `backend/.env` и заполните:
   ```text
   LLM_API_KEY=...
   LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
   LLM_MODEL=gemini-3.5-flash-lite
   ```
3. Перезапустите backend.

Чтобы перейти на DeepSeek, Groq или OpenRouter, достаточно поменять
`LLM_BASE_URL` и `LLM_MODEL` — код и контракты не меняются.

Промпты, требования и чек-лист лежат в [`docs/AGENT.md`](docs/AGENT.md).

## Озвучка

Слова и английские предложения озвучивает backend через `edge-tts` —
неофициальный клиент онлайн-голосов Microsoft Edge. Ключ и регистрация не
нужны, но требуется интернет.

- Голос по умолчанию `en-US-AvaNeural`, темп `-5%`; меняются через
  `TTS_VOICE` и `TTS_RATE`.
- Синтез идёт на backend: ключей и сторонних TTS-SDK во frontend нет.
- MP3 кэшируется в `backend/.cache/tts/` по хэшу текста, голоса и темпа:
  повторное слово или фраза отдаётся мгновенно.
- Кнопка-динамик есть в тренировке (слово), практике (предложение или слово) и
  словаре (каждая строка).
- Автозапуска нет: браузеры, особенно iOS Safari, блокируют звук без жеста
  пользователя. `audio.play()` вызывается синхронно в обработчике клика.
- Перед новым произношением предыдущее останавливается; при уходе с экрана
  речь останавливается.
- Если edge-tts недоступен (нет сети или сервис ответил ошибкой), frontend
  автоматически откатывается на браузерный `speechSynthesis` (`en-US`).
- `edge-tts` использует публичный endpoint Edge, а не официальный Azure API:
  он может измениться без предупреждения. Для стабильной версии — Azure
  Speech F0 (0,5 млн символов в месяц бесплатно).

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

`agent_exercises` — кэш сгенерированных практик: `word`, `level`,
`exercise_type`, `prompt_version`, JSON в `payload`. Кэш можно очистить
вручную, чтобы заставить агента перегенерировать задания после правок промпта;
при изменении промпта увеличьте `PRACTICE_PROMPT_VERSION` в
`backend/app/services/agent.py`.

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

## Деплой на Railway

Приложение собирается в один Docker-образ: FastAPI отдаёт и API, и
собранный фронтенд. Для деплоя нужен аккаунт [Railway](https://railway.com)
(можно войти через GitHub).

### Через CLI

```bash
npx @railway/cli login
npx @railway/cli init --name word-trainer
npx @railway/cli up
```

Затем добавьте volume с точкой монтирования `/data` и переменные:

```text
DATABASE_URL=sqlite:////data/word-trainer.db
TTS_CACHE_DIR=/data/tts
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
LLM_MODEL=gemini-3.5-flash-lite
LLM_API_KEY=<ключ Gemini>
```

`LLM_API_KEY` необязателен: без него упражнения и практика перейдут на
детерминированный fallback, а озвучка продолжит работать через Edge TTS.

Домен выдаётся командой:

```bash
npx @railway/cli domain
```

### Через GitHub

В Railway выберите **New Project → Deploy from GitHub repo**, укажите
`papinomoloko2/word-trainer`. Railway сам найдёт `Dockerfile`. После сборки
добавьте volume `/data` и переменные выше.

Особенности бесплатного тарифа Railway:

- сервис засыпает через 5–10 минут без запросов, первый запуск после сна
  занимает несколько секунд;
- есть 500 МБ на volume — этого хватает на SQLite и кэш озвучки, прогресс
  сохраняется между перезапусками;
- без `LLM_API_KEY` интерфейс работает, но упражнения будут шаблонными.

`render.yaml` оставлен как альтернатива для Render, но основной вариант —
Railway: на некоторых сетях `api.render.com` недоступен.

## Ограничения MVP

- Нет регистрации и входа.
- Онбординг без LLM (детерминированный); LLM генерирует упражнения и практику и
  зависит от лимитов бесплатного тира.
- Словарь статический: 20 000 слов, без примеров употребления.
- В практике нет сохранения результатов: это тренажёр сессии.
- Озвучка требует интернета: без сети остаётся только браузерный fallback.
- Нет offline-режима и PWA.
- На телефоне используется нижнее меню; десктопная навигация скрывается.
- Нет push-уведомлений, лидербордов и социальных функций.
- Нет миграций БД.

## Что дальше

1. Добавить выбор голоса и темпа озвучки в интерфейсе (сейчас настраивается
   через `.env`).
2. Расширить LLM на онбординг (сейчас он детерминированный) и добавить выбор
   провайдера в интерфейсе.
3. Добавить JWT-авторизацию и реального пользователя вместо demo.
4. Сделать интервальное повторение и умную очередь слов.
5. Покрыть API тестами pytest, а компоненты — Vitest.
