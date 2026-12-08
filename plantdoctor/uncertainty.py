"""Screen HX balance residuals with independent standard measurement uncertainty."""
from dataclasses import dataclass
from math import hypot, isfinite

from .core import Reading, diagnose


@dataclass(frozen=True)
class MeasurementUncertainty:
    """One-standard-deviation uncertainties in the same units as Reading."""
    hot_flow: float
    cold_flow: float
    hot_in: float
    hot_out: float
    cold_in: float
    cold_out: float


def screen_with_uncertainty(
    r: Reading,
    u: MeasurementUncertainty,
    *,
    cp_hot: float = 4180,
    cp_cold: float = 4180,
    threshold: float = 0.05,
    min_duty: float = 1000,
    k: float = 2.0,
) -> dict:
    """Linearized, non-calibrated screening interval; no cause or safety verdict."""
    if not all(isfinite(v) and v >= 0 for v in vars(u).values()):
        raise ValueError("Standard uncertainties must be finite and nonnegative")
    if not isfinite(k) or k <= 0:
        raise ValueError("Expansion factor k must be finite and positive")
    base = diagnose(r, cp_hot, cp_cold, threshold, min_duty)
    h, c = base["hot_duty_w"], base["cold_duty_w"]
    if not all(isfinite(v) for v in (h, c)):
        raise ValueError("Computed duties must be finite")
    uh = hypot(cp_hot * (r.hot_in - r.hot_out) * u.hot_flow,
               cp_hot * r.hot_flow * u.hot_in, cp_hot * r.hot_flow * u.hot_out)
    uc = hypot(cp_cold * (r.cold_out - r.cold_in) * u.cold_flow,
               cp_cold * r.cold_flow * u.cold_in, cp_cold * r.cold_flow * u.cold_out)
    flow_h, flow_c, duty_h, duty_c = k * u.hot_flow, k * u.cold_flow, k * uh, k * uc
    if not all(isfinite(v) for v in (flow_h, flow_c, duty_h, duty_c)):
        raise ValueError("Expanded flow and duty uncertainties must be finite")
    outcome = {
        "status": base["status"],
        "hot_duty_w": h,
        "cold_duty_w": c,
        "hot_duty_standard_uncertainty_w": uh,
        "cold_duty_standard_uncertainty_w": uc,
        "relative_residual": base["relative_residual"],
        "residual_standard_uncertainty": None,
        "screening_interval": None,
        "expansion_factor": k,
    }
    if base["status"] == "out_of_scope":
        return outcome

    # Screen marginal lower bounds, not a joint coverage region. Positive
    # flow is a separate condition: at zero delta-T it contributes no duty
    # uncertainty but the point model still requires it.
    h_lower, c_lower = h - duty_h, c - duty_c
    if (
        r.hot_flow <= flow_h or r.cold_flow <= flow_c
        or min(h_lower, c_lower) < 0 or max(h_lower, c_lower) < min_duty
    ):
        outcome["status"] = "insufficient_evidence"
        return outcome

    scale = max(h, c)
    if h >= c:
        ur = hypot((c / scale) * (uh / scale), uc / scale)
    else:
        ur = hypot(uh / scale, (h / scale) * (uc / scale))
    residual = base["relative_residual"]
    lower, upper = residual - k * ur, residual + k * ur
    if not all(isfinite(v) for v in (lower, upper)):
        raise ValueError("Computed residual interval must be finite")
    if lower > threshold or upper < -threshold:
        status = "imbalance"
    elif lower >= -threshold and upper <= threshold:
        status = "consistent"
    else:
        status = "insufficient_evidence"
    return {**outcome, "status": status, "residual_standard_uncertainty": ur,
            "screening_interval": [lower, upper]}
