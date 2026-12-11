import argparse
import hashlib
import json
from pathlib import Path
import sys

from forecast import train_workflow
from projection import project, compare_projections
from report import print_summary, write_report
from sheets import InputError, read_network, read_scenario


ROOT = Path(__file__).resolve().parent


def arguments(argv=None):
    parser = argparse.ArgumentParser(
        description="Check warehouse stock over a supplier shutdown."
    )
    parser.add_argument("scenario", type=Path, nargs="?", default=ROOT / "data/scenario.json")
    parser.add_argument("--data", type=Path, default=ROOT / "data", help="Folder of input sheets")
    parser.add_argument("--output", type=Path, default=ROOT / "out/report.html")
    parser.add_argument("--evidence", type=Path, default=ROOT / "out/forecast-evidence.json",
                        help="Local trained coefficients, holdout scores and stockout comparison")
    return parser.parse_args(argv)


def main(argv=None):
    args = arguments(argv)
    try:
        network = read_network(args.data)
        scenario = read_scenario(args.scenario, network)
        demand, evidence = train_workflow(network, scenario)
        baseline = project(network, scenario)
        result = project(network, scenario, demand)
        evidence['data_sha256'] = hashlib.sha256((args.data / 'demand.csv').read_bytes()).hexdigest()
        evidence['scenario'] = {'name': scenario.name, 'start': scenario.start.isoformat(),
                                'horizon': scenario.horizon, 'supplier': scenario.supplier,
                                'offline_day': scenario.offline_day, 'offline_days': scenario.offline_days,
                                'demand_increase_pct': {k: str(v) for k, v in scenario.increases.items()}}
        evidence['stockout_comparison'] = compare_projections(baseline, result)
        write_report(args.output, network, scenario, result, evidence)
        args.evidence.parent.mkdir(parents=True, exist_ok=True)
        args.evidence.write_text(json.dumps(evidence, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    except (OSError, UnicodeError, InputError) as exc:
        print(f"Cannot run: {exc}", file=sys.stderr)
        return 2

    print_summary(network, scenario, result)
    print(f"Local forecast: {evidence['selected']}; held-out results (units MAE, WAPE %):")
    for method, scores in evidence['aggregate'].items():
        wape = f"{scores['wape']:.3f}%" if scores['wape'] is not None else 'undefined'
        print(f"  {method}: MAE {scores['mae']:.3f}; WAPE {wape}; n={scores['samples']}")
    print(f"Evidence: {args.evidence}")
    print(f"Report: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
