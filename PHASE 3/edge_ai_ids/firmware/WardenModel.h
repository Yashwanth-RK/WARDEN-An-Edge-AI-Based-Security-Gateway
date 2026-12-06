#pragma once
#include <stdint.h>
#include <stddef.h>

#if defined(ARDUINO)
  #include <Arduino.h>
  #include <pgmspace.h>
#else
  #include <cstring>
  #ifndef PROGMEM
    #define PROGMEM
  #endif
  #ifndef memcpy_P
    #define memcpy_P(dest, src, n) std::memcpy((dest), (src), (n))
  #endif
#endif

namespace Warden {
static constexpr size_t FEATURE_COUNT = 20;
static constexpr size_t ATTACK_COUNT = 5;
static constexpr size_t TREES_PER_ATTACK = 400;

enum Attack : uint8_t {
  MITM_FORGERY = 0,
  PACKET_FLOODING = 1,
  PACKET_DROP_JAMMING = 2,
  REPLAY_ATTACK = 3,
  FALSE_SENSOR_INJECTION = 4
};

struct __attribute__((packed)) Node {
  int32_t left;
  int32_t right;
  double threshold;
  int8_t feature;       // -1 means leaf
  float probability0;   // leaf probability for class 0
  float probability1;   // leaf probability for class 1
};

struct Prediction {
  uint16_t positiveVotes[ATTACK_COUNT];
  float confidence[ATTACK_COUNT]; // positive tree-vote fraction, not calibrated probability
  uint8_t detected[ATTACK_COUNT];
};

void predict(const float input[FEATURE_COUNT], Prediction &result);
const char* attackName(uint8_t index);
}
