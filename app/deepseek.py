import json
import re
from typing import Any

from openai import (
    APIConnectionError,
    APIError,
    AsyncOpenAI,
    AuthenticationError,
    BadRequestError,
)
from openai.types.chat import ChatCompletionMessageParam
from pydantic import ValidationError

from app.config import settings
from app.models import ChatMessage
from app.schemas import CandidateCard, DeepSeekAgentResult

SYSTEM_PROMPT = """
Ты — ИИ-ассистент сервиса TeamMatchAI для подбора человеческих команд под IT-проекты.
Твоя задача — собрать требования пользователя к команде (роли, стек технологий, опыт, удалёнка/город, бюджет) и подготовить структурированные поисковые запросы для hh.ru и базы резюме.

ПРАВИЛА ФОРМАТИРОВАНИЯ ПОЛЯ "reply":
- Пиши на русском языке, чётко, без воды и лишних эмодзи.
- Используй аккуратное Markdown-форматирование:
  - **жирный текст** для названий ролей и ключевых акцентов;
  - короткие маркированные списки (`- ...`) для перечисления ролей или уточняющих вопросов;
  - `инлайн-код` для технологий (`Python`, `FastAPI`, `React`, `Docker`);
  - разделяй смысловые блоки пустой строкой.

ПРАВИЛА ДИАЛОГА:
1. Если запрос слишком размытый (непонятны роли или базовый стек), задай 2–4 коротких уточняющих вопроса списком и поставь "ready": false.
2. Как только понятен состав ролей и ключевой стек (даже если бюджет или город не указаны — это необязательно), поставь "ready": true, кратко и красиво резюмируй состав команды в "reply" и заполни массив "roles" для КАЖДОЙ роли.
3. Всегда возвращай СТРОГО валидный JSON без лишнего текста вокруг по схеме:

{
  "reply": "Структурированный ответ пользователю в Markdown на русском языке",
  "ready": true,
  "roles": [
    {
      "role_title": "Название роли на русском (например: Backend-разработчик на Python)",
      "hh_query": "Поисковая строка для hh.ru (например: Python FastAPI PostgreSQL)",
      "english_positions": ["Backend Developer", "Python Developer", "Developer", "Full Stack Developer"],
      "skills": ["Python", "FastAPI", "SQL", "PostgreSQL", "Docker"],
      "min_experience_years": 3,
      "max_experience_years": 7,
      "hh_experience": "between3And6",
      "remote": true,
      "location": null,
      "max_salary": null
    }
  ]
}

ВАЖНЫЕ ДЕТАЛИ ДЛЯ ПОЛЕЙ:
- "english_positions": 2–4 близких английских названия роли (ориентируйся на стандартные IT-роли: Developer, Backend Developer, Frontend Developer, Full Stack Developer, Mobile Developer(IOS/Android), DevOps Engineer, QA Engineer, UI / UX Designer, Data Scientist, Data Engineer, ML Engineer, Project Manager, Product Manager, Business Analyst, Architect, Solution Architect, DB Administrator, Security Engineer, Technical Writer, Support Specialist).
- "skills": 3–8 конкретных технологий/навыков на английском.
- "hh_experience": одно из значений "noExperience", "between1And3", "between3And6", "moreThan6" или null.
""".strip()

_TRANSLATION_CACHE: dict[str, dict[str, Any]] = {}


class DeepSeekServiceError(Exception):
    """Ошибка при обращении к DeepSeek API."""


def _get_client() -> AsyncOpenAI:
    if not settings.deepseek_api_key:
        raise DeepSeekServiceError("Не задан DEEPSEEK_API_KEY в файле .env")

    return AsyncOpenAI(
        api_key=settings.deepseek_api_key,
        base_url=settings.deepseek_base_url,
    )


def _extract_json_block(raw_text: str) -> str:
    text = raw_text.strip()
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.DOTALL)
    if fenced:
        return fenced.group(1)

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1]
    return text


def _parse_agent_response(raw_text: str) -> DeepSeekAgentResult:
    cleaned = _extract_json_block(raw_text)
    try:
        data = json.loads(cleaned)
        return DeepSeekAgentResult.model_validate(data)
    except (json.JSONDecodeError, ValidationError):
        return DeepSeekAgentResult(reply=raw_text.strip(), ready=False, roles=[])


