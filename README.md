# TeamMatchAI

Веб-сервис с ИИ-агентом для подбора человеческих команд под IT-проекты.  
Пользователь описывает задачи проекта в чате — ИИ-агент уточняет требования, формирует структурированные поисковые запросы по каждой роли, подбирает до 3 наиболее релевантных кандидатов на роль, рассчитывает общую совместимость команды и строит интерактивный **Mind-Map** выбранных участников.

---

## Возможности

- **Диалоговый ИИ-агент (DeepSeek):** собирает требования к команде (роли, стек, опыт, формат работы, бюджет), поддерживает контекст диалога по сессиям в SQLite и отвечает в отформатированном Markdown.
- **Подбор кандидатов в двух режимах (`HH_MODE` в `.env`):**
  - `test` — мгновенный поиск (~15 мс) и взвешенный скоринг (`0–100%`) по локальному датасету резюме Hugging Face (`sukhrobnurali/resume-parsing-vision`, 1 000 резюме, 32 IT-роли) с полной локализацией на русский язык и защитой от дублирования кандидатов между ролями.
  - `real` — асинхронный поиск реальных резюме через `GET https://api.hh.ru/resumes` по OAuth-токену работодателя.
- **Интерактивный интерфейс (React + MUI):**
  - split-screen: чат с агентом слева + подбор кандидатов и карта команды справа;
  - тёмная (в стиле JetBrains) и светлая темы с тумблером переключения;
  - сборка финальной команды (по 1 специалисту на роль) с расчётом общей совместимости и синергии по общим технологиям;
  - **Mind-Map команды** на доске с точками: перетаскивание карточек, кнопка **«Заменить»**, просмотр полного профиля по клику на имя, копирование итогового состава команды в буфер обмена.
- **Единый сервер для деплоя:** FastAPI раздаёт собранный фронтенд (`frontend/dist`) и REST API на одном порту `8000`.

---

## Стек технологий

| Слой | Технологии |
|---|---|
| **Backend** | Python 3.12+, `uv`, FastAPI, Uvicorn, SQLite, SQLModel, Pydantic (`pydantic-settings`) |
| **ИИ и интеграции** | OpenAI Python SDK (`AsyncOpenAI`, модель `deepseek-flash`), `httpx` (hh.ru API), Hugging Face `datasets` |
| **Frontend** | React, TypeScript, Vite, Material UI (MUI v9), `@fontsource/inter` |

---

## Структура проекта

```text
TeamMatchAI/
├── main.py                  # Точка входа FastAPI, lifespan, CORS, раздача frontend/dist
├── prepare_dataset.py       # Одноразовая выгрузка датасета HF → data/resumes.json
├── pyproject.toml           # Зависимости бэкенда (uv)
├── .env                     # Переменные окружения (не коммитится в Git)
├── teammatch.db             # База данных SQLite (создаётся автоматически)
├── data/
│   └── resumes.json         # Локальный кэш 1 000 резюме без изображений
├── app/
│   ├── config.py            # Настройки приложения из .env
│   ├── database.py          # Подключение SQLite и get_session()
│   ├── models.py            # ORM-модели ChatMessage и TeamSearchSpec
│   ├── schemas.py           # Pydantic-схемы API
│   ├── deepseek.py          # Клиент DeepSeek, системный промпт, парсер JSON
│   ├── dataset_parser.py    # Тестовый режим: индексация, скоринг и локализация резюме
│   ├── hh_client.py         # Основной режим: клиент api.hh.ru/resumes (OAuth Bearer)
│   └── routers/
│       ├── health.py        # GET /health
│       ├── chat.py          # GET /api/v1/chat, GET/DELETE /api/v1/chat/history
│       └── hh.py            # GET /api/v1/hh/search, GET /api/v1/hh/spec
└── frontend/
    ├── vite.config.ts       # Прокси /api и /health на 127.0.0.1:8000 в dev-режиме
    ├── package.json
    └── src/
        ├── theme.ts
        ├── App.tsx
        ├── api/client.ts
        ├── types/api.ts
        ├── utils/teamMetrics.ts
        └── components/
            ├── Header.tsx
            ├── ChatPanel.tsx
            ├── MarkdownMessage.tsx
            ├── CandidatesPanel.tsx
            ├── CandidateCard.tsx
            ├── TeamMindMap.tsx
            └── TeamSummaryDrawer.tsx
```

---

## Быстрый старт

### 1. Настройка `.env`
Создай файл `.env` в корне проекта:
```env
APP_NAME="TeamMatchAI API"
DEBUG=true

# DeepSeek API (OpenAI-совместимый провайдер)
DEEPSEEK_API_KEY=your_api_key_here
DEEPSEEK_BASE_URL=https://api.freepay.space/v1
DEEPSEEK_MODEL=deepseek-flash

# База данных
DATABASE_URL=sqlite:///./teammatch.db

# Режим поиска: "test" (локальный датасет HF) или "real" (api.hh.ru/resumes)
HH_MODE=test
HH_API_BASE_URL=https://api.hh.ru
HH_ACCESS_TOKEN=
HH_USER_AGENT=TeamMatchAI/1.0 (contact@example.com)
HH_DATASET_PATH=data/resumes.json
HH_MAX_CANDIDATES_PER_ROLE=3
```

### 2. Установка зависимостей и подготовка датасета
```bash
# Бэкенд
uv sync
uv run python prepare_dataset.py

# Фронтенд
cd frontend
npm install
cd ..
```

### 3. Запуск в режиме разработки
В двух разных терминалах:
```bash
# Терминал 1 (корень проекта)
uv run uvicorn main:app --reload

# Терминал 2 (папка frontend)
cd frontend
npm run dev
```
Фронтенд: `http://localhost:5173` · Swagger UI: `http://127.0.0.1:8000/docs`.

### 4. Production-запуск (один сервер на порту `8000`)
```bash
cd frontend
npm run build
cd ..
uv run uvicorn main:app --host 0.0.0.0 --port 8000
```
Приложение целиком доступно по адресу `http://127.0.0.1:8000`.

---

## Основные эндпоинты API

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/health` | Проверка доступности сервера |
| `GET` | `/api/v1/chat?prompt=...&session_id=...` | Отправка сообщения ИИ-агенту, сохранение контекста и ролей |
| `GET` | `/api/v1/chat/history?session_id=...` | Получение истории диалога |
| `DELETE` | `/api/v1/chat/history?session_id=...` | Очистка истории и спецификации ролей сессии |
| `GET` | `/api/v1/hh/spec?session_id=...` | Последняя спецификация ролей от DeepSeek |
| `GET` | `/api/v1/hh/search?session_id=...` | Подбор до 3 лучших кандидатов на каждую роль (`test` / `real`) |