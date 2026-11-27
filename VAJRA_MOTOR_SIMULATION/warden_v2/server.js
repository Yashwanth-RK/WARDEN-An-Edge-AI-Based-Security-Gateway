// WARDEN Dashboard Server v2  (DHT11 + vibration + stepper)
// Live:  set SENDER_PORT=COM9 & set RECEIVER_PORT=COM5 & set MOTOR_PORT=COM7 & set INTRUDER_PORT=COM8 & node server.js
// Demo:  node server.js   (no hardware needed)
const http = require('http'), fs = require('fs'), path = require('path');
const clients = new Set(), sd = {}, rx = {}, ports = {};
// ---- CSV recording (kept in memory on the server, so a browser refresh loses nothing) ----
const MAX_ROWS = 100000;
const sensorRows = [], idsRows = [], stat = { seen: 0, ok: 0, flagged: 0 };
const stamp = () => { const d = new Date(); return [d.toLocaleString('sv-SE'), d.getTime()]; };   // local "YYYY-MM-DD HH:MM:SS", epoch ms
const keep = (arr, row) => { arr.push(row); if (arr.length > MAX_ROWS) arr.shift(); };
function record(o) {
  const [tl, ms] = stamp();
  if (o.t === 'sender') keep(sensorRows, [tl, ms, 'SENDER_TX', o.n, 'SENT', o.temp, o.hum, o.vib, '', '', '', '']);
  else if (o.t === 'rx') keep(sensorRows, [tl, ms, 'RECEIVER_RX', o.n, o.src, o.temp, o.hum, o.vib, ...(o.pdm ? [(o.pdm.risk * 100).toFixed(1), (o.pdm.avg * 100).toFixed(1), o.pdm.status, o.pdm.rf.cls] : ['', '', '', ''])]);
  else if (o.t === 'rxraw') stat.seen++;
  if (o.t === 'rx' && o.src !== 'MITM') stat.ok++;
  if (o.t === 'alert') { stat.flagged++; keep(idsRows, [tl, ms, 'ALERT', o.n, o.kind, o.reason, stat.seen, stat.ok, stat.flagged]); }
  else if (o.t === 'cutoff') keep(idsRows, [tl, ms, 'CUTOFF', '', '', 'Link cut, sender + stepper halted', stat.seen, stat.ok, stat.flagged]);
  else if (o.t === 'resume') keep(idsRows, [tl, ms, 'RESUME', 0, '', 'Link resumed, IDS re-armed', stat.seen, stat.ok, stat.flagged]);
}
const csvCell = v => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const toCsv = (head, rows) => '\ufeff' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';   // BOM so Excel reads UTF-8
const SENSOR_HEAD = ['time_local', 'epoch_ms', 'stream', 'packet_no', 'source', 'temperature_C', 'humidity_pct', 'vibration_adc', 'fault_risk_pct', 'fault_risk_avg5_pct', 'maintenance_status', 'rf_class'];
const IDS_HEAD = ['time_local', 'epoch_ms', 'event', 'alert_count', 'attack_type', 'reason', 'packets_seen', 'packets_accepted', 'packets_flagged'];