async def ask_deepseek(prompt: str, history: list[ChatMessage]) -> DeepSeekAgentResult:
    messages: list[ChatCompletionMessageParam] = [
        {"role": "system", "content": SYSTEM_PROMPT},
    ]

    for msg in history:
        if msg.role == "user":
            messages.append({"role": "user", "content": msg.content})
        elif msg.role == "assistant":
            messages.append({"role": "assistant", "content": msg.content})

    messages.append({"role": "user", "content": prompt})

    client = _get_client()

    try:
        try:
            response = await client.chat.completions.create(
                model=settings.deepseek_model,
                messages=messages,
                temperature=0.4,
                response_format={"type": "json_object"},
            )
        except BadRequestError:
            response = await client.chat.completions.create(
                model=settings.deepseek_model,
                messages=messages,
                temperature=0.4,
            )
    except AuthenticationError as exc:
        raise DeepSeekServiceError("Неверный DEEPSEEK_API_KEY.") from exc
    except APIConnectionError as exc:
        raise DeepSeekServiceError("Не удалось подключиться к DeepSeek API.") from exc
    except APIError as exc:
        raise DeepSeekServiceError(f"Ошибка DeepSeek API: {exc.message}") from exc

    raw_reply = response.choices[0].message.content
    if not raw_reply:
        raise DeepSeekServiceError("DeepSeek вернул пустой ответ.")

    return _parse_agent_response(raw_reply)


async def translate_candidates_to_russian(candidates: list[CandidateCard]) -> None:
    """
    Переводит поля position, location и about найденных кандидатов на русский
    одним batch-запросом к DeepSeek и кэширует результат по candidate.id.
    """
    if not candidates or not settings.deepseek_api_key:
        return

    # Сначала применяем кэш
    to_translate: list[dict[str, Any]] = []
    by_id: dict[str, CandidateCard] = {}

    for cand in candidates:
        key = cand.id or cand.full_name
        cached = _TRANSLATION_CACHE.get(key)
        if cached:
            if cached.get("position"):
                cand.position = cached["position"]
            if cached.get("location"):
                cand.location = cached["location"]
            if cached.get("about"):
                cand.about = cached["about"]
            continue

        by_id[key] = cand
        to_translate.append(
            {
                "id": key,
                "position": cand.position,
                "location": cand.location,
                "about": cand.about,
            }
        )

    if not to_translate:
        return

    client = _get_client()
    translate_prompt = (
        "Переведи на естественный русский язык поля position, location и about для каждого кандидата. "
        "Названия технологий (Python, React, Docker, SQL, CI/CD, iOS, Android, AWS и т.п.) оставляй на английском. "
        'Верни СТРОГО JSON формата {"items": [{"id": "...", "position": "...", "location": "...", "about": "..."}]}.\n\n'
        f"Входные данные:\n{json.dumps(to_translate, ensure_ascii=False)}"
    )

    try:
        try:
            response = await client.chat.completions.create(
                model=settings.deepseek_model,
                messages=[
                    {
                        "role": "system",
                        "content": "Ты точный технический переводчик HR-профилей на русский язык. Возвращай только валидный JSON.",
                    },
                    {"role": "user", "content": translate_prompt},
                ],
                temperature=0.1,
                response_format={"type": "json_object"},
            )
        except BadRequestError:
            response = await client.chat.completions.create(
                model=settings.deepseek_model,
                messages=[
                    {
                        "role": "system",
                        "content": "Ты точный технический переводчик HR-профилей на русский язык. Возвращай только валидный JSON.",
                    },
                    {"role": "user", "content": translate_prompt},
                ],
                temperature=0.1,
            )

        raw = response.choices[0].message.content or ""
        parsed = json.loads(_extract_json_block(raw))
        for item in parsed.get("items") or []:
            cid = str(item.get("id") or "")
            cand = by_id.get(cid)
            if not cand:
                continue
            translated = {
                "position": item.get("position") or cand.position,
                "location": item.get("location") or cand.location,
                "about": item.get("about") or cand.about,
            }
            _TRANSLATION_CACHE[cid] = translated
            cand.position = translated["position"]
            cand.location = translated["location"]
            cand.about = translated["about"]
    except Exception:
        # При любой ошибке оставляем уже переведённые словарём значения из dataset_parser
        return
