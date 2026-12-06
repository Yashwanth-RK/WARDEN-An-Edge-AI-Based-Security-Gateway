#pragma once
#include <stdint.h>
#include "WardenModel.h"

namespace Warden {
class FeatureBuilder {
 public:
  FeatureBuilder();
  void reset();
  // Call once per received sensor packet, in chronological order.
  // timestampMs must be milliseconds in the same clock domain for every packet.
  // packetNo is the sender's sequence number.
  void build(float temperatureC, float humidityPct, float vibrationAdc,
             uint32_t timestampMs, int32_t packetNo,
             float output[FEATURE_COUNT]);
 private:
  float hist_[5][3];
  uint8_t histCount_;
  uint8_t histNext_;
  bool hasPrevious_;
  uint32_t previousTimestamp_;
  int32_t previousPacketNo_;
  float previousSensors_[3];
};
}
