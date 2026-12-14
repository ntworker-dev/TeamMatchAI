import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.config import settings
from app.schemas import CandidateCard, RoleCandidatesResult, RoleSearchSpec

SKILL_SYNONYMS: dict[str, set[str]] = {
    "js": {"js", "javascript"},
    "javascript": {"js", "javascript"},
    "ts": {"ts", "typescript"},
    "typescript": {"ts", "typescript"},
    "react": {"react", "reactjs", "react.js"},
    "node": {"node", "nodejs", "node.js"},
    "node.js": {"node", "nodejs", "node.js"},
    "postgres": {"postgres", "postgresql"},
    "postgresql": {"postgres", "postgresql"},
    "k8s": {"k8s", "kubernetes"},
    "kubernetes": {"k8s", "kubernetes"},
    "go": {"go", "golang"},
    "golang": {"go", "golang"},
    "c#": {"c#", "csharp", ".net"},
    "ui/ux": {"ui/ux", "ui / ux", "ux/ui", "ux", "ui"},
    "ml": {"ml", "machine learning"},
    "ci/cd": {"ci/cd", "cicd", "gitlab", "jenkins", "github actions"},
    "sql": {"sql", "postgresql", "mysql", "sqlite", "mssql"},
}

GENERIC_ROLE_WORDS = {
    "senior",
    "middle",
    "junior",
    "lead",
    "staff",
    "specialist",
    "engineer",
}


class DatasetError(Exception):
    """Ошибка загрузки или чтения тестового датасета."""


@lru_cache(maxsize=1)
def _load_dataset_records(dataset_path: str) -> list[dict[str, Any]]:
    path = Path(dataset_path)
    if not path.exists():
        raise DatasetError(
            f"Файл датасета '{dataset_path}' не найден. "
            "Запустите один раз: uv run python prepare_dataset.py"
        )

    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise DatasetError(f"Повреждённый JSON в файле '{dataset_path}'.") from exc

    if not isinstance(data, list):
        raise DatasetError("Ожидался JSON-массив резюме в файле датасета.")

    return data


def _extract_skill_names(gt: dict[str, Any]) -> list[str]:
    names: list[str] = []
    for item in gt.get("skills") or []:
        if isinstance(item, dict) and item.get("skill_name"):
            names.append(str(item["skill_name"]).strip())
        elif isinstance(item, str) and item.strip():
            names.append(item.strip())

    # Также учитываем технологии из секции projects
    for proj in gt.get("projects") or []:
        if isinstance(proj, dict):
            for tech in proj.get("used_technologies") or []:
                if isinstance(tech, str) and tech.strip():
                    names.append(tech.strip())

    # Убираем дубли с сохранением порядка
    seen: set[str] = set()
    unique: list[str] = []
    for name in names:
        key = name.lower()
        if key not in seen:
            seen.add(key)
            unique.append(name)
    return unique


def _term_in_text(term: str, text: str) -> bool:
    escaped = re.escape(term.lower())
    if re.fullmatch(r"[a-z0-9]+", term.lower()):
        return re.search(rf"\b{escaped}\b", text) is not None
    return term.lower() in text


