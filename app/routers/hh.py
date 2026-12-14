import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, select

from app.config import settings
from app.database import get_session
from app.dataset_parser import DatasetError, search_team_in_dataset
from app.hh_client import HHServiceError, search_team_in_hh
from app.models import TeamSearchSpec
from app.schemas import RoleSearchSpec, TeamSearchResponse

router = APIRouter(prefix="/hh", tags=["HeadHunter / Candidates"])


def _load_saved_roles(session_id: str, db: Session) -> list[RoleSearchSpec]:
    spec = db.exec(
        select(TeamSearchSpec).where(TeamSearchSpec.session_id == session_id)
    ).first()

    if spec is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                f"Для сессии '{session_id}' ещё нет сформированного запроса от DeepSeek. "
                "Сначала опишите команду в GET /api/v1/chat."
            ),
        )

    raw_roles = json.loads(spec.roles_json)
    roles = [RoleSearchSpec.model_validate(item) for item in raw_roles]
    if not roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="DeepSeek ещё не выделил конкретные роли. Уточните запрос в чате.",
        )
    return roles


@router.get("/spec", response_model=list[RoleSearchSpec])
async def get_saved_team_spec(
    session_id: str = Query(default="default", min_length=1),
    db: Session = Depends(get_session),
) -> list[RoleSearchSpec]:
    """Посмотреть последние параметры поиска, сформированные DeepSeek для сессии."""
    return _load_saved_roles(session_id=session_id, db=db)


@router.get("/search", response_model=TeamSearchResponse)
async def search_candidates(
    session_id: str = Query(
        default="default",
        min_length=1,
        description="ID сессии чата, из которой берутся требования к команде",
    ),
    db: Session = Depends(get_session),
) -> TeamSearchResponse:
    """
    Отдельный метод подбора кандидатов по данным из ответа DeepSeek.
    Режим работы (test / real) задаётся переменной HH_MODE в .env.
    """
    roles = _load_saved_roles(session_id=session_id, db=db)
    limit = min(settings.hh_max_candidates_per_role, 3)

    if settings.hh_mode == "test":
        try:
            results = search_team_in_dataset(roles=roles, max_per_role=limit)
        except DatasetError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
    else:
        try:
            results = await search_team_in_hh(roles=roles, max_per_role=limit)
        except HHServiceError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

    return TeamSearchResponse(
        session_id=session_id,
        mode=settings.hh_mode,
        roles_count=len(results),
        results=results,
    )