// classify an IDS alert reason (text printed by RECEIVER.ino) into an attack type
function classify(r) {
  r = String(r || '').toLowerCase();
  if (/replay/.test(r)) return 'Replay attack';
  if (/flood/.test(r)) return 'Packet flooding (DoS)';
  if (/timeout/.test(r)) return 'Packet drop / jamming (DoS)';
  if (/mitm|unknown packet source/.test(r)) return 'MITM: forged packet injection';
  if (/malformed|invalid|overflow|parsing/.test(r)) return 'Malformed packet injection';
  if (/temperature|humidity|sensor value/.test(r)) return 'False sensor data injection';
  if (/authentication|nonce/.test(r)) return 'Tampering: AES-GCM integrity failure';
  return 'Unknown anomaly';
}
// ---- predictive maintenance (random forests exported from the .pkl files, see model/) ----
let PDM = null; try { PDM = require('./model/predict.js'); console.log('predictive-maintenance models loaded'); } catch (e) { console.error('PdM models not loaded:', e.message); }
const PDM_CFG = { watch: 0.25, alert: 0.5, avgN: 5 };   // status uses the average fault risk of the last 5 verified readings
const pdmHist = []; let lastPdm = null;
function pdmRun(o) {                                      // called only for authenticated, non-MITM readings
  if (!PDM) return null;
  const rpm = mot.run ? RPM : 0, inp = { temperature: o.temp, humidity: o.hum, vibration: o.vib, RPM: rpm };
  const a = PDM.predict(PDM.robust, inp), b = PDM.predict(PDM.rf, inp); if (!a || !b) return null;
  const risk = a.p[a.classes.indexOf(1)];
  pdmHist.push(risk); if (pdmHist.length > PDM_CFG.avgN) pdmHist.shift();
  const avg = pdmHist.reduce((x, y) => x + y, 0) / pdmHist.length;
  return lastPdm = { risk, avg, status: avg >= PDM_CFG.alert ? 'MAINTENANCE' : avg >= PDM_CFG.watch ? 'WATCH' : 'HEALTHY', rpm,
    rf: { cls: b.cls, p: Object.fromEntries(b.classes.map((c, i) => [c, b.p[i]])) } };
}
const ids = { cut: false, alerts: 0, kinds: [] };          // server-side IDS state, replayed to every dashboard that connects
const emit = o => {
  if (o.t === 'cutoff') { if (ids.cut) return; ids.cut = true; }                                   // receiver, sender and UNO may all report the same cutoff
  else if (o.t === 'resume') { if (!ids.cut && !ids.alerts) return; ids.cut = false; ids.alerts = 0; ids.kinds = []; }
  else if (o.t === 'alert') { o.kind = classify(o.reason); ids.alerts = o.n || ids.alerts + 1; if (!ids.kinds.includes(o.kind)) ids.kinds.push(o.kind); }
  if (o.t === 'rx' && o.src !== 'MITM') o.pdm = pdmRun(o); record(o); const m = `data:${JSON.stringify(o)}\n\n`; for (const c of clients) if (!c.destroyed && c.writable) c.write(m); };
const num = l => parseFloat(l.split(':')[1]);

// ---- stepper state (UNO prints only events, so state is tracked here) ----
// RPM is read live from the motor Arduino (line like "[MOTOR] RPM: 30.0"). Until the first reading arrives,
// fall back to MOTOR_RPM (env) or a value computed from STEP_US / STEPS_REV (env) -- set these to match your .ino.
const STEP_US = +process.env.STEP_US || 800, STEPS_REV = +process.env.STEPS_REV || 200;
let RPM = +process.env.MOTOR_RPM || (STEP_US ? +(60 / (2 * STEP_US * 1e-6 * STEPS_REV)).toFixed(1) : 30);
const mot = { run: true, dir: 1, tog: 0 };
const motorEvt = () => emit({ t: 'motor', run: mot.run, dir: mot.dir, tog: mot.tog, rpm: mot.run ? RPM : 0 });

