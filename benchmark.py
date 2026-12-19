"""Run the paired pilot again on a CUDA GPU. Never overwrite the published predictions."""
import json
from pathlib import Path

from review import generate, load


def main():
    output = Path("rerun.json")
    if output.exists():
        raise SystemExit("Move rerun.json before starting another run.")
    cases = json.loads(Path("benchmark.json").read_text(encoding="utf-8"))
    processor, model = load()
    results = []
    for case in cases:
        row = {key: case[key] for key in ("id", "prompt", "completion")}
        with model.disable_adapter():
            row["baseline"] = generate(processor, model, row["prompt"])
        row["blindspot"] = generate(processor, model, row["prompt"])
        results.append(row)
        output.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"Saved {len(results)}/{len(cases)} pairs", flush=True)


if __name__ == "__main__":
    main()
