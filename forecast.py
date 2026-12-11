"""Local demand regression and chronological backtesting; standard library only."""
from collections import defaultdict
from datetime import timedelta
from decimal import Decimal, ROUND_CEILING
from math import fsum
from statistics import mean, median, variance

from sheets import InputError


METHODS = ('historical-average', 'seasonal-naive', 'ridge-regression', 'adaptive-seasonal-regression')
FEATURES = ('intercept', 'weekday_mean_minus_mean', 'last_same_weekday_minus_weekday_mean',
            'recent_7_mean_minus_mean', 'last_observation_minus_mean')
HORIZON = 7
FOLDS = 3
MIN_HISTORY = 28
RIDGE_PENALTY = 32.0  # fixed before holdout evaluation; no test-set tuning
ADAPTIVE_CONFIGS = tuple((center, strength) for center in ('mean', 'median') for strength in (0.25, 1.0, 4.0))


def historical_series(records, cutoff, keys):
    """Return chronological observations strictly before the scenario start."""
    grouped = defaultdict(dict)
    for record in records:
        if record.date < cutoff:
            key = record.warehouse, record.product
            if record.date in grouped[key]:
                raise InputError(f'Duplicate historical observation for {key} on {record.date}')
            grouped[key][record.date] = record.units
    if set(grouped) != set(keys):
        raise InputError('Historical demand is missing a warehouse-product series')
    dates = sorted({when for entries in grouped.values() for when in entries})
    if len(dates) < MIN_HISTORY + HORIZON * (FOLDS + 1):
        raise InputError('Insufficient history for the required chronological evaluation')
    if any(b - a != timedelta(days=1) for a, b in zip(dates, dates[1:])):
        raise InputError('Historical demand has missing dates; do not silently zero-fill')
    if any(set(entries) != set(dates) for entries in grouped.values()):
        raise InputError('Historical warehouse-product series must share complete dates')
    return dates, {key: [grouped[key][d] for d in dates] for key in sorted(keys)}


def feature_row(dates, units, target):
    """Historical prefix only; target contributes its calendar weekday, never its units."""
    if not dates or len(dates) != len(units) or dates[-1] >= target:
        raise ValueError('Features must use only observations before the target date')
    average = mean(units)
    weekday_values = [value for when, value in zip(dates, units) if when.weekday() == target.weekday()]
    weekday = mean(weekday_values) if weekday_values else average
    seasonal = weekday_values[-1] if weekday_values else average
    return average, seasonal, (1.0, weekday - average, seasonal - weekday,
                               mean(units[-7:]) - average, units[-1] - average)


def solve_linear(matrix, rhs):
    """Small pivoted Gaussian elimination for the ridge normal equations."""
    rows = [list(row) + [value] for row, value in zip(matrix, rhs)]
    n = len(rows)
    for i in range(n):
        pivot = max(range(i, n), key=lambda r: abs(rows[r][i]))
        rows[i], rows[pivot] = rows[pivot], rows[i]
        scale = rows[i][i]
        if abs(scale) < 1e-12:
            raise ValueError('Singular regression system')
        rows[i] = [value / scale for value in rows[i]]
        for r in range(n):
            if r == i:
                continue
            factor = rows[r][i]
            rows[r] = [a - factor * b for a, b in zip(rows[r], rows[i])]
    return [row[-1] for row in rows]


def fit(dates, series):
    """Learn a pooled residual regression using strictly historical forecast origins.

    Target is demand minus its series-specific historical mean. Train on direct
    1–7 day examples; all seven targets share the same observed prefix. Pooling
    permits learning seasonal signal while regularizing noise in short series.
    """
    if len(dates) < MIN_HISTORY + HORIZON:
        raise InputError('Not enough training history')
    n = len(FEATURES)
    gram = [[0.0] * n for _ in range(n)]
    rhs = [0.0] * n
    examples = 0
    for units in series.values():
        for origin in range(MIN_HISTORY, len(dates) - HORIZON + 1):
            past_dates, past_units = dates[:origin], units[:origin]
            for index in range(origin, origin + HORIZON):
                average, _, features = feature_row(past_dates, past_units, dates[index])
                target = units[index] - average
                for i, xi in enumerate(features):
                    rhs[i] += xi * target
                    for j, xj in enumerate(features):
                        gram[i][j] += xi * xj
                examples += 1
    for i in range(1, n):
        gram[i][i] += RIDGE_PENALTY  # intercept not penalized
    return {'coefficients': solve_linear(gram, rhs), 'training_examples': examples,
            'train_start': dates[0].isoformat(), 'train_end': dates[-1].isoformat(),
            'training_records': len(dates) * len(series)}