const parsers = {
  sender(l) {                                   // SENDER.ino serial output
    if (l.startsWith('Packet #:')) sd.n = +l.split(':')[1];
    else if (l.startsWith('Temperature:')) sd.temp = num(l);
    else if (l.startsWith('Humidity:')) sd.hum = num(l);
    else if (l.startsWith('Vibration ADC:')) emit({ t: 'sender', n: sd.n, temp: sd.temp, hum: sd.hum, vib: num(l) });
    else if (l.startsWith('[HALT]')) { emit({ t: 'cutoff', via: 'sender' }); emit({ t: 'halt', v: true }); }
    else if (l.startsWith('[RESUME]')) { emit({ t: 'resume', via: 'sender' }); emit({ t: 'halt', v: false }); }
    else if (l.startsWith('[ERROR]')) emit({ t: 'log', src: 'SND', line: l });
  },
  receiver(l) {                                 // RECEIVER.ino serial output
    if (l.startsWith('[PACKET RECEIVED]')) emit({ t: 'rxraw' });
    else if (l.startsWith('Source:')) rx.src = l.split(':')[1].trim();
    else if (l.startsWith('Counter:')) rx.n = +l.split(':')[1];
    else if (l.startsWith('Temperature:')) rx.temp = num(l);
    else if (l.startsWith('Humidity:')) rx.hum = num(l);
    else if (l.startsWith('Vibration ADC:')) emit({ t: 'rx', src: rx.src, n: rx.n, temp: rx.temp, hum: rx.hum, vib: num(l) });
    else if (l.startsWith('Reason:')) rx.reason = l.slice(7).trim();
    else if (l.startsWith('Alert count:')) emit({ t: 'alert', n: +l.split(':')[1], reason: rx.reason });
    else if (l.includes('IDS CUTOFF ACTIVATED')) emit({ t: 'cutoff' });
    else if (l.includes('RESUME COMMAND SENT')) emit({ t: 'resume' });
  },
  motor(l) {                                    // arduino_motor.ino serial output
    const m = /rpm\s*[:=]\s*([\d.]+)/i.exec(l);   // e.g. "[MOTOR] RPM: 30.0"
    if (m && +m[1] > 0 && +m[1] !== RPM) { RPM = +m[1]; motorEvt(); }
    if (l.includes('[MOTOR] Direction toggled')) { mot.dir *= -1; mot.tog++; motorEvt(); }
    else if (l.startsWith('[HALT]')) { mot.run = false; motorEvt(); emit({ t: 'cutoff', via: 'motor' }); }
    else if (l.startsWith('[RESUME]')) { mot.run = true; motorEvt(); emit({ t: 'resume', via: 'motor' }); }
    else if (l.includes('MOTOR CONTROLLER READY')) { mot.run = true; motorEvt(); }
  },
  intruder(l) { if (l.startsWith('[')) emit({ t: 'log', src: 'INT', line: l }); }
};

const cfg = { sender: process.env.SENDER_PORT, receiver: process.env.RECEIVER_PORT, motor: process.env.MOTOR_PORT, intruder: process.env.INTRUDER_PORT };
const DEMO = !Object.values(cfg).some(Boolean);
const portState = {};
if (!DEMO) {
  const { SerialPort, ReadlineParser } = require('serialport');
  for (const [role, p] of Object.entries(cfg)) {
    if (!p) continue;
    const s = new SerialPort({ path: p, baudRate: 115200, autoOpen: false });
    s.pipe(new ReadlineParser({ delimiter: '\n' })).on('data', d => { const l = d.trim(); if (l) { try { parsers[role](l); } catch (e) { console.error(`[${role}] parse error:`, e.message); } } });
    const say = m => { console.error(`[${role}] ${m}`); emit({ t: 'log', src: 'SRV', line: `${role.toUpperCase()} ${p}: ${m}` }); };
    const tryOpen = () => s.open(err => {
      if (err) { portState[role] = 'ERROR: ' + err.message; say('cannot open (' + err.message + '), is a Serial Monitor open? retrying in 3 s'); setTimeout(tryOpen, 3000); }
      else { portState[role] = 'open'; console.log(`${role} <- ${p}`); emit({ t: 'log', src: 'SRV', line: `${role.toUpperCase()} ${p} connected` }); }
    });
    s.on('error', e => say(e.message));
    s.on('close', () => { if (portState[role] === 'open') { portState[role] = 'closed'; say('port closed, retrying'); setTimeout(tryOpen, 3000); } });
    ports[role] = s; tryOpen();
  }
}

