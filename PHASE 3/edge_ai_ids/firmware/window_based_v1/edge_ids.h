// =====================================================================
// edge_ids.h  --  Edge-AI layer for RECEIVER.ino (WARDEN / Vajra)
//
//  * records one small event per received line (authenticated OK, auth
//    failure, replay, malformed)
//  * every EDGE_STEP_MS computes EDGE_NF features over the last
//    EDGE_WIN_MS and prints them as:  [EDGE-AI] F,<ms>,f0,...,f15
//  * if "ids_model.h" (emlearn export) is in the sketch folder, it also
//    runs on-device inference and prints:  [EDGE-AI] PRED,<ms>,<cls>,<name>,<us>
//
//  Nothing here touches UART wiring, AES-GCM, or the existing rules.
//  The packet SOURCE ("SENT"/"MITM") is deliberately NOT a feature:
//  the receiver's demo rule flags every MITM packet, so using it would
//  let the model "cheat" by reading the label.
// =====================================================================
#pragma once
#include <Arduino.h>
#include <math.h>

// 1 = data-collection mode: rules still print alerts, but the automatic
//     HALT after IDS_CUTOFF_THRESHOLD alerts is disabled (otherwise the
//     sender stops after the first attack and you get no attack data).
// 0 = normal demo behaviour (cutoff active).
#ifndef EDGE_LOG_ONLY
#define EDGE_LOG_ONLY 0
#endif

#define EDGE_WIN_MS        10000UL   // feature window (5 normal packets at 2 s)
#define EDGE_STEP_MS       2000UL    // how often features are produced
#define EDGE_SINCE_CAP_MS  30000UL
#define EDGE_RING          128
#define EDGE_NF            16

enum EdgeKind : uint8_t { EVT_OK = 0, EVT_AUTHFAIL = 1, EVT_REPLAY = 2, EVT_MALFORMED = 3 };

struct EdgeEvt {
  uint32_t t;
  uint8_t  kind;
  uint32_t gap;     // missing sequence numbers before this packet (OK only)
  float    temp;
  float    hum;
  int      vib;
};

static EdgeEvt   edgeBuf[EDGE_RING];
static uint16_t  edgeHead = 0, edgeCount = 0;
static uint32_t  edgeLastArrival = 0, edgeLastTick = 0;
static bool      edgeSeen = false;

// ---- optional on-device model (emlearn export) ----------------------
#if defined(__has_include)
#if __has_include("ids_model.h")
#include "ids_model.h"
#define EDGE_HAVE_MODEL 1
// emlearn 'inline' export normally provides: int ids_model_predict(const float*, int)
// If your generated name differs, change only this line.
#define EDGE_PREDICT(f, n) ids_model_predict((f), (n))
#endif
#endif

// class names: the exported ids_model.h defines EDGE_N_CLASSES / EDGE_MODEL_CLASSES (same order as training);
// without a model these defaults are only used for printing
#ifndef EDGE_N_CLASSES
#define EDGE_N_CLASSES 5
static const char *EDGE_MODEL_CLASSES[EDGE_N_CLASSES] = { "normal", "flood", "drop", "replay", "fdi" };
#endif

static void edgePush(uint8_t kind, float temp, float hum, int vib, uint32_t gap) {
  EdgeEvt &e = edgeBuf[edgeHead];
  e.t = millis(); e.kind = kind; e.gap = gap; e.temp = temp; e.hum = hum; e.vib = vib;
  edgeHead = (edgeHead + 1) % EDGE_RING;
  if (edgeCount < EDGE_RING) edgeCount++;
  edgeLastArrival = e.t;
  edgeSeen = true;
}

// call after a packet passed AES-GCM and its payload was parsed
static void edgeRecordOk(float temp, float hum, int vib, uint32_t gap) {
  edgePush(EVT_OK, temp, hum, vib, gap);
}

// call at the top of raiseAlert(); maps the rule's reason text to an event
static void edgeRecordReason(const String &reason) {
  String s = reason;
  s.toLowerCase();
  if (s.indexOf("replay") >= 0) edgePush(EVT_REPLAY, 0, 0, 0, 0);
  else if (s.indexOf("authentication failed") >= 0 || s.indexOf("nonce validation") >= 0)
    edgePush(EVT_AUTHFAIL, 0, 0, 0, 0);
  else if (s.indexOf("malformed") >= 0 || s.indexOf("invalid") >= 0 ||
           s.indexOf("unknown packet") >= 0 || s.indexOf("parsing") >= 0 ||
           s.indexOf("overflow") >= 0)
    edgePush(EVT_MALFORMED, 0, 0, 0, 0);
  // flooding / sensor-range / MITM-marker / timeout alerts are NOT events:
  // they are derived from the packets already recorded.
}

