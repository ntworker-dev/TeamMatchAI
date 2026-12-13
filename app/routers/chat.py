from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, delete, select

from app.config import settings
from app.database import get_session
from app.deepseek import DeepSeekServiceError, ask_deepseek
from app.models import ChatMessage
from app.schemas import ChatMessageRead, ChatResponse

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.get("", response_model=ChatResponse)
async def chat_with_deepseek(
    prompt: str = Query(
        ...,
        min_length=1,
        description="Сообщение пользователя для ИИ-агента",
        examples=["Нужна команда для мобильного приложения доставки еды"],
    ),
    session_id: str = Query(
        default="default",
        min_length=1,
        description="ID диалога для сохранения контекста",
    ),
    db: Session = Depends(get_session),
) -> ChatResponse:
    # Берём историю диалога для текущего session_id
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.id.asc())  # type: ignore[union-attr]
    )
    all_messages = list(db.exec(stmt).all())
    recent_history = all_messages[-settings.max_history_messages :]

    try:
        reply = await ask_deepseek(prompt=prompt, history=recent_history)
    except DeepSeekServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    # Сохраняем пару сообщений только после успешного ответа от DeepSeek
    db.add(ChatMessage(session_id=session_id, role="user", content=prompt))
    db.add(ChatMessage(session_id=session_id, role="assistant", content=reply))
    db.commit()

    return ChatResponse(
        session_id=session_id,
        prompt=prompt,
        reply=reply,
        history_length=len(all_messages) + 2,
    )


@router.get("/history", response_model=list[ChatMessageRead])
async def get_chat_history(
    session_id: str = Query(default="default", min_length=1),
    db: Session = Depends(get_session),
) -> list[ChatMessage]:
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.id.asc())  # type: ignore[union-attr]
    )
    return list(db.exec(stmt).all())


@router.delete("/history")
async def clear_chat_history(
    session_id: str = Query(default="default", min_length=1),
    db: Session = Depends(get_session),
) -> dict[str, str]:
    stmt = delete(ChatMessage).where(ChatMessage.session_id == session_id)  # type: ignore[arg-type]
    db.exec(stmt)
    db.commit()
    return {"status": "cleared", "session_id": session_id}