def _score_candidate(
    record: dict[str, Any], role: RoleSearchSpec
) -> tuple[int, list[str]]:
    gt: dict[str, Any] = record.get("ground_truth") or {}
    desired_pos = str(
        gt.get("desired_position") or record.get("desired_position") or ""
    ).strip()
    desired_pos_lower = desired_pos.lower()

    candidate_skills = _extract_skill_names(gt)
    candidate_skills_lower = [s.lower() for s in candidate_skills]

    exp_titles = [
        str(e.get("job") or "").lower()
        for e in (gt.get("experiences") or [])
        if isinstance(e, dict)
    ]
    full_text_lower = " ".join(
        [
            desired_pos_lower,
            str(gt.get("about") or "").lower(),
            str(record.get("resume_text") or "").lower(),
            " ".join(candidate_skills_lower),
        ]
    )

    # 1. Оценка совпадения должности (до 35 баллов)
    target_positions = [p.strip().lower() for p in role.english_positions if p.strip()]
    if not target_positions:
        target_positions = [role.role_title.strip().lower()]

    position_score = 0.0
    for target in target_positions:
        if desired_pos_lower == target:
            position_score = 35.0
            break
        if target in desired_pos_lower or desired_pos_lower in target:
            position_score = max(position_score, 28.0)
        elif any(target in job for job in exp_titles):
            position_score = max(position_score, 24.0)
        else:
            target_words = {
                w for w in re.findall(r"[a-z0-9]+", target) if len(w) > 2
            } - GENERIC_ROLE_WORDS
            cand_words = {
                w
                for w in re.findall(
                    r"[a-z0-9]+", desired_pos_lower + " " + " ".join(exp_titles)
                )
                if len(w) > 2
            } - GENERIC_ROLE_WORDS
            if target_words and cand_words:
                overlap = len(target_words & cand_words) / len(target_words)
                position_score = max(position_score, 22.0 * overlap)

    # 2. Оценка совпадения навыков (до 45 баллов)
    requested_skills = [s.strip() for s in role.skills if s.strip()]
    matched_skills: list[str] = []
    skill_points_sum = 0.0

    for req in requested_skills:
        variants = SKILL_SYNONYMS.get(req.lower(), {req.lower()})
        in_structured = any(
            any(_term_in_text(v, cs) for v in variants) for cs in candidate_skills_lower
        )
        if in_structured:
            matched_skills.append(req)
            skill_points_sum += 1.0
        elif any(_term_in_text(v, full_text_lower) for v in variants):
            matched_skills.append(req)
            skill_points_sum += 0.7

    if requested_skills:
        skill_ratio = skill_points_sum / len(requested_skills)
        skill_score = 45.0 * min(1.0, skill_ratio)
    else:
        skill_ratio = 0.0
        skill_score = 20.0 if position_score > 0 else 0.0

    # Жёсткий фильтр качества: не пропускаем нерелевантных кандидатов
    if position_score < 10.0 and skill_ratio < 0.35:
        return 0, []
    if requested_skills and skill_ratio == 0.0 and position_score < 28.0:
        return 0, []

    # 3. Оценка опыта работы (до 15 баллов)
    exp_years = record.get("years_experience")
    if exp_years is None:
        exp_years = gt.get("job_experience")

    exp_score = 10.0
    if isinstance(exp_years, (int, float)):
        min_exp = role.min_experience_years
        max_exp = role.max_experience_years
        if min_exp is not None and exp_years < min_exp:
            diff = min_exp - exp_years
            exp_score = 9.0 if diff <= 1 else (5.0 if diff <= 2 else 1.0)
        elif max_exp is not None and exp_years > max_exp:
            diff = exp_years - max_exp
            exp_score = 12.0 if diff <= 3 else 8.0
        else:
            exp_score = 15.0

    # 4. Формат работы и локация (до 5 баллов)
    work_modes = [str(w).lower() for w in (gt.get("work_modes") or [])]
    address = gt.get("address") if isinstance(gt.get("address"), dict) else {}
    addr_str = " ".join(
        str(v or "").lower()
        for v in (address.get("country_name"), address.get("region_name"))
    )

    pref_score = 5.0
    if role.remote is True:
        pref_score = 5.0 if any("remote" in w for w in work_modes) else 1.0
    if role.location:
        loc_lower = role.location.lower()
        if loc_lower in addr_str:
            pref_score = 5.0
        elif gt.get("ready_to_relocation"):
            pref_score = max(pref_score, 3.0)
        else:
            pref_score = min(pref_score, 2.0)

    total_score = round(position_score + skill_score + exp_score + pref_score)
    return min(100, total_score), matched_skills


def _to_candidate_card(
    record: dict[str, Any], match_score: int, matched_skills: list[str]
) -> CandidateCard:
    gt: dict[str, Any] = record.get("ground_truth") or {}
    first = str(gt.get("first_name") or "").strip()
    last = str(gt.get("last_name") or "").strip()
    full_name = f"{first} {last}".strip() or "Без имени"

    address = gt.get("address") if isinstance(gt.get("address"), dict) else {}
    loc_parts = [
        str(p).strip()
        for p in (address.get("region_name"), address.get("country_name"))
        if p
    ]
    location = ", ".join(loc_parts) if loc_parts else None

    min_sal = gt.get("min_salary")
    max_sal = gt.get("max_salary")
    if min_sal is not None and max_sal is not None:
        salary = f"{min_sal}–{max_sal}"
    elif min_sal is not None:
        salary = f"от {min_sal}"
    elif max_sal is not None:
        salary = f"до {max_sal}"
    else:
        salary = None

    exp_val = record.get("years_experience")
    if exp_val is None:
        exp_val = gt.get("job_experience")

    return CandidateCard(
        id=str(record.get("sample_id") or ""),
        full_name=full_name,
        position=str(
            gt.get("desired_position") or record.get("desired_position") or ""
        ),
        experience_years=float(exp_val) if isinstance(exp_val, (int, float)) else None,
        location=location,
        work_modes=[str(w) for w in (gt.get("work_modes") or [])],
        salary=salary,
        skills=_extract_skill_names(gt)[:12],
        matched_skills=matched_skills,
        match_score=match_score,
        about=gt.get("about"),
        contacts={
            "email": gt.get("email"),
            "phone": gt.get("phone"),
        },
        source_url=None,
    )


def search_team_in_dataset(
    roles: list[RoleSearchSpec], max_per_role: int = 3
) -> list[RoleCandidatesResult]:
    records = _load_dataset_records(settings.hh_dataset_path)
    limit = max(1, min(max_per_role, 3))
    used_candidate_ids: set[str] = set()
    results: list[RoleCandidatesResult] = []

    for role in roles:
        scored: list[tuple[int, list[str], dict[str, Any]]] = []
        for rec in records:
            score, matched = _score_candidate(rec, role)
            if score >= 35:
                scored.append((score, matched, rec))

        scored.sort(
            key=lambda item: (
                item[0],
                len(item[1]),
                item[2].get("years_experience") or 0,
            ),
            reverse=True,
        )

        # Стараемся не повторять одного кандидата в разных ролях команды
        selected_cards: list[CandidateCard] = []
        for score, matched, rec in scored:
            cid = str(rec.get("sample_id") or "")
            if cid and cid in used_candidate_ids:
                continue
            selected_cards.append(_to_candidate_card(rec, score, matched))
            if cid:
                used_candidate_ids.add(cid)
            if len(selected_cards) >= limit:
                break

        results.append(
            RoleCandidatesResult(
                role_title=role.role_title,
                query_used=role,
                found_total=len(scored),
                candidates=selected_cards,
            )
        )

    return results
