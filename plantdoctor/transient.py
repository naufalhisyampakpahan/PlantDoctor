"""Exact zero-order-hold model of a well-mixed thermal inventory."""
from math import expm1, isfinite

def step(temperature, inlet, flow, cp, capacity, heat_w, dt):
    """Advance C*dT/dt = m*cp*(Tin-T) + Q over dt seconds.

    Temperatures in deg C, flow kg/s, cp J/(kg K), capacity J/K,
    heat W (signed). Constant inputs during each step.
    """
    if not all(isfinite(x) for x in (temperature, inlet, flow, cp, capacity, heat_w, dt)):
        raise ValueError("Inputs must be finite")
    if flow < 0 or cp <= 0 or capacity <= 0 or dt < 0:
        raise ValueError("Invalid flow, heat capacity or time")
    if dt == 0:
        return temperature
    conductance = flow * cp
    if not isfinite(conductance):
        raise ValueError("Non-finite conductance")
    rate = conductance / capacity
    if conductance == 0 or rate == 0:
        result = temperature + (heat_w / capacity) * dt
    else:
        weight = -expm1(-rate * dt)
        result = temperature + weight * (inlet - temperature) + (weight / rate) * (heat_w / capacity)
    if not isfinite(result):
        raise ValueError("Non-finite derived temperature")
    return result
