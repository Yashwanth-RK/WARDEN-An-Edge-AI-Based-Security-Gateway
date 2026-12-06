#include "WardenFeatures.h"
#include <math.h>

namespace Warden {
FeatureBuilder::FeatureBuilder() { reset(); }

void FeatureBuilder::reset() {
  histCount_ = 0;
  histNext_ = 0;
  hasPrevious_ = false;
  previousTimestamp_ = 0;
  previousPacketNo_ = 0;
  for (uint8_t i=0;i<3;i++) previousSensors_[i] = NAN;
  for (uint8_t r=0;r<5;r++)
    for (uint8_t c=0;c<3;c++) hist_[r][c] = NAN;
}

static float meanOf(const float *v, uint8_t n) {
  float s=0; for(uint8_t i=0;i<n;i++) s+=v[i]; return s/n;
}
static float sampleStdOf(const float *v, uint8_t n) {
  if(n<2) return NAN;
  const float m=meanOf(v,n);
  float ss=0; for(uint8_t i=0;i<n;i++){float d=v[i]-m;ss+=d*d;}
  return sqrtf(ss/(n-1)); // pandas rolling std uses ddof=1
}

void FeatureBuilder::build(float temp, float hum, float vib,
                           uint32_t timestampMs, int32_t packetNo,
                           float out[FEATURE_COUNT]) {
  const float current[3] = {temp,hum,vib};
  // Raw sensor values
  out[0]=temp; out[1]=hum; out[2]=vib;

  // Packet timing and sequence features
  if (hasPrevious_) {
    out[3]=(float)(timestampMs-previousTimestamp_);
    out[4]=(float)(packetNo-previousPacketNo_);
    out[5]=fmaxf(out[4]-1.0f,0.0f);
    out[6]=(out[4]==0.0f)?1.0f:0.0f;
    out[7]=(out[4]<0.0f)?1.0f:0.0f;
    out[10]=temp-previousSensors_[0];
    out[11]=fabsf(out[10]);
    out[14]=hum-previousSensors_[1];
    out[15]=fabsf(out[14]);
    out[18]=vib-previousSensors_[2];
    out[19]=fabsf(out[18]);
  } else {
    for(uint8_t i=3;i<=7;i++) out[i]=NAN;
    out[10]=out[11]=out[14]=out[15]=out[18]=out[19]=NAN;
  }

  // Rolling stats over PREVIOUS records only (not current sample)
  for(uint8_t sensor=0;sensor<3;sensor++) {
    float previous[5];
    for(uint8_t i=0;i<histCount_;i++) {
      uint8_t idx=(histNext_+5-histCount_+i)%5;
      previous[i]=hist_[idx][sensor];
    }
    const uint8_t meanIndex = (sensor==0)?8:(sensor==1)?12:16;
    const uint8_t stdIndex  = (sensor==0)?9:(sensor==1)?13:17;
    out[meanIndex]=(histCount_>=2)?meanOf(previous,histCount_):NAN;
    out[stdIndex]=(histCount_>=2)?sampleStdOf(previous,histCount_):NAN;
  }

  // Store current sample only after all past-only features are calculated.
  for(uint8_t s=0;s<3;s++) {
    hist_[histNext_][s]=current[s];
    previousSensors_[s]=current[s];
  }
  histNext_=(histNext_+1)%5;
  if(histCount_<5) histCount_++;
  previousTimestamp_=timestampMs;
  previousPacketNo_=packetNo;
  hasPrevious_=true;
}
}
