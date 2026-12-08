"""Reproducible, synthetic counterflow exchanger episodes for teaching."""
from math import exp, log
from dataclasses import asdict
from .core import Reading, diagnose

CP = 4180.0
CLEAN_UA = 4180.0  # W/K; illustrative, not a plant calibration
FAULTS = ("fouling", "flow", "sensor", "unknown")


def temperatures(hot_flow, cold_flow, hot_in, cold_in, ua):
    """Constant-cp, single-phase counterflow effectiveness–NTU model."""
    ch, cc = hot_flow * CP, cold_flow * CP
    cmin, cmax = min(ch, cc), max(ch, cc)
    cr, ntu = cmin / cmax, ua / cmin
    if abs(1 - cr) < 1e-9:
        effectiveness = ntu / (1 + ntu)
    else:
        e = exp(-ntu * (1 - cr))
        effectiveness = (1 - e) / (1 - cr * e)
    q = effectiveness * cmin * (hot_in - cold_in)
    return hot_in - q / ch, cold_in + q / cc


def apparent_ua(reading):
    """Screening indicator; lose this estimate if the sides fail to close."""
    balance = diagnose(reading)
    if balance["status"] != "consistent":
        return None
    a, b = reading.hot_in - reading.cold_out, reading.hot_out - reading.cold_in
    if min(a, b) <= 0:
        return None
    lmtd = (a + b) / 2 if abs(a - b) < 1e-8 else (a - b) / log(a / b)
    return (balance["hot_duty_w"] + balance["cold_duty_w"]) / (2 * lmtd)


def build_case(fault):
    if fault not in FAULTS:
        raise ValueError("Unknown case")
    points = []
    for minute in range(0, 46, 3):
        drift = max(0, (minute - 9) / 36)
        hot_flow, cold_flow = 2.0, 2.0 - (1.04 * drift if fault == "flow" else 0.0)
        ua = CLEAN_UA * (1 - (0.48 * drift if fault in {"fouling", "unknown"} else 0))
        hot_in, cold_in = 80.0, 20.0
        true_hot, cold_out = temperatures(hot_flow, cold_flow, hot_in, cold_in, ua)
        hot_out = true_hot + (6.2 * drift if fault == "sensor" else 0)
        r = Reading(hot_flow, cold_flow, hot_in, hot_out, cold_in, cold_out)
        b = diagnose(r)
        estimate = apparent_ua(r)
        points.append({
            "minute": minute, "reading": asdict(r) if fault != "unknown" else {"hot_out": hot_out},
            "outlet": round(hot_out, 3),
            "reference": round(true_hot, 3) if fault != "unknown" else None,
            "flow": round(cold_flow, 4) if fault != "unknown" else None,
            "pressure": round(22 * (hot_flow / 2) ** 2 * (1 + (.43 * drift if fault == "fouling" else 0)), 3) if fault != "unknown" else None,
            "balance": round(100 * b["relative_residual"], 3) if fault != "unknown" else None,
            "ua_kw_per_k": round(estimate / 1000, 3) if estimate is not None and fault != "unknown" else None,
        })
    return points


def cases():
    # IDs do not reveal the synthetic fault in the UI.
    briefs = ["Penyimpangan pelan menjelang serah terima.", "Baca tren sebelum menyimpulkan.", "Operator melaporkan outlet lebih hangat.", "Bukti tambahan belum tentu lengkap."]
    return [{"id": f"HX-{101 + i}", "brief": briefs[i], "fault": fault, "points": build_case(fault)} for i, fault in enumerate(FAULTS)]
