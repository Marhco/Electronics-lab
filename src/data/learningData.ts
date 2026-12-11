import { LearningChallenge } from '../types/electronics';

export interface LearningLesson {
  id: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  title: string;
  duration: string;
  summary: string;
  keyTakeaways: string[];
  formula?: string;
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  linkedChallengeId?: string;
}

export const LEARNING_CHALLENGES: LearningChallenge[] = [
  {
    id: 'ch_led_safe',
    title: 'Build a Safe 9V LED Indicator Circuit',
    level: 'Beginner',
    objective:
      'Connect a 9V battery, a current-limiting resistor, and an LED so the LED illuminates safely between 5 mA and 25 mA with zero faults.',
    hints: [
      'Place a 9V Battery, a Resistor (around 330 Ω to 470 Ω), and a Red/Green LED on the canvas.',
      'Connect Battery (+) → Resistor Pin 1, Resistor Pin 2 → LED Anode (+), and LED Cathode (−) → Battery (−).',
      'Check Ohm’s law: R = (9V − 2.0V) / 0.020A = 350 Ω. A 330 Ω resistor yields ~21 mA.',
    ],
    starterComponents: [
      { id: 'st_bt1', typeId: 'battery_9v', designator: 'BT1', x: 160, y: 200, rotation: 0, props: { voltage: 9, internalResistance: 1.5 } },
      { id: 'st_r1', typeId: 'resistor', designator: 'R1', x: 340, y: 140, rotation: 0, props: { resistance: 330, powerRatingW: 0.25 } },
      { id: 'st_led1', typeId: 'led_red', designator: 'LED1', x: 520, y: 200, rotation: 0, props: { forwardVoltage: 2.0, nominalCurrentMa: 20, maxCurrentMa: 30, color: '#EF4444' } },
    ],
    starterWires: [],
    evaluate: (components, _wires, result) => {
      const leds = components.filter((c) => c.typeId.startsWith('led_'));
      const resistors = components.filter((c) => c.typeId === 'resistor' || c.typeId === 'smd_resistor');
      const litLed = leds.find((l) => {
        const m = result.componentMetrics[l.id];
        return m && (m.ledBrightness ?? 0) > 0.15 && !m.ledBurnedOut;
      });
      const noCriticalFaults = !result.issues.some((i) => i.severity === 'error');

      const criteria = [
        {
          label: 'Power & LED present',
          met: result.hasPowerSource && leds.length > 0,
          note: result.hasPowerSource && leds.length > 0 ? 'Detected' : 'Place a power source and an LED.',
        },
        {
          label: 'Current-limiting resistor used',
          met: resistors.length > 0,
          note: resistors.length > 0 ? 'Series resistor present' : 'Add a resistor to limit LED current.',
        },
        {
          label: 'LED illuminated safely',
          met: Boolean(litLed),
          note: litLed
            ? `${litLed.designator} lit at ${(result.componentMetrics[litLed.id].current * 1000).toFixed(1)} mA`
            : 'LED is off, reverse-biased, or burned out.',
        },
        {
          label: 'Zero electrical faults',
          met: noCriticalFaults,
          note: noCriticalFaults ? 'All ratings respected' : 'Resolve critical overcurrent/short faults.',
        },
      ];
      const metCount = criteria.filter((c) => c.met).length;
      return {
        verdict: metCount === criteria.length ? 'PASS' : metCount >= 2 ? 'PARTIAL' : 'FAIL',
        criteriaResults: criteria,
      };
    },
  },
  {
    id: 'ch_voltage_divider',
    title: 'Design a 4.5V Resistor Voltage Divider',
    level: 'Beginner',
    objective:
      'Use a 9V source and two equal resistors in series so the midpoint node sits between 4.2 V and 4.8 V.',
    hints: [
      'Connect two equal resistors (e.g., two 1 kΩ resistors) in series between 9V (+) and GND (−).',
      'V_out = V_in × R2 / (R1 + R2). With R1 = R2, V_out = 9V × 0.5 = 4.5V.',
    ],
    starterComponents: [
      { id: 'vd_bt1', typeId: 'battery_9v', designator: 'BT1', x: 160, y: 200, rotation: 0, props: { voltage: 9, internalResistance: 0.5 } },
      { id: 'vd_r1', typeId: 'resistor', designator: 'R1', x: 340, y: 140, rotation: 0, props: { resistance: 1000, powerRatingW: 0.25 } },
      { id: 'vd_r2', typeId: 'resistor', designator: 'R2', x: 340, y: 260, rotation: 0, props: { resistance: 1000, powerRatingW: 0.25 } },
    ],
    starterWires: [],
    evaluate: (components, _wires, result) => {
      const resistors = components.filter((c) => c.typeId === 'resistor' || c.typeId === 'smd_resistor');
      const hasMidpoint = Object.values(result.nodeVoltages).some((v) => v >= 4.2 && v <= 4.8);
      const noFaults = !result.issues.some((i) => i.severity === 'error');
      const criteria = [
        { label: 'At least 2 resistors', met: resistors.length >= 2, note: `${resistors.length} resistor(s) placed` },
        { label: 'Midpoint node ≈ 4.5 V', met: hasMidpoint, note: hasMidpoint ? 'Valid ~4.5V divider node found' : 'No node currently measures between 4.2 V and 4.8 V' },
        { label: 'Zero rating violations', met: noFaults, note: noFaults ? 'Operating safely' : 'Check for shorts or overpower' },
      ];
      const metCount = criteria.filter((c) => c.met).length;
      return {
        verdict: metCount === criteria.length ? 'PASS' : metCount >= 1 ? 'PARTIAL' : 'FAIL',
        criteriaResults: criteria,
      };
    },
  },
  {
    id: 'ch_mosfet_motor',
    title: 'Switch a DC Motor with an IRF540N Power MOSFET',
    level: 'Intermediate',
    objective:
      'Wire a DC motor controlled by an IRF540N MOSFET and toggle switch so closing the switch energizes the gate and spins the motor.',
    hints: [
      'Place a 9V or 12V supply, an IRF540N MOSFET, a DC Motor, and an SPST Switch.',
      'Wire the motor between +V and MOSFET Drain (D), and connect MOSFET Source (S) to GND (−).',
      'Connect +V through the Switch to the MOSFET Gate (G) so VGS exceeds the 3.5V threshold.',
    ],
    starterComponents: [
      { id: 'mf_psu', typeId: 'bench_psu', designator: 'PSU1', x: 140, y: 180, rotation: 0, props: { voltage: 12, currentLimit: 2.0, outputEnabled: true, internalResistance: 0.05 } },
      { id: 'mf_sw', typeId: 'switch_spst', designator: 'SW1', x: 310, y: 270, rotation: 0, props: { closed: true } },
      { id: 'mf_q1', typeId: 'mosfet_irf540n', designator: 'Q1', x: 470, y: 240, rotation: 0, props: { vgsThreshold: 3.5, rdsOn: 0.044 } },
      { id: 'mf_m1', typeId: 'motor_dc', designator: 'M1', x: 470, y: 110, rotation: 0, props: { ratedVoltageV: 12, resistanceOhm: 30 } },
    ],
    starterWires: [],
    evaluate: (components, _wires, result) => {
      const mos = components.find((c) => c.typeId === 'mosfet_irf540n');
      const mot = components.find((c) => c.typeId === 'motor_dc');
      const mosOn = mos ? result.componentMetrics[mos.id]?.statusLabel.includes('Channel ON') : false;
      const motSpinning = mot ? (result.componentMetrics[mot.id]?.motorRpm ?? 0) > 500 : false;
      const criteria = [
        { label: 'MOSFET Gate Driven Above Vth', met: mosOn, note: mosOn ? 'Channel conducting' : 'Apply ≥ 3.5V between Gate and Source.' },
        { label: 'DC Motor Spinning', met: motSpinning, note: motSpinning ? `${result.componentMetrics[mot!.id].motorRpm} RPM` : 'Motor not receiving sufficient current.' },
      ];
      const metCount = criteria.filter((c) => c.met).length;
      return {
        verdict: metCount === criteria.length ? 'PASS' : metCount === 1 ? 'PARTIAL' : 'FAIL',
        criteriaResults: criteria,
      };
    },
  },
];

