import assert from 'node:assert/strict';
import { simulateCircuit, measureWithMultimeter } from './circuitSimulator';
import {
  canAttachWire,
  createWireConnection,
  getPinWorldPosition,
  onCircuitMutated,
  onStartTestPressed,
} from './connectionManager';
import { getComponentDef } from '../data/componentCatalog';
import { PlacedComponent, WireConnection } from '../types/electronics';

function runSuite() {
  let passed = 0;

  function test(name: string, fn: () => void) {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  }

  console.log('Running Electronics Lab Verification Suite...');

  // 1. Ohm's Law & Series Resistance
  test('Ohm’s Law: 9V battery + 1kΩ + 2kΩ series divider', () => {
    const comps: PlacedComponent[] = [
      { id: 'bt1', typeId: 'battery_9v', designator: 'BT1', x: 100, y: 100, rotation: 0, props: { voltage: 9, internalResistance: 0.1 } },
      { id: 'r1', typeId: 'resistor', designator: 'R1', x: 250, y: 100, rotation: 0, props: { resistance: 1000, powerRatingW: 0.25 } },
      { id: 'r2', typeId: 'resistor', designator: 'R2', x: 400, y: 100, rotation: 0, props: { resistance: 2000, powerRatingW: 0.25 } },
    ];
    const wires: WireConnection[] = [
      createWireConnection('bt1', 'pos', 'r1', 'p1', '#EF4444'),
      createWireConnection('r1', 'p2', 'r2', 'p1', '#EAB308'),
      createWireConnection('r2', 'p2', 'bt1', 'neg', '#1E222A'),
    ];
    const res = simulateCircuit(comps, wires);
    const iR1 = Math.abs(res.componentMetrics['r1'].current);
    const vMid = res.nodeVoltages['r2:p1'];
    assert.ok(Math.abs(iR1 - 0.003) < 0.0001, `Expected ~3 mA, got ${iR1}`);
    assert.ok(Math.abs(vMid - 6.0) < 0.05, `Expected ~6.0 V midpoint, got ${vMid}`);
  });

  // 2. Parallel Resistors + DMM Resistance Measurement
  test('Parallel resistance (1000 Ω || 1000 Ω = 500 Ω) via DMM', () => {
    const comps: PlacedComponent[] = [
      { id: 'r1', typeId: 'resistor', designator: 'R1', x: 100, y: 100, rotation: 0, props: { resistance: 1000, powerRatingW: 0.25 } },
      { id: 'r2', typeId: 'resistor', designator: 'R2', x: 100, y: 200, rotation: 0, props: { resistance: 1000, powerRatingW: 0.25 } },
    ];
    const wires: WireConnection[] = [
      createWireConnection('r1', 'p1', 'r2', 'p1', '#EF4444'),
      createWireConnection('r1', 'p2', 'r2', 'p2', '#1E222A'),
    ];
    const dmm = measureWithMultimeter(
      'RES_OHM',
      { componentId: 'r1', pinId: 'p1' },
      { componentId: 'r1', pinId: 'p2' },
      comps,
      wires,
      null
    );
    const ohms = parseFloat(dmm.value);
    assert.ok(Math.abs(ohms - 500) < 1.0, `Expected 500 Ω, got ${dmm.value} ${dmm.unit}`);
  });

  // 3. LED Forward Bias vs Reverse Bias vs Burnout
  test('LED illuminates properly with 330 Ω limiting resistor on 9V battery', () => {
    const comps: PlacedComponent[] = [
      { id: 'bt1', typeId: 'battery_9v', designator: 'BT1', x: 100, y: 100, rotation: 0, props: { voltage: 9, internalResistance: 1.5 } },
      { id: 'r1', typeId: 'resistor', designator: 'R1', x: 250, y: 100, rotation: 0, props: { resistance: 330, powerRatingW: 0.25 } },
      { id: 'led1', typeId: 'led_red', designator: 'LED1', x: 400, y: 100, rotation: 0, props: { forwardVoltage: 2.0, nominalCurrentMa: 20, maxCurrentMa: 30 } },
    ];
    const wires: WireConnection[] = [
      createWireConnection('bt1', 'pos', 'r1', 'p1', '#EF4444'),
      createWireConnection('r1', 'p2', 'led1', 'anode', '#EAB308'),
      createWireConnection('led1', 'cathode', 'bt1', 'neg', '#1E222A'),
    ];
    const res = simulateCircuit(comps, wires);
    const m = res.componentMetrics['led1'];
    assert.equal(m.status, 'nominal');
    assert.ok((m.ledBrightness ?? 0) > 0.8, 'LED should illuminate brightly');
    assert.ok(m.current * 1000 > 18 && m.current * 1000 < 23, `Expected ~20 mA, got ${m.current * 1000}`);
  });

  test('LED reverse polarity is freely constructible and flagged ONLY upon START TEST', () => {
    const attach = canAttachWire('bt1', 'pos', 'led1', 'cathode');
    assert.equal(attach.allowed, true, 'Reverse wiring must be allowed during construction');

    const comps: PlacedComponent[] = [
      { id: 'bt1', typeId: 'battery_9v', designator: 'BT1', x: 100, y: 100, rotation: 0, props: { voltage: 9, internalResistance: 1.5 } },
      { id: 'r1', typeId: 'resistor', designator: 'R1', x: 250, y: 100, rotation: 0, props: { resistance: 330, powerRatingW: 0.25 } },
      { id: 'led1', typeId: 'led_red', designator: 'LED1', x: 400, y: 100, rotation: 0, props: { forwardVoltage: 2.0, nominalCurrentMa: 20, maxCurrentMa: 30 } },
    ];
    const wires: WireConnection[] = [
      createWireConnection('bt1', 'pos', 'r1', 'p1', '#EF4444'),
      createWireConnection('r1', 'p2', 'led1', 'cathode', '#EAB308'),
      createWireConnection('led1', 'anode', 'bt1', 'neg', '#1E222A'),
    ];
    const res = simulateCircuit(comps, wires);
    assert.equal(res.componentMetrics['led1'].reverseBiased, true);
    assert.ok(res.issues.some((i) => i.code === 'REVERSE_POLARITY'));
  });

  test('LED connected directly to 9V without resistor burns out from overcurrent', () => {
    const comps: PlacedComponent[] = [
      { id: 'bt1', typeId: 'battery_9v', designator: 'BT1', x: 100, y: 100, rotation: 0, props: { voltage: 9, internalResistance: 1.5 } },
      { id: 'led1', typeId: 'led_red', designator: 'LED1', x: 300, y: 100, rotation: 0, props: { forwardVoltage: 2.0, nominalCurrentMa: 20, maxCurrentMa: 30 } },
    ];
    const wires: WireConnection[] = [
      createWireConnection('bt1', 'pos', 'led1', 'anode', '#EF4444'),
      createWireConnection('led1', 'cathode', 'bt1', 'neg', '#1E222A'),
    ];
    const res = simulateCircuit(comps, wires);
    assert.equal(res.componentMetrics['led1'].ledBurnedOut, true);
    assert.ok(res.issues.some((i) => i.code === 'OVERCURRENT'));
  });

  // 4. Short Circuit & Blown Fuse Protection
  test('Short circuit across 1A fuse deterministically blows fuse and isolates downstream', () => {
    const comps: PlacedComponent[] = [
      { id: 'bt1', typeId: 'battery_9v', designator: 'BT1', x: 100, y: 100, rotation: 0, props: { voltage: 9, internalResistance: 0.5 } },
      { id: 'f1', typeId: 'fuse', designator: 'F1', x: 250, y: 100, rotation: 0, props: { ratingAmps: 1.0, blown: false } },
    ];
    const wires: WireConnection[] = [
      createWireConnection('bt1', 'pos', 'f1', 'p1', '#EF4444'),
      createWireConnection('f1', 'p2', 'bt1', 'neg', '#1E222A'),
    ];
    const res = simulateCircuit(comps, wires);
    assert.equal(res.componentMetrics['f1'].fuseBlown, true);
    assert.equal(res.componentMetrics['f1'].current, 0);
    assert.ok(res.issues.some((i) => i.code === 'BLOWN_FUSE'));
  });

  // 5. Connection Manager & Delayed Feedback Invariant
  test('Pin positions transform accurately on rotation & delayed feedback resets on edit', () => {
    const def = getComponentDef('resistor')!;
    const comp: PlacedComponent = {
      id: 'r1',
      typeId: 'resistor',
      designator: 'R1',
      x: 200,
      y: 200,
      rotation: 90,
      props: { resistance: 330 },
    };
    const p1Pos = getPinWorldPosition(comp, def.pins[0]);
    assert.equal(p1Pos.x, 200);
    assert.equal(p1Pos.y, 150);

    const testing = onStartTestPressed();
    assert.equal(testing.hasRevealedFeedback, true);
    const mutated = onCircuitMutated();
    assert.equal(mutated.mode, 'construction');
    assert.equal(mutated.hasRevealedFeedback, false);
  });

  console.log(`\nAll ${passed} Electronics Lab verification tests passed.`);
}

runSuite();