static void edgeFeatures(uint32_t now, float *f) {
  uint16_t nTot = 0, nOk = 0, nAf = 0, nRp = 0, nMf = 0, iatN = 0;
  uint32_t gapSum = 0, prevT = 0;
  bool havePrevT = false, havePrevS = false;
  float iatSum = 0, iatMin = 0, iatMax = 0;
  double tSum = 0, hSum = 0, vSum = 0, vSq = 0;
  float prevTemp = 0, prevHum = 0, tStep = 0, hStep = 0;

  for (uint16_t i = 0; i < edgeCount; i++) {
    const EdgeEvt &e = edgeBuf[(edgeHead + EDGE_RING - edgeCount + i) % EDGE_RING];
    if (now - e.t > EDGE_WIN_MS) continue;

    nTot++;
    if (havePrevT) {
      float d = (float)(e.t - prevT);
      if (iatN == 0) { iatMin = d; iatMax = d; }
      else { if (d < iatMin) iatMin = d; if (d > iatMax) iatMax = d; }
      iatSum += d;
      iatN++;
    }
    prevT = e.t;
    havePrevT = true;

    switch (e.kind) {
      case EVT_AUTHFAIL:  nAf++; break;
      case EVT_REPLAY:    nRp++; break;
      case EVT_MALFORMED: nMf++; break;
      default:  // EVT_OK
        nOk++;
        gapSum += e.gap;
        tSum += e.temp; hSum += e.hum; vSum += e.vib; vSq += (double)e.vib * e.vib;
        if (havePrevS) {
          float dt = fabsf(e.temp - prevTemp), dh = fabsf(e.hum - prevHum);
          if (dt > tStep) tStep = dt;
          if (dh > hStep) hStep = dh;
        }
        prevTemp = e.temp; prevHum = e.hum; havePrevS = true;
    }
  }

  double vMean = nOk ? vSum / nOk : 0;
  double vVar  = nOk ? vSq / nOk - vMean * vMean : 0;
  if (vVar < 0) vVar = 0;

  uint32_t since = edgeSeen ? (now - edgeLastArrival) : EDGE_SINCE_CAP_MS;
  if (since > EDGE_SINCE_CAP_MS) since = EDGE_SINCE_CAP_MS;

  f[0]  = nTot;
  f[1]  = nOk;
  f[2]  = nAf;
  f[3]  = nRp;
  f[4]  = nMf;
  f[5]  = iatN ? iatSum / iatN : (float)EDGE_WIN_MS;   // iat_mean (ms)
  f[6]  = iatN ? iatMin : (float)EDGE_WIN_MS;          // iat_min
  f[7]  = iatN ? iatMax : (float)EDGE_WIN_MS;          // iat_max
  f[8]  = since;                                       // ms since last line of any kind
  f[9]  = gapSum;                                      // missing sequence numbers
  f[10] = nOk ? tSum / nOk : 0;                        // temp_mean
  f[11] = nOk ? hSum / nOk : 0;                        // hum_mean
  f[12] = vMean;                                       // vib_mean
  f[13] = sqrt(vVar);                                  // vib_std
  f[14] = tStep;                                       // temp_step_max
  f[15] = hStep;                                       // hum_step_max
}

static void edgeSetup() {
  Serial.println("[EDGE-AI] H,ms,n_total,n_ok,n_auth_fail,n_replay,n_malformed,"
                 "iat_mean,iat_min,iat_max,since_last,seq_gap_sum,"
                 "temp_mean,hum_mean,vib_mean,vib_std,temp_step_max,hum_step_max");
  Serial.print("[EDGE-AI] LOG_ONLY=");
  Serial.println(EDGE_LOG_ONLY);
#ifdef EDGE_HAVE_MODEL
  Serial.println("[EDGE-AI] model: ids_model.h found, on-device inference ENABLED");
#else
  Serial.println("[EDGE-AI] model: none (feature logging only)");
#endif
}

// call every loop(); cheap when it is not time yet
static void edgeTick(bool commsStarted) {
  uint32_t now = millis();
  if (now - edgeLastTick < EDGE_STEP_MS) return;
  edgeLastTick = now;
  if (!commsStarted) return;

  float f[EDGE_NF];
  edgeFeatures(now, f);

  Serial.print("[EDGE-AI] F,");
  Serial.print((unsigned long)now);
  for (int i = 0; i < EDGE_NF; i++) {
    Serial.print(',');
    Serial.print(f[i], 3);
  }
  Serial.println();

#ifdef EDGE_HAVE_MODEL
  uint32_t t0 = micros();
  int cls = EDGE_PREDICT(f, EDGE_NF);
  uint32_t us = micros() - t0;
  Serial.print("[EDGE-AI] PRED,");
  Serial.print((unsigned long)now);
  Serial.print(',');
  Serial.print(cls);
  Serial.print(',');
  Serial.print((cls >= 0 && cls < EDGE_N_CLASSES) ? EDGE_MODEL_CLASSES[cls] : "?");
  Serial.print(',');
  Serial.println((unsigned long)us);
#endif
}
