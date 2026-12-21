// Plot coordinates use simulator seconds and a fixed Celsius scale.
export const WINDOW_SECONDS = 20;
export const TEMP_MIN = 56;
export const TEMP_MAX = 72;

export const temperatureY = celsius => (TEMP_MAX - celsius) / (TEMP_MAX - TEMP_MIN);

export function trendData(state) {
 const end = Math.max(WINDOW_SECONDS, state.t);
 const start = end - WINDOW_SECONDS;
 const project = (t, celsius) => ({
  x: (t - start) / WINDOW_SECONDS,
  y: temperatureY(celsius)
 });
 const points = state.history.filter(({t}) => t >= start && t <= state.t)
  .map(({t,v}) => project(t,v));
 const reading = state.sample;
 const probe = reading && reading.t >= start && reading.t <= state.t
  ? project(reading.t,reading.actual) : null;
 const latest = state.lastAction;
 const action = latest && latest.t >= start && latest.t <= state.t
  ? project(latest.t,latest.before) : null;
 return {start,end,points,probe,action};
}
