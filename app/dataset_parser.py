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

POSITION_RU: dict[str, str] = {
    "developer": "Разработчик",
    "backend developer": "Backend-разработчик",
    "frontend developer": "Frontend-разработчик",
    "full stack developer": "Fullstack-разработчик",
    "mobile developer(ios/android)": "Мобильный разработчик (iOS/Android)",
    "mobile developer": "Мобильный разработчик",
    "ui / ux designer": "UI/UX-дизайнер",
    "ui/ux designer": "UI/UX-дизайнер",
    "devops engineer": "DevOps-инженер",
    "qa engineer": "QA-инженер",
    "data scientist": "Data Scientist",
    "data engineer": "Инженер данных",
    "ml engineer": "ML-инженер",
    "project manager": "Руководитель проектов",
    "product manager": "Продакт-менеджер",
    "business analyst": "Бизнес-аналитик",
    "architect": "Архитектор ПО",
    "solution architect": "Архитектор решений",
    "db administrator": "Администратор БД",
    "security engineer": "Инженер по безопасности",
    "technical writer": "Технический писатель",
    "support specialist": "Специалист поддержки",
}

WORK_MODE_RU: dict[str, str] = {
    "remote": "Удалённо",
    "hybrid": "Гибрид",
    "onsite": "В офисе",
    "on-site": "В офисе",
    "office": "В офисе",
    "full-time": "Полная занятость",
    "part-time": "Частичная занятость",
}

LOCATION_RU: dict[str, str] = {
    "unitedkingdom": "Великобритания",
    "united kingdom": "Великобритания",
    "unitedstates": "США",
    "united states": "США",
    "germany": "Германия",
    "latvia": "Латвия",
    "lithuania": "Литва",
    "estonia": "Эстония",
    "poland": "Польша",
    "france": "Франция",
    "spain": "Испания",
    "italy": "Италия",
    "netherlands": "Нидерланды",
    "canada": "Канада",
    "switzerland": "Швейцария",
    "austria": "Австрия",
    "czechia": "Чехия",
    "czech republic": "Чехия",
    "russia": "Россия",
    "kazakhstan": "Казахстан",
    "belarus": "Беларусь",
    "uzbekistan": "Узбекистан",
    "georgia": "Грузия",
    "berlin": "Берлин",
    "leipzig": "Лейпциг",
    "stuttgart": "Штутгарт",
    "munich": "Мюнхен",
    "hamburg": "Гамбург",
    "frankfurt": "Франкфурт",
    "london": "Лондон",
    "bristol": "Бристоль",
    "manchester": "Манчестер",
    "birmingham": "Бирмингем",
    "edinburgh": "Эдинбург",
    "austin": "Остин",
    "new york": "Нью-Йорк",
    "san francisco": "Сан-Франциско",
    "seattle": "Сиэтл",
    "chicago": "Чикаго",
    "boston": "Бостон",
    "denver": "Денвер",
    "riga": "Рига",
    "tallinn": "Таллин",
    "vilnius": "Вильнюс",
    "warsaw": "Варшава",
    "krakow": "Краков",
    "prague": "Прага",
    "amsterdam": "Амстердам",
    "paris": "Париж",
    "madrid": "Мадрид",
    "barcelona": "Барселона",
    "milan": "Милан",
    "rome": "Рим",
    "vienna": "Вена",
    "zurich": "Цюрих",
    "toronto": "Торонто",
    "vancouver": "Ванкувер",
    "tashkent": "Ташкент",
    "almaty": "Алматы",
    "astana": "Астана",
    "moscow": "Москва",
    "saint petersburg": "Санкт-Петербург",
    "minsk": "Минск",
    "tbilisi": "Тбилиси",
}


class DatasetError(Exception):
    """Ошибка загрузки или чтения тестового датасета."""


def _extract_skill_names(gt: dict[str, Any]) -> list[str]:
    names: list[str] = []
    for item in gt.get("skills") or []:
        if isinstance(item, dict) and item.get("skill_name"):
            names.append(str(item["skill_name"]).strip())
        elif isinstance(item, str) and item.strip():
            names.append(item.strip())

    for proj in gt.get("projects") or []:
        if isinstance(proj, dict):
            for tech in proj.get("used_technologies") or []:
                if isinstance(tech, str) and tech.strip():
                    names.append(tech.strip())

    seen: set[str] = set()
    unique: list[str] = []
    for name in names:
        key = name.lower()
        if key not in seen:
            seen.add(key)
            unique.append(name)
    return unique


