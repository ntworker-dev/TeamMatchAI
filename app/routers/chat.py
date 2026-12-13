from fastapi import APIRouter, Query

from app.schemas import ChatStubResponse

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.get("", response_model=ChatStubResponse)
async def chat_stub(
    prompt: str = Query(
        ...,
        min_length=1,
        description="Запрос пользователя с описанием команды",
        examples=["Нужна команда из 2 Python-разработчиков и 1 UI/UX-дизайнера"],
    ),
) -> ChatStubResponse:
    return ChatStubResponse(
        prompt=prompt,
        reply=f"[Заглушка] Получен запрос: '{prompt}'. На 2-м этапе здесь будет ответ от DeepSeek.",
    )
