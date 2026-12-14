from datetime import datetime, timezone
import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, delete, select

from app.config import settings
from app.database import get_session
from app.deepseek import DeepSeekServiceError, ask_deepseek
from app.models import ChatMessage, TeamSearchSpec
from app.schemas import ChatMessageRead, ChatResponse

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.get("", response_model=ChatResponse)
async def chat_with_deepseek(
    prompt: str = Query(
        ...,
        min_length=1,
        description="Сообщение пользователя для ИИ-агента",
        examples=[
            "Нужен мидл Python-бэкендер (FastAPI, SQL) и фронтендер на React на удалёнку"
        ],
    ),
    session_id: str = Query(
        default="default",
        min_length=1,
        description="ID диалога для сохранения контекста",
    ),
    db: Session = Depends(get_session),
) -> ChatResponse:
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.id.asc())  # type: ignore[union-attr]
    )
    all_messages = list(db.exec(stmt).all())
    recent_history = all_messages[-settings.max_history_messages :]

    try:
        agent_result = await ask_deepseek(prompt=prompt, history=recent_history)
    except DeepSeekServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    db.add(ChatMessage(session_id=session_id, role="user", content=prompt))
    db.add(
        ChatMessage(session_id=session_id, role="assistant", content=agent_result.reply)
    )

    # Сохраняем или обновляем структуру ролей для отдельного эндпоинта /api/v1/hh/search
    if agent_result.roles:
        roles_payload = json.dumps(
            [r.model_dump() for r in agent_result.roles], ensure_ascii=False
        )
        spec = db.exec(
            select(TeamSearchSpec).where(TeamSearchSpec.session_id == session_id)
        ).first()

        if spec is None:
            spec = TeamSearchSpec(
                session_id=session_id,
                ready=agent_result.ready,
                roles_json=roles_payload,
            )
            db.add(spec)
        else:
            spec.ready = agent_result.ready
            spec.roles_json = roles_payload
            spec.updated_at = datetime.now(timezone.utc)

    db.commit()

    return ChatResponse(
        session_id=session_id,
        prompt=prompt,
        reply=agent_result.reply,
        ready_for_search=agent_result.ready and bool(agent_result.roles),
        roles=agent_result.roles,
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
    db.exec(delete(ChatMessage).where(ChatMessage.session_id == session_id))  # type: ignore[arg-type]
    db.exec(delete(TeamSearchSpec).where(TeamSearchSpec.session_id == session_id))  # type: ignore[arg-type]
    db.commit()
    return {"status": "cleared", "session_id": session_id}