def fit_seasonal_series(dates, units, center, penalty):
    """Fit seven weekday effects, regularized toward the series level.

    Estimate the signal/noise ratio from repeated weekday observations only.
    A median center makes the model robust to occasional demand spikes.
    """
    groups = [[v for d, v in zip(dates, units) if d.weekday() == weekday] for weekday in range(7)]
    means = [mean(g) for g in groups]
    noise = fsum((v - avg) ** 2 for g, avg in zip(groups, means) for v in g) / (len(dates) - 7)
    sampling_noise = noise * 7 / len(dates)
    signal = max(0, variance(means) - sampling_noise)
    weight = signal / (signal + penalty * sampling_noise) if signal else 0.0
    statistic = median if center == 'median' else mean
    level = statistic(units)
    effects = [weight * (statistic(g) - level) for g in groups]
    return {'level': level, 'weekday_effects': effects, 'seasonal_weight': weight,
            'within_weekday_noise': noise, 'between_weekday_signal': signal}


def fit_adaptive(dates, series):
    """Nested chronological tuning; only dates inside the outer training prefix."""
    # On short supported training prefixes use as many complete inner weeks as possible.
    inner_count = min(FOLDS, (len(dates) - MIN_HISTORY) // HORIZON)
    if inner_count < 1:
        raise InputError('Insufficient history for nested forecast tuning')
    origins = list(range(len(dates) - inner_count * HORIZON, len(dates), HORIZON))
    scores = []
    for center, penalty in ADAPTIVE_CONFIGS:
        pairs = []
        for origin in origins:
            for units in series.values():
                fitted = fit_seasonal_series(dates[:origin], units[:origin], center, penalty)
                pairs.extend((units[i], max(0.0, fitted['level'] + fitted['weekday_effects'][dates[i].weekday()]))
                             for i in range(origin, origin + HORIZON))
        scores.append({'center': center, 'penalty': penalty, **metrics(pairs)})
    best = min(scores, key=lambda row: row['mae'])
    return {'center': best['center'], 'penalty': best['penalty'], 'inner_scores': scores,
            'inner_windows': [{'train_start': dates[0].isoformat(), 'train_end': dates[o-1].isoformat(),
                               'evaluation_start': dates[o].isoformat(), 'evaluation_end': dates[o+HORIZON-1].isoformat()} for o in origins],
            'series_coefficients': {f'{key[0]}/{key[1]}': fit_seasonal_series(dates, units, best['center'], best['penalty'])
                                    for key, units in series.items()}}


def fit_models(dates, series):
    model = fit(dates, series)
    model['adaptive'] = fit_adaptive(dates, series)
    return model


def predict(method, model, dates, units, target, key=None):
    if method == 'adaptive-seasonal-regression':
        if not dates or dates[-1] >= target:
            raise ValueError('Prediction must be after the last observed date')
        coefficients = model['adaptive']['series_coefficients'][f'{key[0]}/{key[1]}']
        return max(0.0, coefficients['level'] + coefficients['weekday_effects'][target.weekday()])
    average, seasonal, features = feature_row(dates, units, target)
    if method == 'historical-average':
        return float(average)
    if method == 'seasonal-naive':
        return float(seasonal)
    if method != 'ridge-regression':
        raise ValueError(f'Unknown forecast method {method}')
    return max(0.0, average + fsum(a * b for a, b in zip(model['coefficients'], features)))


def metrics(pairs):
    """Unrounded forecasts for fair MAE/WAPE comparison; no zero-denominator WAPE."""
    pairs = list(pairs)
    error = fsum(abs(actual - predicted) for actual, predicted in pairs)
    denominator = fsum(abs(actual) for actual, _ in pairs)
    return {'samples': len(pairs), 'mae': error / len(pairs) if pairs else None,
            'wape': 100 * error / denominator if denominator else None}


def evaluate(dates, series):
    folds, all_pairs = [], {method: [] for method in METHODS}
    holdouts = []
    per_series = {key: {method: [] for method in METHODS} for key in series}
    for origin in range(len(dates) - FOLDS * HORIZON, len(dates), HORIZON):
        train_dates = dates[:origin]
        train_series = {key: units[:origin] for key, units in series.items()}
        model = fit_models(train_dates, train_series)
        pairs = {method: [] for method in METHODS}
        for key, units in series.items():
            for index in range(origin, origin + HORIZON):
                observation = {'warehouse': key[0], 'product': key[1], 'date': dates[index].isoformat(),
                               'origin': dates[origin].isoformat(), 'actual_units': units[index], 'predictions': {}}
                for method in METHODS:
                    prediction = predict(method, model, train_dates, train_series[key], dates[index], key)
                    observation['predictions'][method] = prediction
                    pair = units[index], prediction
                    pairs[method].append(pair)
                    per_series[key][method].append(pair)
                holdouts.append(observation)
        for method in METHODS:
            all_pairs[method].extend(pairs[method])
        folds.append({'training': model, 'evaluation_start': dates[origin].isoformat(),
                      'evaluation_end': dates[origin + HORIZON - 1].isoformat(),
                      'metrics': {method: metrics(pairs[method]) for method in METHODS}})
    aggregate = {method: metrics(all_pairs[method]) for method in METHODS}
    selected = min(METHODS, key=lambda method: (aggregate[method]['mae'], METHODS.index(method)))
    return {'protocol': 'Three expanding-origin seven-day holdouts; adaptive settings selected only by nested chronological windows within each outer training prefix. Previous outer dates are reused for retrospective comparison, not a fresh independent test.',
            'folds': folds, 'aggregate': aggregate, 'selected': selected, 'holdout_predictions': holdouts,
            'per_series': {f'{key[0]}/{key[1]}': {method: metrics(values[method]) for method in METHODS}
                           for key, values in per_series.items()}}


class ForecastDemand:
    """Adapter for the inherited projection; prediction is never a confirmed sale."""
    def __init__(self, dates, series, model, method, scenario):
        self.dates = dates
        self.method = method
        self.predictions = {key: {scenario.start + timedelta(days=i): predict(method, model, dates, units, scenario.start + timedelta(days=i), key)
                                  for i in range(scenario.horizon)} for key, units in series.items()}

    def baseline(self, key):
        return Decimal(str(mean(self.predictions[key].values())))

    def estimate(self, key, when, percent):
        # The simulation needs whole grocery units; ceil after scenario adjustment.
        value = Decimal(str(self.predictions[key][when])) * (1 + percent / Decimal(100))
        # Avoid an extra unit caused solely by floating-point error near integers.
        value = value.quantize(Decimal('0.000000001'))
        return int(value.to_integral_value(rounding=ROUND_CEILING))


def train_workflow(network, scenario):
    keys = [(warehouse, product) for warehouse in network.warehouses for product in network.products]
    dates, series = historical_series(network.history, scenario.start, keys)
    evidence = evaluate(dates, series)
    final_model = fit_models(dates, series)
    evidence.update({'features': list(FEATURES), 'ridge_penalty': RIDGE_PENALTY,
                     'historical_records': len(dates) * len(series), 'history_days': len(dates),
                     'series_count': len(series), 'final_model': final_model,
                     'forecast_start': scenario.start.isoformat(),
                     'forecast_end': (scenario.start + timedelta(days=scenario.horizon - 1)).isoformat(),
                     'validated_horizon_days': HORIZON})
    demand = ForecastDemand(dates, series, final_model, evidence['selected'], scenario)
    evidence['predictions'] = {f'{key[0]}/{key[1]}': [{'date': when.isoformat(), 'predicted_units': value}
                                                    for when, value in values.items()]
                               for key, values in demand.predictions.items()}
    evidence['observations'] = {f'{key[0]}/{key[1]}': [{'date': when.isoformat(), 'actual_units': units[i]} for i, when in enumerate(dates)]
                                for key, units in series.items()}
    evidence['candidate_forecasts'] = {
        method: {f'{key[0]}/{key[1]}': [{'date': when.isoformat(), 'predicted_units': predict(method, final_model, dates, units, when, key)}
                                       for when in demand.predictions[key]] for key, units in series.items()}
        for method in METHODS}
    return demand, evidence