// ---- demo simulator ----
let dn = 0, dAlerts = 0, dCut = false, dMode = 'n';
if (DEMO) {
  setInterval(() => {
    if (dCut) return;
    const temp = +(27 + Math.random() * 2).toFixed(1), hum = +(55 + Math.random() * 5).toFixed(1);
    const vib = Math.round(300 + Math.random() * 500 + (Math.random() < .1 ? 1500 : 0)); dn++;
    emit({ t: 'sender', n: dn, temp, hum, vib });
    setTimeout(() => { emit({ t: 'rxraw' }); emit({ t: 'rx', src: 'SENT', n: dn, temp, hum, vib }); }, 700);
  }, 2000);
  setInterval(() => { if (mot.run && !dCut) { mot.dir *= -1; mot.tog++; motorEvt(); } }, 320);
}
function demoAlert(reason, src = 'MITM', temp = 85, hum = 5, vib = 4095) {
  if (dCut) return; dAlerts++;
  emit({ t: 'rxraw' }); emit({ t: 'rx', src, n: dAlerts, temp, hum, vib });
  emit({ t: 'alert', n: dAlerts, reason });
  if (dAlerts >= 2) cut(true);
}
function cut(on) {
  dCut = on; mot.run = !on; motorEvt();
  if (on) { emit({ t: 'cutoff' }); emit({ t: 'halt', v: true }); }
  else { dAlerts = 0; emit({ t: 'resume' }); emit({ t: 'halt', v: false }); }
}
const ATTACKS = { f: 'Sensor value anomaly', r: 'Sender packet replay detected', b: 'Packet flooding detected', d: 'Sensor communication timeout' };

// ---- HTTP ----
const body = (req, cb) => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { cb(JSON.parse(b || '{}')); } catch { cb(null); } }); };
const server = http.createServer((req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' });
    res.flushHeaders(); if (res.socket) res.socket.setNoDelay(true);
    res.write(`data:${JSON.stringify({ t: 'hello', demo: DEMO, rpm: RPM, ports: Object.keys(ports), portState, cut: ids.cut, alerts: ids.alerts, kinds: ids.kinds, pdm: lastPdm })}\n\n`);
    clients.add(res); motorEvt();
    req.on('close', () => clients.delete(res)); return;
  }
  const url0 = req.url.split('?')[0];
  if (url0 === '/api/sensors.csv' || url0 === '/api/ids.csv') {
    const sens = url0 === '/api/sensors.csv', t = new Date().toLocaleString('sv-SE').replace(/[: ]/g, '-');
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="vajra_${sens ? 'sensor_data' : 'ids_events'}_${t}.csv"`, 'Cache-Control': 'no-store' });
    return res.end(sens ? toCsv(SENSOR_HEAD, sensorRows) : toCsv(IDS_HEAD, idsRows));
  }
  if (url0 === '/api/counts') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ sensors: sensorRows.length, ids: idsRows.length })); }
  if (req.method === 'POST' && req.url === '/api/cutoff') return body(req, d => {
    if (!d) { res.writeHead(400); return res.end('bad json'); }
    if (DEMO) cut(!!d.on);
    else if (ports.receiver && ports.receiver.isOpen) ports.receiver.write(d.on ? 'H\n' : 'R\n');   // RECEIVER.ino reads H / R on USB serial
    else { res.writeHead(503); return res.end('RECEIVER_PORT is not set or not open - the cutoff command cannot reach the receiver'); }
    res.end('ok');
  });
  if (req.method === 'POST' && req.url === '/api/attack') return body(req, d => {     // intruder modes: n f b d r
    const m = d && d.mode;
    if (!'nfbdr'.includes(m || '?')) { res.writeHead(400); return res.end('bad mode'); }
    if (DEMO) { dMode = m; if (ATTACKS[m]) demoAlert(ATTACKS[m], m === 'r' ? 'SENT' : 'MITM'); else emit({ t: 'log', src: 'INT', line: '[MODE] n' }); }
    else if (ports.intruder && ports.intruder.isOpen) ports.intruder.write(m);
    else { res.writeHead(503); return res.end('INTRUDER_PORT is not set or not open'); }
    res.end('ok');
  });
  const f = req.url.split('?')[0].replace(/\.\./g, '');
  fs.readFile(path.join(__dirname, 'public', f === '/' ? 'index.html' : f), (e, data) => {
    if (e) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html', 'Cache-Control': 'no-cache' }); res.end(data);
  });
});
setInterval(() => { for (const c of clients) if (!c.destroyed && c.writable) c.write(': hb\n\n'); }, 10000);
server.listen(3000, () => console.log(`WARDEN dashboard  http://localhost:3000   mode: ${DEMO ? 'DEMO' : 'LIVE SERIAL'}`));
