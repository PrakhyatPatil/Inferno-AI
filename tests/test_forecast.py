from dataclasses import replace
from datetime import date
from decimal import Decimal, ROUND_CEILING
import json
import re
from hashlib import sha256
from pathlib import Path
from unittest import TestCase

from forecast import evaluate, feature_row, historical_series, metrics, train_workflow
from forecast_ui import render_explorer
from projection import compare_projections, project
from sheets import InputError, Sale, read_network, read_scenario


ROOT = Path(__file__).resolve().parents[1]


class ForecastTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.network = read_network(ROOT / 'data')
        cls.scenario = read_scenario(ROOT / 'data/scenario.json', cls.network)
        cls.demand, cls.evidence = train_workflow(cls.network, cls.scenario)
        cls.keys = [(w,p) for w in cls.network.warehouses for p in cls.network.products]

    def test_official_data_integrity_and_chronological_holdouts(self):
        e = self.evidence
        self.assertEqual(sha256((ROOT/'data/demand.csv').read_bytes()).hexdigest(), 'cd2a9f0961b2d54a6eaa4a9adf1d7dbe003d884274a47e37279ab4a2bd1ef8c7')
        self.assertEqual((e['historical_records'],e['history_days'],e['series_count']), (3240,90,36))
        expected = [('2027-03-01','2027-03-02','2027-03-08',2484),
                    ('2027-03-08','2027-03-09','2027-03-15',2736),
                    ('2027-03-15','2027-03-16','2027-03-22',2988)]
        for fold, values in zip(e['folds'], expected):
            model = fold['training']
            self.assertEqual(model['train_start'],'2026-12-23')
            self.assertEqual((model['train_end'],fold['evaluation_start'],fold['evaluation_end'],model['training_records']),values)
            self.assertTrue(all(scores['samples']==252 for scores in fold['metrics'].values()))
        self.assertEqual(e['final_model']['train_end'],'2027-03-22')
        self.assertEqual(e['final_model']['training_examples'],14112)
        self.assertEqual(e['forecast_start'],'2027-03-23')
        self.assertEqual(e['forecast_end'],'2027-03-29')

    def test_genuine_scores_and_wape_zero_denominator(self):
        e = self.evidence
        self.assertEqual(e['selected'],'adaptive-seasonal-regression')
        self.assertEqual(e['selected'],min(e['aggregate'],key=lambda method: e['aggregate'][method]['mae']))
        for method, mae, wape in [('historical-average',1.13498419355,11.78151929596),
                                  ('seasonal-naive',1.27645502646,13.25003432651),
                                  ('ridge-regression',0.94741928000,9.83453213897),
                                  ('adaptive-seasonal-regression',0.85262367502,8.85052173985)]:
            self.assertEqual(e['aggregate'][method]['samples'],756)
            self.assertAlmostEqual(e['aggregate'][method]['mae'],mae,places=8)
            self.assertAlmostEqual(e['aggregate'][method]['wape'],wape,places=8)
        self.assertEqual(len(e['per_series']),36)
        self.assertTrue(all(m['samples']==21 for series in e['per_series'].values() for m in series.values()))
        self.assertEqual(metrics([(0,2),(0,0)]),{'samples':2,'mae':1,'wape':None})

    def test_future_observations_do_not_change_training_or_predictions(self):
        # Deliberately inject a huge observation on the forecast start (not history).
        extra = Sale(self.scenario.start,'W1','P01',999999)
        _, evidence = train_workflow(replace(self.network,history=[*self.network.history,extra]),self.scenario)
        self.assertEqual(evidence,self.evidence)
        dates, series = historical_series(self.network.history,self.scenario.start,self.keys)
        changed = {key: list(units) for key,units in series.items()}
        changed[('W1','P01')][69] += 10000
        mutated = evaluate(dates,changed)
        self.assertEqual(mutated['folds'][0]['training'],self.evidence['folds'][0]['training'])
        self.assertNotEqual(mutated['folds'][0]['metrics'],self.evidence['folds'][0]['metrics'])
        with self.assertRaises(ValueError):
            feature_row(dates,series[('W1','P01')],dates[-1])

    def test_missing_observation_is_not_treated_as_zero(self):
        with self.assertRaisesRegex(InputError,'complete dates'):
            historical_series(self.network.history[1:],self.scenario.start,self.keys)

    def test_duplicate_observation_is_rejected(self):
        with self.assertRaisesRegex(InputError,'Duplicate historical observation'):
            historical_series([*self.network.history,self.network.history[0]],self.scenario.start,self.keys)

    def test_exported_holdouts_recompute_scores_and_show_all_methods(self):
        e=self.evidence
        records=e['holdout_predictions']
        self.assertEqual(len(records),756)
        self.assertEqual(len({(r['warehouse'],r['product'],r['date']) for r in records}),756)
        for method,scores in e['aggregate'].items():
            self.assertEqual(metrics((r['actual_units'],r['predictions'][method]) for r in records),scores)
            self.assertEqual(len(e['candidate_forecasts'][method]),36)
            self.assertTrue(all(len(data)==7 for data in e['candidate_forecasts'][method].values()))
        self.assertEqual(e['candidate_forecasts'][e['selected']],e['predictions'])
        for fold in e['folds']:
            for inner in fold['training']['adaptive']['inner_windows']:
                self.assertLess(inner['train_end'],inner['evaluation_start'])
                self.assertLessEqual(inner['evaluation_end'],fold['training']['train_end'])

    def test_demand_increase_and_explorer_data_match_projection(self):
        changed=replace(self.scenario,increases={'P08':Decimal(20)})
        result=project(self.network,changed,self.demand)
        line=next(b for b in result.balances if (b.warehouse,b.product)==('W1','P08'))
        for r in line.rows:
            raw=Decimal(str(self.demand.predictions[('W1','P08')][r.date]))
            expected=int((raw*Decimal('1.2')).quantize(Decimal('0.000000001')).to_integral_value(rounding=ROUND_CEILING))
            self.assertEqual(r.demand,expected)
        html=render_explorer(self.evidence,self.network,result)
        payload=json.loads(re.search(r'<script type="application/json" id="fx-data">(.*?)</script>',html,re.S).group(1))
        self.assertEqual(len(payload['lines']),36)
        self.assertEqual(payload['selected'],self.evidence['selected'])
        item=next(x for x in payload['lines'] if (x['warehouse'],x['product'])==('W1','P08'))
        self.assertEqual(len(item['history']),90)
        self.assertEqual([r['demand'] for r in item['rows']],[r.demand for r in line.rows])
        self.assertEqual([r['closing'] for r in item['rows']],[r.closing for r in line.rows])
        self.assertIn('Forecast starts',html)

    def test_selected_forecast_changes_stockout_projection_and_preserves_receipts(self):
        historical = project(self.network,self.scenario)
        predicted = project(self.network,self.scenario,self.demand)
        comparison = compare_projections(historical,predicted)
        self.assertEqual(predicted.demand_method,self.evidence['selected'])
        self.assertEqual(comparison['historical_average']['missed_units'],46)
        self.assertEqual(comparison['selected_forecast']['missed_units'],42)
        self.assertEqual(comparison['historical_average']['flagged_stock_lines'],2)
        self.assertEqual(comparison['selected_forecast']['flagged_stock_lines'],2)
        self.assertEqual(comparison['selected_forecast']['arriving_units'],215)
        p08 = next(r for r in comparison['stock_lines'] if (r['warehouse'],r['product'])==('W1','P08'))
        self.assertEqual(p08['baseline_demand'],[12]*7)
        self.assertEqual(p08['forecast_demand'],[5,5,5,5,30,25,5])
        self.assertTrue(all(len(rows)==7 for rows in self.evidence['predictions'].values()))
        for balance in predicted.balances:
            for row in balance.rows:
                self.assertEqual(row.demand,row.served+row.missed)
                self.assertEqual(row.opening+row.arriving-row.served,row.closing)
