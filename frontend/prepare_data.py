"""Build-time UI data export using the existing, unchanged projection functions."""
import json
import sys
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from forecast import ForecastDemand, historical_series
from projection import project
from sheets import read_network, read_scenario

network = read_network(ROOT / 'data')
scenario = read_scenario(ROOT / 'data/scenario.json', network)
evidence = json.loads((ROOT / 'artifacts/forecast-evidence.json').read_text(encoding='utf-8'))
keys = [(w, p) for w in network.warehouses for p in network.products]
dates, series = historical_series(network.history, scenario.start, keys)
demand = ForecastDemand(dates, series, evidence['final_model'], evidence['selected'], scenario)
projection = project(network, scenario, demand)
payload = {key: evidence[key] for key in ('aggregate', 'selected', 'per_series', 'observations', 'candidate_forecasts', 'forecast_start', 'forecast_end', 'stockout_comparison', 'historical_records', 'history_days', 'series_count', 'protocol')}
payload.update({
    'warehouses': [{'id': k, 'name': v.name} for k, v in network.warehouses.items()],
    'products': [{'id': k, 'name': v.name, 'pack': v.pack} for k, v in network.products.items()],
    'train_end': evidence['final_model']['train_end'],
    'lines': [{'warehouse': b.warehouse, 'product': b.product, 'cover': b.cover,
               'rows': [asdict(row) for row in b.rows]} for b in projection.balances],
    'deliveries': [asdict(d) for d in projection.deliveries],
})
target = ROOT / 'frontend/src/generated/outlook.json'
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(payload, default=str, separators=(',', ':')), encoding='utf-8')
print('Exported 36 forecast series using the existing Python projection. No backend changes.')
