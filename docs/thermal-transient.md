# Thermal transient baseline

A single perfectly mixed inventory with fixed thermal capacity C (J/K) obeys
C dT/dt = m cp (Tin - T) + Q. Inputs are held constant per step.
For positive flow, the time constant is C/(m cp), and the equilibrium
temperature is Tin + Q/(m cp). At zero flow the temperature changes linearly
with Q/C. The implementation uses expm1 to avoid cancellation for short steps.

Example: C=1000 J/K, m=1 kg/s, cp=100 J/(kg K), Tin=20 °C,
initial T=40 °C and Q=0 W. After 10 seconds the analytical temperature
is 20+20/e °C (approximately 27.36 °C).

Run: python -m unittest discover -s tests -p test_transient.py -v

This is a synthetic lumped model, not a two-stream exchanger or validated
plant model. It omits spatial gradients, phase changes, variable properties,
and sensor dynamics. It is a foundation for later fault injection and
detection-delay benchmarks; it does not yet diagnose faults.
