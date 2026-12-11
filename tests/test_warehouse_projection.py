from datetime import date, timedelta
from pathlib import Path
from unittest import TestCase

from projection import order_delivery, project, receipt_index
from sheets import Order, Supplier, read_network, read_scenario


ROOT = Path(__file__).resolve().parents[1]


class ReceiptProjectionTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.network = read_network(ROOT / 'data')
        cls.scenario = read_scenario(ROOT / 'data/scenario.json', cls.network)

    def order(self, code, dispatch_day, *, supplier='S3', eta_day=None, status='planned', units=5):
        start = self.scenario.start
        return Order(code, 'W1', 'P06', supplier, units, start + timedelta(days=dispatch_day-1),
                     start + timedelta(days=eta_day-1) if eta_day is not None else None, status)

    def test_lead_weeks_are_calendar_weeks_and_provided_eta_takes_precedence(self):
        self.assertEqual(Supplier('X', 'Example', 1).lead_days, 7)
        self.assertEqual(self.network.suppliers['S6'].lead_days, 14)
        estimate = order_delivery(self.order('estimate', 1, supplier='S1'), self.network.suppliers['S1'], self.scenario)
        self.assertEqual((estimate.day, estimate.note), (8, 'After horizon'))
        self.assertIn('lead time', estimate.arrival_basis)
        explicit = order_delivery(self.order('explicit', 1, supplier='S1', eta_day=3), self.network.suppliers['S1'], self.scenario)
        self.assertEqual((explicit.day, explicit.note), (3, 'Due in window'))
        self.assertIn('Provided ETA', explicit.arrival_basis)

    def test_half_open_pause_holds_scheduled_only_preserving_in_transit(self):
        supplier = self.network.suppliers['S3']
        for dispatch_day in [1, 7]:
            for status in ['planned', 'scheduled']:
                result = order_delivery(self.order('held', dispatch_day, eta_day=dispatch_day+1, status=status), supplier, self.scenario)
                self.assertEqual(result.note, 'Dispatch held')
        for dispatch_day in [0, 8]:
            result = order_delivery(self.order('outside', dispatch_day, eta_day=dispatch_day+1), supplier, self.scenario)
            self.assertNotEqual(result.note, 'Dispatch held')
        transit = order_delivery(self.order('transit', 1, eta_day=2, status='in transit'), supplier, self.scenario)
        self.assertEqual((transit.day, transit.note), (2, 'Due in window'))
        other = order_delivery(self.order('other', 1, supplier='S1', eta_day=2), self.network.suppliers['S1'], self.scenario)
        self.assertEqual(other.note, 'Due in window')
        self.assertEqual(receipt_index([transit, other])['W1', 'P06', 2], 10)

    def test_before_start_and_after_horizon_do_not_add_receipts(self):
        supplier = self.network.suppliers['S3']
        before = order_delivery(self.order('before', -2, eta_day=0, status='in transit'), supplier, self.scenario)
        after = order_delivery(self.order('after', 0, eta_day=8, status='in transit'), supplier, self.scenario)
        self.assertEqual(before.note, 'Before start')
        self.assertEqual(after.note, 'After horizon')
        self.assertEqual(dict(receipt_index([before, after])), {})

    def test_fixture_in_transit_receipts_rescue_p07_and_week_leads_are_not_days(self):
        result = project(self.network, self.scenario)
        deliveries = {d.order.code: d for d in result.deliveries}
        self.assertEqual((deliveries['MP-478'].day, deliveries['MP-478'].note), (2, 'Due in window'))
        self.assertEqual((deliveries['MP-477'].day, deliveries['MP-477'].note), (3, 'Due in window'))
        self.assertEqual(deliveries['MP-482'].day, 15)
        self.assertEqual(deliveries['MP-486'].day, 18)
        self.assertEqual(deliveries['MP-489'].day, 19)
        self.assertEqual(deliveries['MP-481'].note, 'Dispatch held')
        p07 = next(b for b in result.balances if (b.warehouse, b.product) == ('W1', 'P07'))
        self.assertEqual(p07.rows[1].arriving, 100)
        self.assertEqual(p07.missed, 0)
        self.assertEqual(sum(b.arriving for b in result.balances), 215)
        for b in result.balances:
            for row in b.rows:
                self.assertEqual(row.opening + row.arriving - row.served, row.closing)
                self.assertEqual(row.demand, row.served + row.missed)
                self.assertGreaterEqual(row.closing, 0)
