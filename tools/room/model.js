"use strict";
const PlantRoomModel = (() => {
  const cp = 4180;
  const modes = {
    "HX-11": { flow: 0.96, ua: 4180, bias: 0, dp: 22 },
    "HX-12": { flow: 2, ua: 2174, bias: 0, dp: 31.5 },
    "HX-13": { flow: 2, ua: 4180, bias: 6.2, dp: 22 },
  };
  const hold = x => Math.round(x * 100) / 100;
  function equilibrium(flow, ua) {
    const hot = 2 * cp, cold = flow * cp;
    const cmin = Math.min(hot, cold), cr = cmin / Math.max(hot, cold), ntu = ua / cmin;
    const e = Math.exp(-ntu * (1 - cr));
    const eff = Math.abs(1 - cr) < 1e-9 ? ntu / (1 + ntu) : (1 - e) / (1 - cr * e);
    const q = eff * cmin * 60;
    return { hot: 80 - q / hot, cold: 20 + q / cold, duty: q / 1000 };
  }
  function create(id = "HX-11") {
    if (!Object.hasOwn(modes, id)) throw new Error("Unknown shift");
    const m = modes[id];
    const initial = equilibrium(m.flow, m.ua);
    return { id, t:0, mode:"normal", flow:m.flow, temp:initial.hot, aim:initial.hot, 
      bias:m.bias, pressure:m.dp, ua:m.ua, initial:initial.hot + m.bias,
      samples:[], records:[], testAt:null, finished:false };
  }
  function setTest(s, on) {
    if (s.finished || (on && s.mode === "test") || (!on && s.mode === "normal")) return;
    s.mode = on ? "test" : "normal";
    if (on) s.testAt = s.t;
  }
  function step(s, dt = .2) {
    if (s.finished) return;
    s.t += dt;
    const targetFlow = s.mode === "test" ? 2.45 : modes[s.id].flow;
    s.flow += (targetFlow - s.flow) * (1 - Math.exp(-dt / 1.1));
    const target = equilibrium(s.flow, s.ua);
    s.aim = target.hot;
    s.temp += (target.hot - s.temp) * (1 - Math.exp(-dt / 2.4));
    s.samples.push({ t:s.t, indicated:s.temp+s.bias });
    if (s.samples.length > 100) s.samples.shift();
  }
  function record(s, at) {
    if (s.finished) return null;
    const r = { at,t:hold(s.t), m:s.mode, outlet:hold(s.temp+s.bias) };
    if (at === "pompa") r.flow = hold(s.flow);
    if (at === "exchanger") { r.ref=hold(s.temp);r.dp=s.pressure; }
    s.records.push(r);
    return r;
  }
  function review(s) {
    const ref = s.records.filter(r=>r.at==="exchanger");
    const baseline = s.records.find(r=>r.at==="pompa"&&r.m==="normal"&&(s.testAt===null || r.t<=s.testAt));
    const test = s.records.find(r=>r.at==="pompa"&&r.m==="test"&&r.t-(s.testAt??Infinity)>=5);
    const drift = ref.some(r=>r.outlet-r.ref>2);
    const useful = ref.length + (baseline ? 1 : 0);
    const result = drift ? "Sensor panel dan referensi berbeda. Penurunan tren panel saja nggak membuktikan kondisi alat pulih."
      : baseline && test && baseline.flow<1.5 && baseline.outlet-test.outlet>2.5 ? "Aliran awal rendah. Saat aliran uji naik, suhu outlet turun. Data mendukung gangguan aliran."
      : ref.some(r=>r.dp>28) && test ? "Beda tekanan tinggi meski aliran uji tersedia. Fouling masuk akal dalam kasus ini; jangan nyatakan penyebab pasti dari satu angka."
      : "Catatanmu belum memisahkan gangguan alat dari pengukuran. Bandingkan data awal, data setelah respons stabil, dan sensor pembanding.";
    return {result,useful};
  }
  return { create, equilibrium, step, setTest, record, review };
})();
if (typeof module!=="undefined") module.exports=PlantRoomModel;
