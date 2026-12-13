from openai import APIConnectionError, APIError, AsyncOpenAI, AuthenticationError
from openai.types.chat import ChatCompletionMessageParam

from app.config import settings
from app.models import ChatMessage

SYSTEM_PROMPT = (
    "Ты — ИИ-ассистент сервиса TeamMatchAI для подбора человеческих команд под проекты. "
    "Твоя задача — помочь пользователю сформулировать чёткие требования к участникам команды "
    "(роли, стек технологий, уровень опыта, формат работы/город, вилка зарплат или бюджет). "
    "Если данных для подбора специалистов на hh.ru недостаточно, задавай короткие и структурированные "
    "уточняющие вопросы. Когда требований достаточно, кратко резюмируй итоговый состав команды "
    "и требования по каждой роли. Отвечай лаконично и по делу."
)


class DeepSeekServiceError(Exception):
    """Ошибка при обращении к DeepSeek API."""


def _get_client() -> AsyncOpenAI:
    if not settings.deepseek_api_key:
        raise DeepSeekServiceError("Не задан DEEPSEEK_API_KEY в файле .env")

    return AsyncOpenAI(
        api_key=settings.deepseek_api_key,
        base_url=settings.deepseek_base_url,
    )


async def ask_deepseek(prompt: str, history: list[ChatMessage]) -> str:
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
        response = await client.chat.completions.create(
            model=settings.deepseek_model,
            messages=messages,
            temperature=0.7,
        )
    except AuthenticationError as exc:
        raise DeepSeekServiceError("Неверный DEEPSEEK_API_KEY.") from exc
    except APIConnectionError as exc:
        raise DeepSeekServiceError("Не удалось подключиться к DeepSeek API.") from exc
    except APIError as exc:
        raise DeepSeekServiceError(f"Ошибка DeepSeek API: {exc.message}") from exc

    reply = response.choices[0].message.content
    if not reply:
        raise DeepSeekServiceError("DeepSeek вернул пустой ответ.")

    return reply
