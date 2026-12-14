from typing import Any

import httpx

from app.config import settings
from app.schemas import CandidateCard, RoleCandidatesResult, RoleSearchSpec


class HHServiceError(Exception):
    """Ошибка при обращении к API hh.ru."""


def _map_hh_resume(item: dict[str, Any]) -> CandidateCard:
    first = str(item.get("first_name") or "").strip()
    last = str(item.get("last_name") or "").strip()
    full_name = f"{first} {last}".strip() or "Кандидат (скрыто hh.ru)"

    total_exp = item.get("total_experience") or {}
    months = total_exp.get("months")
    exp_years = round(months / 12, 1) if isinstance(months, (int, float)) else None

    area = item.get("area") or {}
    location = area.get("name")

    salary_obj = item.get("salary") or {}
    amount = salary_obj.get("amount")
    currency = salary_obj.get("currency") or ""
    salary = f"{amount} {currency}".strip() if amount is not None else None

    schedules = [
        str(s.get("name"))
        for s in (item.get("schedules") or [])
        if isinstance(s, dict) and s.get("name")
    ]
    skills = [str(s) for s in (item.get("skill_set") or []) if isinstance(s, str)]

    return CandidateCard(
        id=str(item.get("id") or ""),
        full_name=full_name,
        position=str(item.get("title") or ""),
        experience_years=exp_years,
        location=location,
        work_modes=schedules,
        salary=salary,
        skills=skills[:12],
        matched_skills=[],
        match_score=None,
        about=None,
        contacts={},
        source_url=item.get("alternate_url"),
    )


async def _search_role_in_hh(
    client: httpx.AsyncClient, role: RoleSearchSpec, limit: int
) -> RoleCandidatesResult:
    params: dict[str, Any] = {
        "text": role.hh_query,
        "per_page": limit,
        "order_by": "relevance",
    }
    if role.hh_experience:
        params["experience"] = role.hh_experience
    if role.max_salary:
        params["salary_to"] = role.max_salary
    if role.remote is True:
        params["schedule"] = "remote"

    try:
        response = await client.get("/resumes", params=params)
    except httpx.HTTPError as exc:
        raise HHServiceError(f"Сетевая ошибка при запросе к hh.ru: {exc}") from exc

    if response.status_code in (401, 403):
        raise HHServiceError(
            "hh.ru отклонил запрос (401/403). Проверьте HH_ACCESS_TOKEN "
            "(нужен OAuth-токен работодателя с доступом к базе резюме)."
        )
    if response.status_code >= 400:
        raise HHServiceError(
            f"Ошибка hh.ru API ({response.status_code}): {response.text[:300]}"
        )

    payload = response.json()
    items = payload.get("items") or []
    candidates = [_map_hh_resume(item) for item in items[:limit]]

    return RoleCandidatesResult(
        role_title=role.role_title,
        query_used=role,
        found_total=int(payload.get("found") or len(candidates)),
        candidates=candidates,
    )


async def search_team_in_hh(
    roles: list[RoleSearchSpec], max_per_role: int = 3
) -> list[RoleCandidatesResult]:
    if not settings.hh_access_token:
        raise HHServiceError(
            "Не задан HH_ACCESS_TOKEN в .env. Для запуска без токена "
            "переключите HH_MODE=test в .env."
        )

    limit = max(1, min(max_per_role, 3))
    headers = {
        "Authorization": f"Bearer {settings.hh_access_token}",
        "User-Agent": settings.hh_user_agent,
        "HH-User-Agent": settings.hh_user_agent,
    }

    async with httpx.AsyncClient(
        base_url=settings.hh_api_base_url,
        headers=headers,
        timeout=20.0,
    ) as client:
        results: list[RoleCandidatesResult] = []
        for role in roles:
            results.append(await _search_role_in_hh(client, role, limit))
        return results
