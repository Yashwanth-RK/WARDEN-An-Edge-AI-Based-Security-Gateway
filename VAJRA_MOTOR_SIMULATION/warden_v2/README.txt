WARDEN DASHBOARD v2  (DHT11 + vibration + stepper motor)
1) npm install                      (uses the same package.json / serialport as v1)
2) Demo, no hardware:  node server.js  -> http://localhost:3000
3) Live (close Arduino Serial Monitors first):
   (Dashboard has an Export data panel: Sensor data CSV + IDS events CSV)
   Windows:  set SENDER_PORT=COM9 & set RECEIVER_PORT=COM5 & set MOTOR_PORT=COM7 & set INTRUDER_PORT=COM8 & node server.js
   Linux/Mac: SENDER_PORT=/dev/ttyUSB0 RECEIVER_PORT=/dev/ttyUSB1 MOTOR_PORT=/dev/ttyACM0 INTRUDER_PORT=/dev/ttyUSB2 node server.js
   All four ports are optional; whichever you set goes live.
No firmware changes needed: RECEIVER.ino already accepts H / R over USB serial,
and the intruder already accepts n / f / b / d / r.

PREDICTIVE MAINTENANCE (model/)
- pdm_robust.json / spindle_rf.json are the two .pkl random forests converted to JSON, so Node runs them
  directly (no Python needed). model/export_models.py re-creates them from the .pkl files if you retrain.
- Inputs come from the receiver's verified packets only (forged MITM packets are ignored); RPM = stepper RPM (0 when halted).
- Robust model (0/1): fault risk = P(class 1). Status uses the average of the last 5 readings:
  Healthy < 25%, Watch 25-50%, Service due >= 50%  (PDM_CFG in server.js).
- RF model: predicted class 10/20/30/60 with probabilities. Rename the classes in index.html (RF_NAME).
- Sensor CSV has extra columns: fault_risk_pct, fault_risk_avg5_pct, maintenance_status, rf_class.