@lru_cache(maxsize=1)
def _load_indexed_records(dataset_path: str) -> list[dict[str, Any]]:
    """Загружает и заранее индексирует 1 000 резюме в память один раз для мгновенного поиска."""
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

    indexed: list[dict[str, Any]] = []
    for rec in data:
        gt: dict[str, Any] = rec.get("ground_truth") or {}
        desired_pos = str(
            gt.get("desired_position") or rec.get("desired_position") or ""
        ).strip()
        desired_pos_lower = desired_pos.lower()
        skills = _extract_skill_names(gt)
        skills_lower = [s.lower() for s in skills]
        exp_titles = [
            str(e.get("job") or "").lower()
            for e in (gt.get("experiences") or [])
            if isinstance(e, dict)
        ]
        full_text_lower = " ".join(
            [
                desired_pos_lower,
                str(gt.get("about") or "").lower(),
                str(rec.get("resume_text") or "").lower(),
                " ".join(skills_lower),
            ]
        )
        cand_words = {
            w
            for w in re.findall(
                r"[a-z0-9]+", desired_pos_lower + " " + " ".join(exp_titles)
            )
            if len(w) > 2
        } - GENERIC_ROLE_WORDS

        indexed.append(
            {
                "record": rec,
                "gt": gt,
                "desired_pos": desired_pos,
                "desired_pos_lower": desired_pos_lower,
                "skills": skills,
                "skills_lower": skills_lower,
                "exp_titles": exp_titles,
                "full_text_lower": full_text_lower,
                "cand_words": cand_words,
            }
        )

    return indexed


def _term_in_text(term: str, text: str) -> bool:
    escaped = re.escape(term.lower())
    if re.fullmatch(r"[a-z0-9]+", term.lower()):
        return re.search(rf"\b{escaped}\b", text) is not None
    return term.lower() in text


def _localize_position(raw: str) -> str:
    clean = raw.strip()
    if not clean:
        return "Специалист"
    return POSITION_RU.get(clean.lower(), clean)


def _localize_work_modes(modes: list[Any]) -> list[str]:
    result: list[str] = []
    for m in modes:
        text = str(m).strip()
        if not text:
            continue
        result.append(WORK_MODE_RU.get(text.lower(), text))
    return result


def _localize_location(address: dict[str, Any]) -> str | None:
    parts: list[str] = []
    for raw in (address.get("region_name"), address.get("country_name")):
        if not raw:
            continue
        text = str(raw).strip()
        parts.append(LOCATION_RU.get(text.lower(), text))
    return ", ".join(parts) if parts else None


def _format_salary(min_sal: Any, max_sal: Any) -> str | None:
    def fmt(val: Any) -> str:
        if isinstance(val, (int, float)):
            return f"{int(val):,}".replace(",", " ")
        return str(val)

    if min_sal is not None and max_sal is not None:
        return f"{fmt(min_sal)} – {fmt(max_sal)} $"
    if min_sal is not None:
        return f"от {fmt(min_sal)} $"
    if max_sal is not None:
        return f"до {fmt(max_sal)} $"
    return None


def _format_years_ru(years: float) -> str:
    if not float(years).is_integer():
        return f"{years} года"
    n = abs(int(years))
    if 11 <= n % 100 <= 14:
        return f"{n} лет"
    if n % 10 == 1:
        return f"{n} год"
    if 2 <= n % 10 <= 4:
        return f"{n} года"
    return f"{n} лет"