export const LEARNING_LESSONS: LearningLesson[] = [
  {
    id: 'beg_ohm',
    level: 'Beginner',
    title: 'Voltage, Current, Resistance & Ohm’s Law',
    duration: '6 min',
    summary:
      'Every DC circuit obeys the quantitative relationship between electrical potential (V), electron flow (I), and opposition to flow (R).',
    formula: 'V = I × R   |   P = V × I = I² × R',
    keyTakeaways: [
      'Voltage (V) is always measured in parallel BETWEEN two points; Current (A) flows THROUGH a single path in series.',
      'LEDs have a nearly fixed forward voltage drop (Vf ≈ 2.0 V for Red) and almost zero internal resistance above Vf — always place a series resistor to calculate R = (Vs − Vf) / If.',
      'Power dissipated as heat (P = I²R) must remain below the resistor’s wattage rating (typically 0.25 W for axial carbon-film, 0.1 W for 0603 SMD).',
    ],
    quiz: {
      question: 'A Red LED (Vf = 2.0 V) is powered from a 9.0 V battery. What series resistor sets the LED current to ~20 mA (0.02 A)?',
      options: ['45 Ω', '350 Ω (nearest standard: 330 Ω or 390 Ω)', '4.5 kΩ', 'No resistor is needed'],
      correctIndex: 1,
      explanation: 'The resistor must drop 9.0 V − 2.0 V = 7.0 V. By Ohm’s law, R = 7.0 V / 0.020 A = 350 Ω.',
    },
    linkedChallengeId: 'ch_led_safe',
  },
  {
    id: 'beg_polarity',
    level: 'Beginner',
    title: 'Component Polarity & Multimeter Fundamentals',
    duration: '5 min',
    summary:
      'Distinguish polarized from non-polarized parts and safely probe live voltage versus unpowered resistance/continuity.',
    keyTakeaways: [
      'Non-polarized parts (resistors, ceramic MLCCs, fuses, inductors) work in either direction.',
      'Polarized parts (LEDs, diodes, aluminum electrolytic capacitors, voltage regulators, BLDC fans) can fail or vent violently if installed backward.',
      'NEVER measure Resistance (Ω) or Continuity on an energized circuit — power off first so external voltages do not corrupt readings or blow the DMM fuse.',
    ],
    quiz: {
      question: 'On a standard aluminum electrolytic capacitor, what does the bold pale vertical stripe with "−" symbols indicate?',
      options: ['Positive Anode lead', 'Negative Cathode lead', 'Maximum temperature rating', 'Non-polarized ceramic core'],
      correctIndex: 1,
      explanation: 'The vertical stripe on radial electrolytic capacitors always identifies the NEGATIVE (−) cathode terminal.',
    },
    linkedChallengeId: 'ch_voltage_divider',
  },
  {
    id: 'int_mosfet',
    level: 'Intermediate',
    title: 'Transistors, Power MOSFETs & Switching Regulation',
    duration: '8 min',
    summary:
      'Compare current-controlled BJTs against voltage-controlled MOSFETs and understand why modern motherboards use synchronous buck VRMs.',
    formula: 'P_loss(Linear) = (Vin − Vout) × Iout   vs   P_loss(MOSFET) = I² × RDS(on)',
    keyTakeaways: [
      'An N-Channel enhancement MOSFET turns ON when VGS ≥ VGS(th). Because the gate is insulated by SiO₂, steady-state gate current is virtually zero.',
      'Linear regulators (LM7805) burn excess voltage as heat. Stepping 12V to 1.1V at 50A linearly would waste 545W — which is why CPUs use high-frequency PWM DrMOS buck converters!',
      'When testing a MOSFET with a multimeter in Diode mode, a healthy channel shows the internal Source→Drain body diode (~0.5 V) and OL in the opposite direction.',
    ],
    quiz: {
      question: 'You probe a laptop power MOSFET out of circuit and measure 0.2 Ω across Gate, Drain, and Source in every direction. What is the diagnosis?',
      options: ['Healthy enhancement-mode MOSFET', 'MOSFET has failed shorted and must be replaced', 'Gate capacitance is slightly charged', 'Normal body diode forward drop'],
      correctIndex: 1,
      explanation: 'A near-zero ohm dead short across Gate, Drain, and Source indicates catastrophic silicon junction breakdown.',
    },
    linkedChallengeId: 'ch_mosfet_motor',
  },
  {
    id: 'adv_mobo_rails',
    level: 'Advanced',
    title: 'Motherboard Power Sequencing, BIOS Flash & Short-Injection',
    duration: '10 min',
    summary:
      'Trace S5 Standby → S3 Sleep → S0 Active power rails on laptops and desktops, and isolate dead shorts without guessing.',
    keyTakeaways: [
      'Before pressing the power button, only Always-On / Standby rails (19V B+, 3.3V_ALW, 5V_ALW) are active, powering the Embedded Controller (EC) and UEFI SPI Flash.',
      'Low resistance (1–8 Ω) on a modern CPU/GPU VCORE rail is NORMAL due to massive silicon die area — do not mistake normal VCORE impedance for a dead short!',
      'By contrast, < 5 Ω on the 19V B+ or 3.3V_ALW rail is always a real short — most often a cracked ceramic MLCC decoupling capacitor or shorted high-side MOSFET.',
    ],
    quiz: {
      question: 'A laptop powers on, fans spin, and VCORE measures 1.15 V, yet the screen remains black. SPI BIOS chip Pin 8 reads 3.31 V. What is a prime suspect?',
      options: ['Main 19V input fuse is blown open', 'Corrupted UEFI BIOS firmware image or missing SPI /CS clock', 'Dead CMOS coin cell completely blocking power rails', 'Reversed AC wall plug'],
      correctIndex: 1,
      explanation: 'When all S0 power rails including VCORE are present and BIOS VCC is 3.3V, corrupted SPI NOR flash firmware is a classic no-POST root cause.',
    },
  },
];
