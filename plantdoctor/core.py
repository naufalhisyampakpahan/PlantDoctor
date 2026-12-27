"""Steady-state heat exchanger energy balance; SI units throughout."""
from dataclasses import dataclass
from math import isfinite

@dataclass(frozen=True)
class Reading:
    hot_flow: float
    cold_flow: float
    hot_in: float
    hot_out: float
    cold_in: float
    cold_out: float

def diagnose(r: Reading, cp_hot: float = 4180, cp_cold: float = 4180,
             threshold: float = 0.05, min_duty: float = 1000) -> dict:
    """Compare duties in watts; flags inconsistency, not a proven root cause.

    Raise ValueError for invalid inputs or non-finite computed heat duties.
    Finite reversed or low duties return an out-of-scope result.
    """
    if not all(isfinite(v) for v in (*vars(r).values(), cp_hot, cp_cold, threshold, min_duty)):
        raise ValueError('Inputs must be finite')
    if min(r.hot_flow, r.cold_flow, cp_hot, cp_cold, min_duty) <= 0 or not 0 < threshold < 1:
        raise ValueError('Invalid flow, heat capacity, threshold or minimum duty')
    hot = r.hot_flow * cp_hot * (r.hot_in - r.hot_out)
    cold = r.cold_flow * cp_cold * (r.cold_out - r.cold_in)
    if not isfinite(hot) or not isfinite(cold):
        raise ValueError('Derived heat duties must be finite')
    # Positive flow and cp make the temperature differences the authoritative
    # duty direction, even when a very small negative product rounds to -0.0.
    if r.hot_in < r.hot_out or r.cold_out < r.cold_in or max(hot, cold) < min_duty:
        return {'status': 'out_of_scope', 'hot_duty_w': hot, 'cold_duty_w': cold,
                'relative_residual': None, 'hypotheses': []}
    residual = (hot - cold) / max(hot, cold)
    flagged = abs(residual) > threshold
    return {'status': 'imbalance' if flagged else 'consistent',
            'hot_duty_w': hot, 'cold_duty_w': cold, 'relative_residual': residual,
            'hypotheses': ['sensor or flow measurement bias', 'unmodeled heat exchange with surroundings',
                           'transient operation or invalid heat capacity assumption'] if flagged else []}