def _build_russian_about(
    gt: dict[str, Any],
    position_ru: str,
    exp_years: float | None,
    work_modes_ru: list[str],
    skills: list[str],
) -> str:
    """Мгновенно собирает аккуратное описание специалиста на русском из структурированных полей резюме."""
    parts: list[str] = []

    if exp_years is not None:
        parts.append(f"{position_ru} с опытом работы {_format_years_ru(exp_years)}.")
    else:
        parts.append(f"Специалист по направлению «{position_ru}».")

    companies: list[str] = []
    for exp in (gt.get("experiences") or [])[:3]:
        if isinstance(exp, dict):
            comp = str(exp.get("company_name") or "").strip()
            job = _localize_position(str(exp.get("job") or ""))
            if comp and job and job != "Специалист":
                companies.append(f"{job} ({comp})")
            elif comp:
                companies.append(comp)
    if companies:
        parts.append(f"Места работы: {', '.join(companies)}.")

    projects: list[str] = []
    for proj in (gt.get("projects") or [])[:2]:
        if isinstance(proj, dict):
            title = str(proj.get("title") or "").strip()
            if title:
                projects.append(title)
    if projects:
        parts.append(f"Участие в проектах: {', '.join(projects)}.")

    if skills:
        parts.append(f"Ключевые технологии: {', '.join(skills[:8])}.")

    if work_modes_ru:
        parts.append(f"Предпочитаемый формат: {', '.join(work_modes_ru)}.")

    if gt.get("ready_to_relocation") is True:
        parts.append("Готов к релокации.")

    return " ".join(parts)


def _score_candidate(
    item: dict[str, Any], role: RoleSearchSpec
) -> tuple[int, list[str]]:
    record = item["record"]
    gt = item["gt"]
    desired_pos_lower = item["desired_pos_lower"]
    skills_lower = item["skills_lower"]
    exp_titles = item["exp_titles"]
    full_text_lower = item["full_text_lower"]
    cand_words = item["cand_words"]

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
            if target_words and cand_words:
                overlap = len(target_words & cand_words) / len(target_words)
                position_score = max(position_score, 22.0 * overlap)

    requested_skills = [s.strip() for s in role.skills if s.strip()]
    matched_skills: list[str] = []
    skill_points_sum = 0.0

    for req in requested_skills:
        variants = SKILL_SYNONYMS.get(req.lower(), {req.lower()})
        in_structured = any(
            any(_term_in_text(v, cs) for v in variants) for cs in skills_lower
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

    if position_score < 10.0 and skill_ratio < 0.35:
        return 0, []
    if requested_skills and skill_ratio == 0.0 and position_score < 28.0:
        return 0, []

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
    item: dict[str, Any], match_score: int, matched_skills: list[str]
) -> CandidateCard:
    record = item["record"]
    gt = item["gt"]
    skills = item["skills"]

    first = str(gt.get("first_name") or "").strip()
    last = str(gt.get("last_name") or "").strip()
    full_name = f"{first} {last}".strip() or "Без имени"

    address = gt.get("address") if isinstance(gt.get("address"), dict) else {}
    position_ru = _localize_position(item["desired_pos"])
    work_modes_ru = _localize_work_modes(gt.get("work_modes") or [])

    exp_val = record.get("years_experience")
    if exp_val is None:
        exp_val = gt.get("job_experience")
    exp_float = float(exp_val) if isinstance(exp_val, (int, float)) else None

    return CandidateCard(
        id=str(record.get("sample_id") or ""),
        full_name=full_name,
        position=position_ru,
        experience_years=exp_float,
        location=_localize_location(address),
        work_modes=work_modes_ru,
        salary=_format_salary(gt.get("min_salary"), gt.get("max_salary")),
        skills=skills[:12],
        matched_skills=matched_skills,
        match_score=match_score,
        about=_build_russian_about(gt, position_ru, exp_float, work_modes_ru, skills),
        contacts={
            "email": gt.get("email"),
            "phone": gt.get("phone"),
        },
        source_url=None,
    )


def search_team_in_dataset(
    roles: list[RoleSearchSpec], max_per_role: int = 3
) -> list[RoleCandidatesResult]:
    items = _load_indexed_records(settings.hh_dataset_path)
    limit = max(1, min(max_per_role, 3))
    used_candidate_ids: set[str] = set()
    results: list[RoleCandidatesResult] = []

    for role in roles:
        scored: list[tuple[int, list[str], dict[str, Any]]] = []
        for item in items:
            score, matched = _score_candidate(item, role)
            if score >= 35:
                scored.append((score, matched, item))

        scored.sort(
            key=lambda entry: (
                entry[0],
                len(entry[1]),
                entry[2]["record"].get("years_experience") or 0,
            ),
            reverse=True,
        )

        selected_cards: list[CandidateCard] = []
        for score, matched, item in scored:
            cid = str(item["record"].get("sample_id") or "")
            if cid and cid in used_candidate_ids:
                continue
            selected_cards.append(_to_candidate_card(item, score, matched))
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
