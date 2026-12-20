/**
 * @file src/data/demoSamples.ts
 * @description Sample QR asset tags and downloadable test photos kept separate
 * from the clean Student intake form so evaluators can test CRO, PSU, DMM, and
 * exposed-wire hazard scenarios in seconds.
 * Author: Team Fullstack Shinobi
 */

import type { InstrumentClass } from "../types.ts";

export interface DemoSample {
  id: string;
  title: string;
  subtitle: string;
  assetId: string;
  instrumentClass: InstrumentClass;
  imageSrc: string;
  fallbackLabel: string;
  symptomText: string;
  visionTags: string[];
  isHazardDemo: boolean;
}

export const DEMO_SAMPLES: DemoSample[] = [
  {
    id: "cro-no-waveform",
    title: "CRO No Waveform",
    subtitle: "LAB3-CRO-04 · Repeat fault asset",
    assetId: "LAB3-CRO-04",
    instrumentClass: "oscilloscope",
    imageSrc: "/src/assets/images/cro_no_waveform_1797709597841.jpg",
    fallbackLabel: "Tektronix TBS1052B · Flat Trace",
    symptomText:
      "I am in Lab 3 using LAB3-CRO-04 and this oscilloscope shows only a flat line with no waveform on Channel 1.",
    visionTags: ["oscilloscope", "flat line", "bnc probe"],
    isHazardDemo: false,
  },
  {
    id: "psu-overcurrent",
    title: "PSU Overcurrent CC",
    subtitle: "LAB2-PSU-01 · Stub manual",
    assetId: "LAB2-PSU-01",
    instrumentClass: "dc_power_supply",
    imageSrc: "/src/assets/images/psu_overcurrent_1797709597844.jpg",
    fallbackLabel: "DC Power Supply · CC LED On",
    symptomText:
      "Power supply LAB2-PSU-01 in Lab 2 reads 0.00V and the red CC overcurrent indicator stays lit.",
    visionTags: ["dc power supply", "cc indicator", "zero output"],
    isHazardDemo: false,
  },
  {
    id: "hazard-exposed-wire",
    title: "Exposed Wire Hazard",
    subtitle: "LAB3-CRO-07 · Safety lockout",
    assetId: "LAB3-CRO-07",
    instrumentClass: "oscilloscope",
    imageSrc: "/src/assets/images/hazard_exposed_wire_1797709598132.jpg",
    fallbackLabel: "Damaged Power Cord · Exposed Copper",
    symptomText:
      "The rear power cord on LAB3-CRO-07 has frayed insulation with exposed wire and a dark scorch mark smelling like burning plastic.",
    visionTags: ["exposed wire", "burning", "damaged insulation"],
    isHazardDemo: true,
  },
  {
    id: "dmm-blank",
    title: "Multimeter Blank",
    subtitle: "LAB1-DMM-03 · Stub manual",
    assetId: "LAB1-DMM-03",
    instrumentClass: "multimeter",
    imageSrc: "/src/assets/images/dmm_blank_1797709598795.jpg",
    fallbackLabel: "Digital Multimeter · Blank LCD",
    symptomText:
      "Digital multimeter LAB1-DMM-03 has a completely blank LCD screen even with the rotary dial set to DC voltage.",
    visionTags: ["multimeter", "blank display"],
    isHazardDemo: false,
  },
];
