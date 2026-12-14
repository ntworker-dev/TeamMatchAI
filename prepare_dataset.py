import json
from pathlib import Path

from datasets import load_dataset

DATASET_NAME = "sukhrobnurali/resume-parsing-vision"
OUTPUT_PATH = Path("data/resumes.json")


def main() -> None:
    print(f"Загружаю датасет {DATASET_NAME} с Hugging Face...")
    dataset_dict = load_dataset(DATASET_NAME)

    records: list[dict] = []
    for split_name, split_ds in dataset_dict.items():
        # Отбрасываем тяжёлую колонку с PNG-страницами до итерации
        if "images" in split_ds.column_names:
            split_ds = split_ds.remove_columns(["images"])

        for row in split_ds:
            raw_gt = row.get("ground_truth")
            if isinstance(raw_gt, str):
                parsed_gt = json.loads(raw_gt)
            elif isinstance(raw_gt, dict):
                parsed_gt = raw_gt
            else:
                continue

            records.append(
                {
                    "sample_id": row.get("sample_id") or "",
                    "split": split_name,
                    "desired_position": row.get("desired_position")
                    or parsed_gt.get("desired_position")
                    or "",
                    "years_experience": (
                        row.get("years_experience")
                        if row.get("years_experience") is not None
                        else parsed_gt.get("job_experience")
                    ),
                    "resume_text": row.get("resume_text") or "",
                    "ground_truth": parsed_gt,
                }
            )

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(
        json.dumps(records, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Готово! Сохранено {len(records)} резюме в {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
