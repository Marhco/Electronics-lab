import { getComponentDef } from '../data/componentCatalog';
import {
  CircuitDiagnosticIssue,
  ComponentSimMetrics,
  DmmMode,
  LearningChallenge,
  OscilloscopeChannelData,
  PlacedComponent,
  SimulationResult,
  WaveformSample,
  WireConnection,
} from '../types/electronics';

const G_BLEED = 1e-11; // Stabilization bleed conductance to ground (100 GΩ)
const G_OPEN = 1e-8; // Open-circuit leakage (100 MΩ)
const R_WIRE_CLOSED = 0.05; // Closed switch / contact resistance

function pinKey(compId: string, pinId: string): string {
  return `${compId}:${pinId}`;
}

/**
 * Disjoint-set union (Union-Find) to collapse wired terminals into canonical electrical nodes.
 */
class UnionFind {
  private parent = new Map<string, string>();

  add(x: string) {
    if (!this.parent.has(x)) this.parent.set(x, x);
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

/**
 * Solves dense linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  if (n === 0) return [];

  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = r;
      }
    }

    if (maxAbs < 1e-15) {
      continue;
    }

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      if (Math.abs(factor) < 1e-18) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    const diag = M[r][r];
    x[r] = Math.abs(diag) > 1e-15 ? sum / diag : 0;
  }

  return x;
}

function numProp(comp: PlacedComponent, key: string, fallback: number): number {
  const v = comp.props[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return fallback;
}

function boolProp(comp: PlacedComponent, key: string, fallback: boolean): boolean {
  const v = comp.props[key];
  if (typeof v === 'boolean') return v;
  return fallback;
}

function isVoltageSourceType(typeId: string): boolean {
  return (
    typeId === 'battery_9v' ||
    typeId === 'battery_18650' ||
    typeId === 'usb_power' ||
    typeId === 'bench_psu'
  );
}

function isLedType(typeId: string): boolean {
  return typeId === 'led_red' || typeId === 'led_green' || typeId === 'led_blue';
}

function computeThermistorOhms(comp: PlacedComponent): number {
  const r25 = Math.max(10, numProp(comp, 'r25Ohm', 10000));
  const beta = numProp(comp, 'betaK', 3988);
  const tempC = numProp(comp, 'temperatureC', 25);
  const tK = Math.max(200, tempC + 273.15);
  const t0 = 298.15;
  return r25 * Math.exp(beta * (1 / tK - 1 / t0));
}

interface NetGraph {
  pinToNode: Map<string, number>;
  nodeCount: number;
  refNode: number;
  connectedPins: Set<string>;
}

function buildNetGraph(
  components: PlacedComponent[],
  wires: WireConnection[]
): NetGraph {
  const uf = new UnionFind();
  const connectedPins = new Set<string>();

  for (const comp of components) {
    const def = getComponentDef(comp.typeId);
    if (!def) continue;
    for (const pin of def.pins) {
      uf.add(pinKey(comp.id, pin.id));
    }
    // Internal pass-through bridges on 2-channel screw terminal blocks
    if (comp.typeId === 'terminal_block') {
      uf.union(pinKey(comp.id, 't1a'), pinKey(comp.id, 't1b'));
      uf.union(pinKey(comp.id, 't2a'), pinKey(comp.id, 't2b'));
    }
  }

  for (const w of wires) {
    const a = pinKey(w.fromComponentId, w.fromPinId);
    const b = pinKey(w.toComponentId, w.toPinId);
    uf.union(a, b);
    connectedPins.add(a);
    connectedPins.add(b);
  }

  // Choose reference GND node from the first enabled voltage source's negative terminal
  let refRoot: string | null = null;
  for (const comp of components) {
    if (isVoltageSourceType(comp.typeId)) {
      if (comp.typeId === 'bench_psu' && !boolProp(comp, 'outputEnabled', true)) {
        continue;
      }
      refRoot = uf.find(pinKey(comp.id, 'neg'));
      break;
    }
  }

  const rootToNode = new Map<string, number>();
  let nextIdx = 0;

  if (refRoot) {
    rootToNode.set(refRoot, 0);
    nextIdx = 1;
  }

  const pinToNode = new Map<string, number>();
  for (const comp of components) {
    const def = getComponentDef(comp.typeId);
    if (!def) continue;
    for (const pin of def.pins) {
      const k = pinKey(comp.id, pin.id);
      const r = uf.find(k);
      if (!rootToNode.has(r)) {
        rootToNode.set(r, nextIdx++);
      }
      pinToNode.set(k, rootToNode.get(r)!);
    }
  }

  return {
    pinToNode,
    nodeCount: nextIdx,
    refNode: 0,
    connectedPins,
  };
}

interface InternalSolverPassResult {
  nodeVoltagesByIdx: number[];
  blownFuseIds: Set<string>;
  energizedRelayIds: Set<string>;
  psuEffectiveVoltages: Map<string, number>;
  psuCurrentLimitedIds: Set<string>;
}

/**
 * Executes iterative nonlinear MNA DC solve for a given circuit state.
 */
function runMnaSolver(
  components: PlacedComponent[],
  graph: NetGraph,
  forcedBlownFuses: Set<string>
): InternalSolverPassResult {
  const N = graph.nodeCount;
  if (N <= 1) {
    return {
      nodeVoltagesByIdx: new Array(N).fill(0),
      blownFuseIds: new Set(forcedBlownFuses),
      energizedRelayIds: new Set(),
      psuEffectiveVoltages: new Map(),
      psuCurrentLimitedIds: new Set(),
    };
  }

  // Track nonlinear states across iterations
  const diodeConducting = new Map<string, boolean>();
  const relayEnergized = new Set<string>();
  const bjtConducting = new Map<string, number>(); // collector-emitter conductance
  const mosfetConducting = new Map<string, boolean>();
  const psuEffectiveVoltages = new Map<string, number>();
  const psuCurrentLimitedIds = new Set<string>();

  for (const c of components) {
    if (c.typeId === 'bench_psu') {
      psuEffectiveVoltages.set(c.id, numProp(c, 'voltage', 5.0));
    }
    if (c.typeId === 'diode_1n4007' || isLedType(c.typeId)) {
      diodeConducting.set(c.id, true); // optimistic start to find forward loops cleanly
    }
  }

  let voltages = new Array<number>(N).fill(0);

  const stampConductance = (G: number[][], a: number, b: number, g: number) => {
    if (a === b) return;
    if (a > 0) G[a - 1][a - 1] += g;
    if (b > 0) G[b - 1][b - 1] += g;
    if (a > 0 && b > 0) {
      G[a - 1][b - 1] -= g;
      G[b - 1][a - 1] -= g;
    }
  };

  const stampCurrent = (I: number[], fromNode: number, toNode: number, current: number) => {
    // Positive current enters toNode and leaves fromNode
    if (fromNode > 0) I[fromNode - 1] -= current;
    if (toNode > 0) I[toNode - 1] += current;
  };

  const stampThevenin = (
    G: number[][],
    I: number[],
    posNode: number,
    negNode: number,
    vThev: number,
    rThev: number
  ) => {
    const g = 1 / Math.max(1e-4, rThev);
    stampConductance(G, posNode, negNode, g);
    stampCurrent(I, negNode, posNode, vThev * g);
  };

  const getNode = (compId: string, pinId: string): number =>
    graph.pinToNode.get(pinKey(compId, pinId)) ?? 0;

  const maxIter = 18;
  for (let iter = 0; iter < maxIter; iter++) {
    const dim = N - 1;
    const G: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
    const I = new Array<number>(dim).fill(0);

    // Tiny bleed conductance on every non-ref node to guarantee non-singular matrix
    for (let i = 0; i < dim; i++) {
      G[i][i] += G_BLEED;
    }

    for (const comp of components) {
      const type = comp.typeId;

      if (isVoltageSourceType(type)) {
        const nPos = getNode(comp.id, 'pos');
        const nNeg = getNode(comp.id, 'neg');
        const enabled = type === 'bench_psu' ? boolProp(comp, 'outputEnabled', true) : true;
        if (!enabled) {
          stampConductance(G, nPos, nNeg, G_OPEN);
        } else {
          const vTarget =
            type === 'bench_psu'
              ? psuEffectiveVoltages.get(comp.id) ?? numProp(comp, 'voltage', 5.0)
              : numProp(comp, 'voltage', type === 'battery_9v' ? 9 : type === 'battery_18650' ? 3.7 : 5);
          const rInt = Math.max(0.02, numProp(comp, 'internalResistance', 0.5));
          stampThevenin(G, I, nPos, nNeg, vTarget, rInt);
        }
      } else if (type === 'resistor' || type === 'smd_resistor') {
        const r = Math.max(0.1, numProp(comp, 'resistance', 330));
        stampConductance(G, getNode(comp.id, 'p1'), getNode(comp.id, 'p2'), 1 / r);
      } else if (type === 'thermistor') {
        const r = computeThermistorOhms(comp);
        stampConductance(G, getNode(comp.id, 'p1'), getNode(comp.id, 'p2'), 1 / r);
      } else if (type === 'potentiometer') {
        const total = Math.max(10, numProp(comp, 'resistance', 10000));
        const pos = Math.min(0.995, Math.max(0.005, numProp(comp, 'position', 0.5)));
        const r1 = total * pos;
        const r2 = total * (1 - pos);
        const nCcw = getNode(comp.id, 'ccw');
        const nW = getNode(comp.id, 'wiper');
        const nCw = getNode(comp.id, 'cw');
        stampConductance(G, nCcw, nW, 1 / r1);
        stampConductance(G, nW, nCw, 1 / r2);
      } else if (type === 'capacitor_ceramic') {
        stampConductance(G, getNode(comp.id, 'p1'), getNode(comp.id, 'p2'), G_OPEN);
      } else if (type === 'capacitor_electrolytic') {
        stampConductance(G, getNode(comp.id, 'pos'), getNode(comp.id, 'neg'), G_OPEN);
      } else if (type === 'inductor') {
        const dcr = Math.max(0.02, numProp(comp, 'dcrOhm', 0.1));
        stampConductance(G, getNode(comp.id, 'p1'), getNode(comp.id, 'p2'), 1 / dcr);
      } else if (type === 'switch_spst' || type === 'button_tactile') {
        const closed = boolProp(comp, 'closed', true);
        const g = closed ? 1 / R_WIRE_CLOSED : G_OPEN;
        stampConductance(G, getNode(comp.id, 'p1'), getNode(comp.id, 'p2'), g);
      } else if (type === 'fuse') {
        const blown = boolProp(comp, 'blown', false) || forcedBlownFuses.has(comp.id);
        const g = blown ? G_OPEN : 1 / 0.1;
        stampConductance(G, getNode(comp.id, 'p1'), getNode(comp.id, 'p2'), g);
      } else if (type === 'motor_dc') {
        const r = Math.max(2, numProp(comp, 'resistanceOhm', 30));
        stampConductance(G, getNode(comp.id, 'pos'), getNode(comp.id, 'neg'), 1 / r);
      } else if (type === 'fan_12v') {
        const nPos = getNode(comp.id, 'pos');
        const nNeg = getNode(comp.id, 'neg');
        const vDiff = voltages[nPos] - voltages[nNeg];
        const r = Math.max(10, numProp(comp, 'resistanceOhm', 120));
        // BLDC fan internal driver blocks reverse current (until avalanche)
        if (iter === 0 || vDiff >= 0) {
          stampConductance(G, nPos, nNeg, 1 / r);
        } else {
          stampConductance(G, nPos, nNeg, G_OPEN);
        }
      } else if (type === 'speaker_8ohm') {
        const r = Math.max(2, numProp(comp, 'impedanceOhm', 8));
        stampConductance(G, getNode(comp.id, 'pos'), getNode(comp.id, 'neg'), 1 / r);
      } else if (type === 'diode_1n4007' || isLedType(type)) {
        const nA = getNode(comp.id, 'anode');
        const nK = getNode(comp.id, 'cathode');
        const vf = numProp(comp, 'forwardVoltage', type === 'diode_1n4007' ? 0.7 : 2.0);
        const isOn = diodeConducting.get(comp.id) ?? false;
        if (isOn) {
          // Forward conduction: V_A - V_K = Vf + I * R_on  => Norton: G_on and I_s = Vf * G_on from A -> K
          const rOn = type === 'diode_1n4007' ? 2.5 : 15;
          const gOn = 1 / rOn;
          stampConductance(G, nA, nK, gOn);
          // Positive current pushed from K to A raises V_A relative to V_K by Vf
          stampCurrent(I, nK, nA, vf * gOn);
        } else {
          stampConductance(G, nA, nK, G_OPEN);
        }
      } else if (type === 'relay_5v') {
        const nC1 = getNode(comp.id, 'coil1');
        const nC2 = getNode(comp.id, 'coil2');
        const rCoil = Math.max(20, numProp(comp, 'coilResistanceOhm', 125));
        stampConductance(G, nC1, nC2, 1 / rCoil);

        const nCom = getNode(comp.id, 'com');
        const nNc = getNode(comp.id, 'nc');
        const nNo = getNode(comp.id, 'no');
        const on = relayEnergized.has(comp.id);
        stampConductance(G, nCom, nNo, on ? 1 / R_WIRE_CLOSED : G_OPEN);
        stampConductance(G, nCom, nNc, on ? G_OPEN : 1 / R_WIRE_CLOSED);
      } else if (type === 'transistor_2n2222') {
        const nB = getNode(comp.id, 'b');
        const nC = getNode(comp.id, 'c');
        const nE = getNode(comp.id, 'e');
        const vbe = voltages[nB] - voltages[nE];
        const vbeOn = numProp(comp, 'vbeOn', 0.65);
        if (iter === 0 || vbe >= vbeOn - 0.05) {
          const rBe = 120;
          stampConductance(G, nB, nE, 1 / rBe);
          stampCurrent(I, nE, nB, vbeOn / rBe);
        } else {
          stampConductance(G, nB, nE, G_OPEN);
        }
        const gCe = bjtConducting.get(comp.id) ?? G_OPEN;
        stampConductance(G, nC, nE, gCe);
      } else if (type === 'mosfet_irf540n') {
        const nG = getNode(comp.id, 'g');
        const nD = getNode(comp.id, 'd');
        const nS = getNode(comp.id, 's');
        stampConductance(G, nG, nS, 1e-7); // High-impedance insulated gate
        const on = mosfetConducting.get(comp.id) ?? false;
        const rds = Math.max(0.04, numProp(comp, 'rdsOn', 0.044));
        if (on) {
          stampConductance(G, nD, nS, 1 / rds);
        } else {
          // Body diode S -> D if V_S - V_D > 0.65
          if (voltages[nS] - voltages[nD] > 0.65) {
            const gBody = 1 / 2.0;
            stampConductance(G, nS, nD, gBody);
            stampCurrent(I, nD, nS, 0.65 * gBody);
          } else {
            stampConductance(G, nD, nS, G_OPEN);
          }
        }
      } else if (type === 'reg_lm7805') {
        const nIn = getNode(comp.id, 'in');
        const nGnd = getNode(comp.id, 'gnd');
        const nOut = getNode(comp.id, 'out');
        const vIn = voltages[nIn] - voltages[nGnd];
        const vTarget = numProp(comp, 'outputVoltage', 5.0);
        const vDrop = numProp(comp, 'dropoutVoltage', 2.0);
        // Quiescent ground draw (~5mA equivalent)
        stampConductance(G, nIn, nGnd, 1 / 1200);
        if (iter === 0 || vIn >= vTarget + vDrop) {
          stampThevenin(G, I, nOut, nGnd, vTarget, 0.25);
        } else if (vIn > vDrop) {
          stampThevenin(G, I, nOut, nGnd, Math.max(0, vIn - vDrop), 0.5);
        } else {
          stampConductance(G, nOut, nGnd, G_OPEN);
        }
      } else if (type === 'buck_lm2596') {
        const nInP = getNode(comp.id, 'in_pos');
        const nInN = getNode(comp.id, 'in_neg');
        const nOutP = getNode(comp.id, 'out_pos');
        const nOutN = getNode(comp.id, 'out_neg');
        stampConductance(G, nInN, nOutN, 1 / 0.05); // common ground
        const vIn = voltages[nInP] - voltages[nInN];
        const vTarget = numProp(comp, 'outputVoltage', 3.3);
        stampConductance(G, nInP, nInN, 1 / 2000);
        if (iter === 0 || vIn >= vTarget + 1.2) {
          stampThevenin(G, I, nOutP, nOutN, Math.min(vTarget, Math.max(0, vIn - 1.2)), 0.2);
        } else {
          stampConductance(G, nOutP, nOutN, G_OPEN);
        }
      } else if (type === 'ic_ne555') {
        const nVcc = getNode(comp.id, 'vcc');
        const nGnd = getNode(comp.id, 'gnd');
        const nOut = getNode(comp.id, 'out');
        const nRst = getNode(comp.id, 'reset');
        const vSup = voltages[nVcc] - voltages[nGnd];
        const rstVoltage = voltages[nRst] - voltages[nGnd];
        stampConductance(G, nVcc, nGnd, 1 / 1000); // ~5mA supply current
        const resetActiveLow =
          graph.connectedPins.has(pinKey(comp.id, 'reset')) && rstVoltage < 0.8;
        if (vSup >= 4.5 && vSup <= 16.5 && !resetActiveLow) {
          const duty = Math.min(0.95, Math.max(0.05, numProp(comp, 'dutyCycle', 0.5)));
          // DC average voltage of the square wave output
          stampThevenin(G, I, nOut, nGnd, (vSup - 1.2) * duty, 15);
        } else {
          stampConductance(G, nOut, nGnd, 1 / 50);
        }
      }
    }

    const solved = solveLinearSystem(G, I);
    const nextVoltages = [0, ...solved];

    // Update nonlinear states & check convergence
    let stateChanged = false;
    let maxDeltaV = 0;
    for (let i = 0; i < N; i++) {
      maxDeltaV = Math.max(maxDeltaV, Math.abs(nextVoltages[i] - voltages[i]));
    }
    voltages = nextVoltages;

    for (const comp of components) {
      const type = comp.typeId;
      if (type === 'diode_1n4007' || isLedType(type)) {
        const nA = getNode(comp.id, 'anode');
        const nK = getNode(comp.id, 'cathode');
        const vf = numProp(comp, 'forwardVoltage', type === 'diode_1n4007' ? 0.7 : 2.0);
        const rOn = type === 'diode_1n4007' ? 2.5 : 15;
        const vDiff = voltages[nA] - voltages[nK];
        const wasOn = diodeConducting.get(comp.id) ?? false;
        let shouldBeOn = wasOn;
        if (wasOn) {
          const iForward = (vDiff - vf) / rOn;
          if (iForward < -1e-6) shouldBeOn = false;
        } else {
          if (vDiff > vf + 0.01) shouldBeOn = true;
        }
        if (shouldBeOn !== wasOn) {
          diodeConducting.set(comp.id, shouldBeOn);
          stateChanged = true;
        }
      } else if (type === 'relay_5v') {
        const nC1 = getNode(comp.id, 'coil1');
        const nC2 = getNode(comp.id, 'coil2');
        const vCoil = Math.abs(voltages[nC1] - voltages[nC2]);
        const vRated = numProp(comp, 'coilVoltageV', 5.0);
        const wasOn = relayEnergized.has(comp.id);
        const shouldBeOn = vCoil >= vRated * 0.7;
        if (shouldBeOn !== wasOn) {
          if (shouldBeOn) relayEnergized.add(comp.id);
          else relayEnergized.delete(comp.id);
          stateChanged = true;
        }
      } else if (type === 'transistor_2n2222') {
        const nB = getNode(comp.id, 'b');
        const nC = getNode(comp.id, 'c');
        const nE = getNode(comp.id, 'e');
        const vbe = voltages[nB] - voltages[nE];
        const vce = voltages[nC] - voltages[nE];
        const vbeOn = numProp(comp, 'vbeOn', 0.65);
        const hfe = numProp(comp, 'hfe', 100);
        const ib = vbe > vbeOn ? (vbe - vbeOn) / 120 : 0;
        let targetG = G_OPEN;
        if (ib > 1e-5 && vce > 0.05) {
          const maxIc = ib * hfe;
          const satR = 1.5;
          const activeR = vce / Math.max(1e-6, maxIc);
          targetG = 1 / Math.max(satR, Math.min(1e6, activeR));
        }
        const prevG = bjtConducting.get(comp.id) ?? G_OPEN;
        if (Math.abs(targetG - prevG) / Math.max(1e-6, prevG) > 0.15) {
          bjtConducting.set(comp.id, prevG * 0.4 + targetG * 0.6);
          stateChanged = true;
        }
      } else if (type === 'mosfet_irf540n') {
        const nG = getNode(comp.id, 'g');
        const nS = getNode(comp.id, 's');
        const vgs = voltages[nG] - voltages[nS];
        const vth = numProp(comp, 'vgsThreshold', 3.5);
        const wasOn = mosfetConducting.get(comp.id) ?? false;
        const shouldBeOn = vgs >= vth;
        if (shouldBeOn !== wasOn) {
          mosfetConducting.set(comp.id, shouldBeOn);
          stateChanged = true;
        }
      } else if (type === 'bench_psu' && boolProp(comp, 'outputEnabled', true)) {
        const nPos = getNode(comp.id, 'pos');
        const nNeg = getNode(comp.id, 'neg');
        const vSet = numProp(comp, 'voltage', 5.0);
        const iLim = Math.max(0.05, numProp(comp, 'currentLimit', 1.0));
        const rInt = Math.max(0.02, numProp(comp, 'internalResistance', 0.05));
        const vEff = psuEffectiveVoltages.get(comp.id) ?? vSet;
        const vTerm = voltages[nPos] - voltages[nNeg];
        const iOut = (vEff - vTerm) / rInt;
        if (iOut > iLim * 1.03) {
          const rLoadEst = Math.max(0.01, vTerm / Math.max(1e-4, iOut));
          const clampedV = Math.min(vSet, iLim * (rLoadEst + rInt));
          psuEffectiveVoltages.set(comp.id, clampedV);
          psuCurrentLimitedIds.add(comp.id);
          stateChanged = true;
        }
      }
    }

    if (!stateChanged && maxDeltaV < 1e-4 && iter >= 2) {
      break;
    }
  }

  // Check if any intact fuses exceeded their current rating
  const newlyBlown = new Set<string>(forcedBlownFuses);
  for (const comp of components) {
    if (comp.typeId !== 'fuse') continue;
    if (boolProp(comp, 'blown', false) || newlyBlown.has(comp.id)) continue;
    const n1 = getNode(comp.id, 'p1');
    const n2 = getNode(comp.id, 'p2');
    const iFuse = Math.abs(voltages[n1] - voltages[n2]) / 0.1;
    const rating = Math.max(0.01, numProp(comp, 'ratingAmps', 1.0));
    if (iFuse > rating * 1.05) {
      newlyBlown.add(comp.id);
    }
  }

  return {
    nodeVoltagesByIdx: voltages,
    blownFuseIds: newlyBlown,
    energizedRelayIds: relayEnergized,
    psuEffectiveVoltages,
    psuCurrentLimitedIds,
  };
}

/**
 * Generates oscilloscope time-domain waveforms for DC rails, RC charging networks, and NE555 timers.
 */
function buildOscilloscopeWaveforms(
  components: PlacedComponent[],
  graph: NetGraph,
  nodeVoltagesByIdx: number[],
  componentMetrics: Record<string, ComponentSimMetrics>
): OscilloscopeChannelData[] {
  const channels: OscilloscopeChannelData[] = [];
  const getV = (compId: string, pinId: string) =>
    nodeVoltagesByIdx[graph.pinToNode.get(pinKey(compId, pinId)) ?? 0] ?? 0;

  // 1. Check for NE555 astable square wave output
  for (const comp of components) {
    if (comp.typeId === 'ic_ne555') {
      const vSup = getV(comp.id, 'vcc') - getV(comp.id, 'gnd');
      if (vSup >= 4.5 && vSup <= 16.5) {
        const freq = Math.max(1, numProp(comp, 'astableFreqHz', 10));
        const duty = Math.min(0.95, Math.max(0.05, numProp(comp, 'dutyCycle', 0.5)));
        const periodMs = 1000 / freq;
        const totalMs = periodMs * 3;
        const samples: WaveformSample[] = [];
        const vHigh = Math.max(0, vSup - 1.2);
        const steps = 120;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * totalMs;
          const phase = (t % periodMs) / periodMs;
          samples.push({ timeMs: Number(t.toFixed(2)), voltage: phase < duty ? vHigh : 0.1 });
        }
        channels.push({
          label: `${comp.designator} Pin 3 (OUT)`,
          nodeId: pinKey(comp.id, 'out'),
          samples,
          vMin: 0.1,
          vMax: vHigh,
          vAvg: vHigh * duty,
          frequencyHz: freq,
          waveformType: 'PWM_ASTABLE',
        });
      }
    }
  }

  // 2. Check for RC charging curve if both capacitor and resistor exist
  const caps = components.filter(
    (c) => c.typeId === 'capacitor_ceramic' || c.typeId === 'capacitor_electrolytic'
  );
  const resistors = components.filter(
    (c) => c.typeId === 'resistor' || c.typeId === 'smd_resistor'
  );
  for (const cap of caps.slice(0, 2)) {
    const p1 = cap.typeId === 'capacitor_electrolytic' ? 'pos' : 'p1';
    const p2 = cap.typeId === 'capacitor_electrolytic' ? 'neg' : 'p2';
    const vFinal = getV(cap.id, p1) - getV(cap.id, p2);
    if (Math.abs(vFinal) > 0.1) {
      const cF = numProp(cap, 'capacitanceUf', 100) * 1e-6;
      const rEq = resistors.length > 0 ? numProp(resistors[0], 'resistance', 1000) : 1000;
      const tauMs = Math.max(0.5, rEq * cF * 1000);
      const totalMs = tauMs * 5;
      const samples: WaveformSample[] = [];
      for (let i = 0; i <= 80; i++) {
        const t = (i / 80) * totalMs;
        const v = vFinal * (1 - Math.exp(-t / tauMs));
        samples.push({ timeMs: Number(t.toFixed(2)), voltage: Number(v.toFixed(3)) });
      }
      channels.push({
        label: `${cap.designator} RC Step (τ=${tauMs.toFixed(1)}ms)`,
        nodeId: pinKey(cap.id, p1),
        samples,
        vMin: 0,
        vMax: vFinal,
        vAvg: vFinal * 0.8,
        frequencyHz: 0,
        waveformType: 'RC_STEP',
      });
    }
  }

  // 3. Add primary DC supply rail & first load node if room
  for (const comp of components) {
    if (channels.length >= 3) break;
    if (isVoltageSourceType(comp.typeId)) {
      const vRail = getV(comp.id, 'pos') - getV(comp.id, 'neg');
      const samples: WaveformSample[] = Array.from({ length: 41 }, (_, i) => ({
        timeMs: i * 2.5,
        voltage: Number(vRail.toFixed(3)),
      }));
      channels.push({
        label: `${comp.designator} Supply Rail`,
        nodeId: pinKey(comp.id, 'pos'),
        samples,
        vMin: vRail,
        vMax: vRail,
        vAvg: vRail,
        frequencyHz: 0,
        waveformType: 'DC',
      });
    }
  }

  // Add active LED or Regulator output trace
  for (const comp of components) {
    if (channels.length >= 4) break;
    if (isLedType(comp.typeId) || comp.typeId === 'reg_lm7805' || comp.typeId === 'buck_lm2596') {
      const m = componentMetrics[comp.id];
      const pin = isLedType(comp.typeId)
        ? 'anode'
        : comp.typeId === 'reg_lm7805'
        ? 'out'
        : 'out_pos';
      const vNode = getV(comp.id, pin);
      const samples: WaveformSample[] = Array.from({ length: 41 }, (_, i) => ({
        timeMs: i * 2.5,
        voltage: Number(vNode.toFixed(3)),
      }));
      channels.push({
        label: `${comp.designator} (${m?.statusLabel ?? 'Node'})`,
        nodeId: pinKey(comp.id, pin),
        samples,
        vMin: vNode,
        vMax: vNode,
        vAvg: vNode,
        frequencyHz: 0,
        waveformType: 'DC',
      });
    }
  }

  return channels;
}

/**
 * Main deterministic circuit simulation entry point — invoked ONLY when user presses START TEST.
 */
export function simulateCircuit(
  components: PlacedComponent[],
  wires: WireConnection[],
  activeChallenge?: LearningChallenge | null
): SimulationResult {
  const timestamp = new Date().toLocaleTimeString();

  if (components.length === 0) {
    return {
      timestamp,
      ranSuccessfully: true,
      hasPowerSource: false,
      totalSourceCurrent: 0,
      totalPowerDissipated: 0,
      nodeVoltages: {},
      componentMetrics: {},
      issues: [
        {
          id: 'empty_board',
          severity: 'info',
          code: 'OPEN_CIRCUIT',
          title: 'Workspace is empty',
          detail: 'Drag components from the left inventory onto the canvas and connect wires between pins before pressing START TEST.',
          componentIds: [],
        },
      ],
      summaryText: 'No components placed on the workbench.',
      waveforms: [],
    };
  }

  const graph = buildNetGraph(components, wires);
  const powerSources = components.filter(
    (c) =>
      isVoltageSourceType(c.typeId) &&
      (c.typeId !== 'bench_psu' || boolProp(c, 'outputEnabled', true))
  );
  const hasPowerSource = powerSources.length > 0;

  // Pass 1: Solve with intact fuses
  let pass = runMnaSolver(components, graph, new Set());
  // Pass 2: If any fuses blew under overcurrent, re-solve with blown fuses open!
  if (pass.blownFuseIds.size > 0) {
    pass = runMnaSolver(components, graph, pass.blownFuseIds);
  }

  const getV = (compId: string, pinId: string): number => {
    const idx = graph.pinToNode.get(pinKey(compId, pinId));
    if (idx === undefined) return 0;
    return pass.nodeVoltagesByIdx[idx] ?? 0;
  };

  const nodeVoltages: Record<string, number> = {};
  for (const [k, idx] of graph.pinToNode.entries()) {
    nodeVoltages[k] = Number((pass.nodeVoltagesByIdx[idx] ?? 0).toFixed(4));
  }

  const componentMetrics: Record<string, ComponentSimMetrics> = {};
  const issues: CircuitDiagnosticIssue[] = [];
  let totalSourceCurrent = 0;
  let totalPowerDissipated = 0;

  if (!hasPowerSource) {
    issues.push({
      id: 'no_power',
      severity: 'warning',
      code: 'OPEN_CIRCUIT',
      title: 'No active DC power source detected',
      detail: 'Add an active battery, USB power module, or enabled Bench PSU to energize the circuit.',
      componentIds: [],
    });
  }

  for (const comp of components) {
    const def = getComponentDef(comp.typeId);
    if (!def) continue;

    const pinVoltages: Record<string, number> = {};
    let wiredPinCount = 0;
    for (const pin of def.pins) {
      pinVoltages[pin.id] = Number(getV(comp.id, pin.id).toFixed(3));
      if (graph.connectedPins.has(pinKey(comp.id, pin.id))) {
        wiredPinCount++;
      }
    }

    if (def.simulationSupport === 'inspection-only') {
      componentMetrics[comp.id] = {
        componentId: comp.id,
        designator: comp.designator,
        typeId: comp.typeId,
        voltageDrop: 0,
        current: 0,
        power: 0,
        pinVoltages,
        status: 'inspection-only',
        statusLabel: 'Inspection only',
      };
      issues.push({
        id: `insp_${comp.id}`,
        severity: 'info',
        code: 'INSPECTION_ONLY',
        title: `${comp.designator} (${def.shortName}) is educational inspection only`,
        detail: def.simulationNotes,
        componentIds: [comp.id],
      });
      continue;
    }

    if (wiredPinCount === 0) {
      issues.push({
        id: `disc_${comp.id}`,
        severity: 'warning',
        code: 'DISCONNECTED',
        title: `${comp.designator} (${def.shortName}) is disconnected`,
        detail: 'No wires are attached to this component.',
        componentIds: [comp.id],
      });
    } else if (wiredPinCount === 1 && def.pins.length >= 2) {
      issues.push({
        id: `open_${comp.id}`,
        severity: 'warning',
        code: 'OPEN_CIRCUIT',
        title: `${comp.designator} (${def.shortName}) has an open return path`,
        detail: 'Only one terminal is wired; current requires a closed loop.',
        componentIds: [comp.id],
      });
    }

    // Per-component electrical metrics & rating violation checks
    let vDrop = 0;
    let current = 0;
    let power = 0;
    let status: ComponentSimMetrics['status'] = 'nominal';
    let statusLabel = 'Nominal';
    let ledBrightness: number | undefined;
    let ledBurnedOut: boolean | undefined;
    let motorRpm: number | undefined;
    let motorDirection: ComponentSimMetrics['motorDirection'];
    let relayEnergized: boolean | undefined;
    let fuseBlown: boolean | undefined;
    let overheated = false;
    let reverseBiased = false;

    const type = comp.typeId;

    if (isVoltageSourceType(type)) {
      const enabled = type === 'bench_psu' ? boolProp(comp, 'outputEnabled', true) : true;
      const vSet = numProp(comp, 'voltage', type === 'battery_9v' ? 9 : type === 'battery_18650' ? 3.7 : 5);
      const vEff = type === 'bench_psu' ? pass.psuEffectiveVoltages.get(comp.id) ?? vSet : vSet;
      const rInt = Math.max(0.02, numProp(comp, 'internalResistance', 0.5));
      vDrop = getV(comp.id, 'pos') - getV(comp.id, 'neg');
      current = enabled ? (vEff - vDrop) / rInt : 0;
      power = Math.abs(vDrop * current);
      totalSourceCurrent += Math.max(0, current);

      if (!enabled) {
        status = 'inactive';
        statusLabel = 'Output OFF';
      } else if (type === 'bench_psu' && pass.psuCurrentLimitedIds.has(comp.id)) {
        status = 'warning';
        statusLabel = `CC Limited (${numProp(comp, 'currentLimit', 1.0).toFixed(2)} A)`;
        issues.push({
          id: `cc_${comp.id}`,
          severity: 'warning',
          code: 'OVERCURRENT',
          title: `${comp.designator} entered Constant-Current (CC) limit`,
          detail: `Load attempted to draw more than the ${numProp(comp, 'currentLimit', 1.0).toFixed(2)} A current limit; output voltage folded back to ${vDrop.toFixed(2)} V.`,
          componentIds: [comp.id],
        });
      } else {
        const maxSafeA = type === 'battery_9v' ? 1.5 : type === 'battery_18650' ? 15 : 2.5;
        const directShort =
          graph.pinToNode.get(pinKey(comp.id, 'pos')) ===
          graph.pinToNode.get(pinKey(comp.id, 'neg'));
        if (directShort || current > maxSafeA) {
          status = 'fault';
          statusLabel = 'SHORT CIRCUIT';
          overheated = true;
          issues.push({
            id: `short_${comp.id}`,
            severity: 'error',
            code: 'SHORT_CIRCUIT',
            title: `Short circuit / severe overcurrent on ${comp.designator}`,
            detail: directShort
              ? 'Positive and negative terminals are shorted together directly with near-zero resistance.'
              : `Source current reached ${current.toFixed(2)} A (safe continuous limit ≈ ${maxSafeA} A), collapsing terminal voltage to ${vDrop.toFixed(2)} V.`,
            componentIds: [comp.id],
          });
        } else {
          statusLabel = `${vDrop.toFixed(2)} V · ${(current * 1000).toFixed(1)} mA`;
        }
      }
    } else if (type === 'resistor' || type === 'smd_resistor' || type === 'thermistor') {
      const r =
        type === 'thermistor'
          ? computeThermistorOhms(comp)
          : Math.max(0.1, numProp(comp, 'resistance', 330));
      vDrop = getV(comp.id, 'p1') - getV(comp.id, 'p2');
      current = vDrop / r;
      power = (vDrop * vDrop) / r;
      totalPowerDissipated += power;
      const ratingW = numProp(comp, 'powerRatingW', type === 'smd_resistor' ? 0.1 : 0.25);
      if (power > ratingW * 1.15) {
        status = 'fault';
        statusLabel = `OVERPOWER (${power.toFixed(2)} W)`;
        overheated = true;
        issues.push({
          id: `ovr_p_${comp.id}`,
          severity: 'error',
          code: 'OVERPOWER',
          title: `${comp.designator} exceeded power rating`,
          detail: `Dissipating ${(power * 1000).toFixed(1)} mW across ${r.toFixed(0)} Ω (rated for ${(ratingW * 1000).toFixed(0)} mW). Use a higher resistance or higher wattage resistor.`,
          componentIds: [comp.id],
        });
      } else {
        statusLabel = `${(Math.abs(current) * 1000).toFixed(2)} mA · ${(power * 1000).toFixed(1)} mW`;
      }
    } else if (type === 'potentiometer') {
      const total = Math.max(10, numProp(comp, 'resistance', 10000));
      const pos = Math.min(0.995, Math.max(0.005, numProp(comp, 'position', 0.5)));
      const v1 = getV(comp.id, 'ccw') - getV(comp.id, 'wiper');
      const v2 = getV(comp.id, 'wiper') - getV(comp.id, 'cw');
      const i1 = v1 / (total * pos);
      const i2 = v2 / (total * (1 - pos));
      vDrop = getV(comp.id, 'wiper');
      current = Math.max(Math.abs(i1), Math.abs(i2));
      power = (v1 * v1) / (total * pos) + (v2 * v2) / (total * (1 - pos));
      totalPowerDissipated += power;
      statusLabel = `Wiper ${vDrop.toFixed(2)} V`;
    } else if (type === 'capacitor_ceramic' || type === 'capacitor_electrolytic') {
      const pPos = type === 'capacitor_electrolytic' ? 'pos' : 'p1';
      const pNeg = type === 'capacitor_electrolytic' ? 'neg' : 'p2';
      vDrop = getV(comp.id, pPos) - getV(comp.id, pNeg);
      current = 0;
      const ratedV = numProp(comp, 'voltageRatingV', 25);
      if (type === 'capacitor_electrolytic' && vDrop < -0.5) {
        status = 'fault';
        reverseBiased = true;
        statusLabel = `REVERSE POLARITY (${vDrop.toFixed(2)} V)`;
        issues.push({
          id: `rev_cap_${comp.id}`,
          severity: 'error',
          code: 'REVERSE_POLARITY',
          title: `Electrolytic capacitor ${comp.designator} is reverse-polarized`,
          detail: `Measured ${vDrop.toFixed(2)} V across (+) to (−). Polarized aluminum electrolytics vent or fail violently under reverse bias.`,
          componentIds: [comp.id],
        });
      } else if (Math.abs(vDrop) > ratedV) {
        status = 'fault';
        statusLabel = `OVERVOLTAGE (${Math.abs(vDrop).toFixed(1)} V)`;
        issues.push({
          id: `ov_cap_${comp.id}`,
          severity: 'error',
          code: 'OVERVOLTAGE',
          title: `${comp.designator} exceeded voltage rating`,
          detail: `Applied ${Math.abs(vDrop).toFixed(2)} V exceeds rated ${ratedV} V dielectric limit.`,
          componentIds: [comp.id],
        });
      } else {
        statusLabel = `Charged ${vDrop.toFixed(2)} V (DC open)`;
      }
    } else if (type === 'inductor') {
      const dcr = Math.max(0.02, numProp(comp, 'dcrOhm', 0.1));
      vDrop = getV(comp.id, 'p1') - getV(comp.id, 'p2');
      current = vDrop / dcr;
      power = Math.abs(vDrop * current);
      totalPowerDissipated += power;
      statusLabel = `${(Math.abs(current) * 1000).toFixed(1)} mA (DC)`;
    } else if (type === 'switch_spst' || type === 'button_tactile') {
      const closed = boolProp(comp, 'closed', true);
      vDrop = getV(comp.id, 'p1') - getV(comp.id, 'p2');
      current = closed ? vDrop / R_WIRE_CLOSED : 0;
      status = closed ? 'nominal' : 'inactive';
      statusLabel = closed ? `Closed (${(Math.abs(current) * 1000).toFixed(1)} mA)` : 'Open circuit';
    } else if (type === 'fuse') {
      const preBlown = boolProp(comp, 'blown', false);
      fuseBlown = preBlown || pass.blownFuseIds.has(comp.id);
      vDrop = getV(comp.id, 'p1') - getV(comp.id, 'p2');
      current = fuseBlown ? 0 : vDrop / 0.1;
      if (fuseBlown) {
        status = 'fault';
        statusLabel = 'FUSE BLOWN (OPEN)';
        issues.push({
          id: `fuse_${comp.id}`,
          severity: 'error',
          code: 'BLOWN_FUSE',
          title: `Fuse ${comp.designator} blew open`,
          detail: preBlown
            ? 'Fuse was configured in a pre-blown state.'
            : `Circuit current exceeded the ${numProp(comp, 'ratingAmps', 1.0)} A fuse rating; filament melted open to protect the circuit.`,
          componentIds: [comp.id],
        });
      } else {
        statusLabel = `Intact (${(Math.abs(current) * 1000).toFixed(1)} mA)`;
      }
    } else if (isLedType(type)) {
      const vf = numProp(comp, 'forwardVoltage', 2.0);
      const nomMa = numProp(comp, 'nominalCurrentMa', 20);
      const maxMa = numProp(comp, 'maxCurrentMa', 30);
      vDrop = getV(comp.id, 'anode') - getV(comp.id, 'cathode');
      if (vDrop > vf) {
        current = (vDrop - vf) / 15;
      } else {
        current = 0;
      }
      const currentMa = current * 1000;
      power = Math.max(0, vDrop * current);
      totalPowerDissipated += power;

      if (vDrop < -0.5) {
        status = 'warning';
        reverseBiased = true;
        ledBrightness = 0;
        statusLabel = `Reverse Biased (${vDrop.toFixed(2)} V)`;
        issues.push({
          id: `rev_led_${comp.id}`,
          severity: 'warning',
          code: 'REVERSE_POLARITY',
          title: `${comp.designator} is reverse-polarized`,
          detail: `Anode is ${Math.abs(vDrop).toFixed(2)} V lower than Cathode. Reverse the LED orientation or swap its leads so current flows Anode (+) → Cathode (−).`,
          componentIds: [comp.id],
        });
      } else if (currentMa > maxMa) {
        status = 'fault';
        ledBurnedOut = true;
        ledBrightness = 0;
        overheated = true;
        statusLabel = `BURNED OUT (${currentMa.toFixed(0)} mA > ${maxMa} mA)`;
        issues.push({
          id: `burn_led_${comp.id}`,
          severity: 'error',
          code: 'OVERCURRENT',
          title: `${comp.designator} burned out from excessive current`,
          detail: `Calculated forward current ${currentMa.toFixed(1)} mA exceeds the ${maxMa} mA absolute maximum. Add a series current-limiting resistor (R = (Vs − Vf) / If).`,
          componentIds: [comp.id],
        });
      } else if (currentMa >= 1.5) {
        ledBrightness = Math.min(1, currentMa / nomMa);
        status = 'nominal';
        statusLabel = `Illuminated (${currentMa.toFixed(1)} mA)`;
      } else {
        ledBrightness = 0;
        status = 'inactive';
        statusLabel = vDrop > 0.1 ? `Below Vf (${vDrop.toFixed(2)} V < ${vf} V)` : 'Off (0 mA)';
        if (vDrop > 0.2 && vDrop < vf && wiredPinCount >= 2 && hasPowerSource) {
          issues.push({
            id: `uv_led_${comp.id}`,
            severity: 'info',
            code: 'UNDER_VOLTAGE',
            title: `${comp.designator} voltage is below turn-on threshold`,
            detail: `Measured ${vDrop.toFixed(2)} V across ${comp.designator}, which requires ~${vf.toFixed(1)} V forward voltage to emit light.`,
            componentIds: [comp.id],
          });
        }
      }
    } else if (type === 'diode_1n4007') {
      const vf = numProp(comp, 'forwardVoltage', 0.7);
      vDrop = getV(comp.id, 'anode') - getV(comp.id, 'cathode');
      current = vDrop > vf ? (vDrop - vf) / 2.5 : 0;
      power = Math.max(0, vDrop * current);
      totalPowerDissipated += power;
      const maxA = numProp(comp, 'maxCurrentA', 1.0);
      if (current > maxA) {
        status = 'fault';
        overheated = true;
        statusLabel = `OVERCURRENT (${current.toFixed(2)} A)`;
        issues.push({
          id: `ov_d_${comp.id}`,
          severity: 'error',
          code: 'OVERCURRENT',
          title: `${comp.designator} exceeded 1 A forward rating`,
          detail: `Current of ${current.toFixed(2)} A exceeds the 1N4007 rated 1.0 A limit.`,
          componentIds: [comp.id],
        });
      } else if (vDrop < -0.2) {
        reverseBiased = true;
        statusLabel = `Blocking (${vDrop.toFixed(2)} V)`;
      } else if (current > 0.0005) {
        statusLabel = `Conducting (${(current * 1000).toFixed(1)} mA)`;
      } else {
        status = 'inactive';
        statusLabel = 'Idle';
      }
    } else if (type === 'relay_5v') {
      const vCoil = getV(comp.id, 'coil1') - getV(comp.id, 'coil2');
      const rCoil = Math.max(20, numProp(comp, 'coilResistanceOhm', 125));
      vDrop = vCoil;
      current = vCoil / rCoil;
      power = Math.abs(vCoil * current);
      totalPowerDissipated += power;
      relayEnergized = pass.energizedRelayIds.has(comp.id);
      status = relayEnergized ? 'nominal' : 'inactive';
      statusLabel = relayEnergized
        ? `Energized (COM→NO · ${Math.abs(vCoil).toFixed(1)} V)`
        : `Resting (COM→NC · ${Math.abs(vCoil).toFixed(1)} V)`;
    } else if (type === 'motor_dc') {
      const r = Math.max(2, numProp(comp, 'resistanceOhm', 30));
      const ratedV = numProp(comp, 'ratedVoltageV', 12);
      vDrop = getV(comp.id, 'pos') - getV(comp.id, 'neg');
      current = vDrop / r;
      power = Math.abs(vDrop * current);
      totalPowerDissipated += power;
      if (Math.abs(vDrop) > ratedV * 1.35) {
        status = 'fault';
        overheated = true;
        motorRpm = Math.round((Math.abs(vDrop) / ratedV) * 4500);
        motorDirection = vDrop > 0 ? 'cw' : 'ccw';
        statusLabel = `OVERVOLTAGE (${Math.abs(vDrop).toFixed(1)} V)`;
        issues.push({
          id: `ov_m_${comp.id}`,
          severity: 'error',
          code: 'OVERVOLTAGE',
          title: `Motor ${comp.designator} exceeded rated voltage`,
          detail: `Applied ${Math.abs(vDrop).toFixed(1)} V exceeds ${ratedV} V rating.`,
          componentIds: [comp.id],
        });
      } else if (Math.abs(vDrop) >= 1.5) {
        motorRpm = Math.round((Math.abs(vDrop) / ratedV) * 4500);
        motorDirection = vDrop > 0 ? 'cw' : 'ccw';
        statusLabel = `Spinning ${motorDirection.toUpperCase()} (${motorRpm} RPM)`;
      } else {
        motorRpm = 0;
        motorDirection = 'stopped';
        status = 'inactive';
        statusLabel = 'Stopped';
      }
    } else if (type === 'fan_12v') {
      const r = Math.max(10, numProp(comp, 'resistanceOhm', 120));
      const ratedV = numProp(comp, 'ratedVoltageV', 12);
      vDrop = getV(comp.id, 'pos') - getV(comp.id, 'neg');
      if (vDrop < -0.5) {
        status = 'fault';
        reverseBiased = true;
        motorRpm = 0;
        motorDirection = 'stopped';
        statusLabel = 'REVERSE POLARITY FAULT';
        issues.push({
          id: `rev_fan_${comp.id}`,
          severity: 'error',
          code: 'REVERSE_POLARITY',
          title: `Brushless fan ${comp.designator} wired in reverse`,
          detail: 'BLDC cooling fans contain internal Hall-effect ICs that do not spin in reverse and can be damaged by reversed supply polarity.',
          componentIds: [comp.id],
        });
      } else if (vDrop >= 4.5) {
        current = vDrop / r;
        power = vDrop * current;
        totalPowerDissipated += power;
        motorRpm = Math.round((vDrop / ratedV) * 5800);
        motorDirection = 'cw';
        statusLabel = `Spinning (${motorRpm} RPM)`;
      } else {
        motorRpm = 0;
        motorDirection = 'stopped';
        status = 'inactive';
        statusLabel = vDrop > 0.5 ? `Below Start V (${vDrop.toFixed(1)} V)` : 'Stopped';
      }
    } else if (type === 'speaker_8ohm') {
      const r = Math.max(2, numProp(comp, 'impedanceOhm', 8));
      const pRate = numProp(comp, 'powerRatingW', 0.5);
      vDrop = getV(comp.id, 'pos') - getV(comp.id, 'neg');
      current = vDrop / r;
      power = (vDrop * vDrop) / r;
      totalPowerDissipated += power;
      if (power > pRate * 1.2) {
        status = 'fault';
        overheated = true;
        statusLabel = `COIL OVERLOAD (${power.toFixed(2)} W)`;
        issues.push({
          id: `ov_spk_${comp.id}`,
          severity: 'error',
          code: 'OVERPOWER',
          title: `Speaker ${comp.designator} voice coil overloaded by DC`,
          detail: `Sustained ${power.toFixed(2)} W DC across ${r} Ω exceeds ${pRate} W speaker limit.`,
          componentIds: [comp.id],
        });
      } else if (Math.abs(vDrop) > 0.1) {
        statusLabel = `Active (${(Math.abs(current) * 1000).toFixed(0)} mA)`;
      } else {
        status = 'inactive';
        statusLabel = 'Silent';
      }
    } else if (type === 'reg_lm7805' || type === 'buck_lm2596') {
      const pIn = type === 'reg_lm7805' ? 'in' : 'in_pos';
      const pGnd = type === 'reg_lm7805' ? 'gnd' : 'in_neg';
      const pOut = type === 'reg_lm7805' ? 'out' : 'out_pos';
      const vIn = getV(comp.id, pIn) - getV(comp.id, pGnd);
      const vOut = getV(comp.id, pOut) - getV(comp.id, pGnd);
      const vTarget = numProp(comp, 'outputVoltage', type === 'reg_lm7805' ? 5.0 : 3.3);
      vDrop = vOut;
      if (vIn < -0.5) {
        status = 'fault';
        reverseBiased = true;
        statusLabel = 'REVERSE INPUT';
        issues.push({
          id: `rev_reg_${comp.id}`,
          severity: 'error',
          code: 'REVERSE_POLARITY',
          title: `Regulator ${comp.designator} input polarity reversed`,
          detail: `Input voltage is ${vIn.toFixed(2)} V. Positive voltage regulators are destroyed by negative input supply.`,
          componentIds: [comp.id],
        });
      } else if (vIn < vTarget + 1.5 && vIn > 0.2) {
        status = 'warning';
        statusLabel = `Dropout (VIN ${vIn.toFixed(1)} V → VOUT ${vOut.toFixed(2)} V)`;
        issues.push({
          id: `drop_${comp.id}`,
          severity: 'warning',
          code: 'UNDER_VOLTAGE',
          title: `${comp.designator} input below dropout headroom`,
          detail: `Input ${vIn.toFixed(2)} V is too close to target ${vTarget.toFixed(1)} V to maintain regulation.`,
          componentIds: [comp.id],
        });
      } else {
        statusLabel = `Regulating ${vOut.toFixed(2)} V`;
      }
    } else if (type === 'transistor_2n2222') {
      const vbe = getV(comp.id, 'b') - getV(comp.id, 'e');
      const vce = getV(comp.id, 'c') - getV(comp.id, 'e');
      vDrop = vce;
      statusLabel =
        vbe >= 0.62 ? `Conducting (VBE ${vbe.toFixed(2)} V)` : `Cutoff (VBE ${vbe.toFixed(2)} V)`;
      if (vbe < 0.62) status = 'inactive';
    } else if (type === 'mosfet_irf540n') {
      const vgs = getV(comp.id, 'g') - getV(comp.id, 's');
      const vds = getV(comp.id, 'd') - getV(comp.id, 's');
      const vth = numProp(comp, 'vgsThreshold', 3.5);
      vDrop = vds;
      statusLabel =
        vgs >= vth
          ? `Channel ON (VGS ${vgs.toFixed(2)} V)`
          : `Channel OFF (VGS ${vgs.toFixed(2)} V < ${vth} V)`;
      if (vgs < vth) status = 'inactive';
    } else if (type === 'ic_ne555') {
      const vSup = getV(comp.id, 'vcc') - getV(comp.id, 'gnd');
      vDrop = vSup;
      if (vSup >= 4.5 && vSup <= 16.5) {
        statusLabel = `Oscillating ${numProp(comp, 'astableFreqHz', 10)} Hz`;
      } else if (vSup > 16.5) {
        status = 'fault';
        statusLabel = `OVERVOLTAGE (${vSup.toFixed(1)} V > 16V)`;
        issues.push({
          id: `ov_555_${comp.id}`,
          severity: 'error',
          code: 'OVERVOLTAGE',
          title: `NE555 ${comp.designator} supply exceeds 16 V max`,
          detail: `Measured ${vSup.toFixed(2)} V between VCC and GND.`,
          componentIds: [comp.id],
        });
      } else {
        status = 'inactive';
        statusLabel = `Unpowered (${vSup.toFixed(1)} V)`;
      }
    }

    componentMetrics[comp.id] = {
      componentId: comp.id,
      designator: comp.designator,
      typeId: comp.typeId,
      voltageDrop: Number(vDrop.toFixed(4)),
      current: Number(current.toFixed(5)),
      power: Number(power.toFixed(5)),
      pinVoltages,
      status,
      statusLabel,
      ledBrightness,
      ledBurnedOut,
      motorRpm,
      motorDirection,
      relayEnergized,
      fuseBlown,
      overheated,
      reverseBiased,
    };
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  let summaryText = '';
  if (errorCount > 0) {
    summaryText = `Simulation detected ${errorCount} critical fault${errorCount > 1 ? 's' : ''}${
      warnCount > 0 ? ` and ${warnCount} warning${warnCount > 1 ? 's' : ''}` : ''
    }. Total source current: ${(totalSourceCurrent * 1000).toFixed(1)} mA.`;
  } else if (warnCount > 0) {
    summaryText = `Circuit simulated with ${warnCount} warning${warnCount > 1 ? 's' : ''}. Total source current: ${(totalSourceCurrent * 1000).toFixed(1)} mA.`;
  } else {
    summaryText = `Circuit operating nominally. Total source current: ${(totalSourceCurrent * 1000).toFixed(2)} mA · Total power: ${(totalPowerDissipated * 1000).toFixed(1)} mW.`;
  }

  const waveforms = buildOscilloscopeWaveforms(
    components,
    graph,
    pass.nodeVoltagesByIdx,
    componentMetrics
  );

  const result: SimulationResult = {
    timestamp,
    ranSuccessfully: true,
    hasPowerSource,
    totalSourceCurrent,
    totalPowerDissipated,
    nodeVoltages,
    componentMetrics,
    issues,
    summaryText,
    waveforms,
  };

  if (activeChallenge) {
    const outcome = activeChallenge.evaluate(components, wires, result);
    result.challengeOutcome = {
      challengeId: activeChallenge.id,
      challengeTitle: activeChallenge.title,
      verdict: outcome.verdict,
      criteriaResults: outcome.criteriaResults,
    };
  }

  return result;
}

/**
 * Performs an interactive Digital Multimeter measurement between Red and Black probe targets.
 * - DC_V / DC_MA read from the active simulation result (requires START TEST first).
 * - RES_OHM / CONTINUITY / DIODE inject a safe unpowered 1V test current via MNA so users can measure resistance & continuity!
 */
export function measureWithMultimeter(
  mode: DmmMode,
  redTarget: { componentId: string; pinId: string } | null,
  blackTarget: { componentId: string; pinId: string } | null,
  components: PlacedComponent[],
  wires: WireConnection[],
  simResult: SimulationResult | null
): { value: string; unit: string; beep: boolean; note: string } {
  if (!redTarget || !blackTarget) {
    return { value: '---', unit: '', beep: false, note: 'Place both Red and Black probes on component pins.' };
  }

  const redKey = pinKey(redTarget.componentId, redTarget.pinId);
  const blackKey = pinKey(blackTarget.componentId, blackTarget.pinId);

  if (mode === 'DC_V') {
    if (!simResult) {
      return { value: '0.000', unit: 'V', beep: false, note: 'Press START TEST to energize circuit before measuring live DC voltage.' };
    }
    const vRed = simResult.nodeVoltages[redKey] ?? 0;
    const vBlk = simResult.nodeVoltages[blackKey] ?? 0;
    const diff = vRed - vBlk;
    return {
      value: diff.toFixed(3),
      unit: 'V DC',
      beep: false,
      note: `Node potential difference V(Red) − V(Black).`,
    };
  }

  if (mode === 'DC_MA') {
    if (!simResult) {
      return { value: '0.00', unit: 'mA', beep: false, note: 'Press START TEST to measure live branch current.' };
    }
    const mRed = simResult.componentMetrics[redTarget.componentId];
    const mBlk = simResult.componentMetrics[blackTarget.componentId];
    const m = redTarget.componentId === blackTarget.componentId ? mRed : mRed ?? mBlk;
    const ma = (m?.current ?? 0) * 1000;
    return {
      value: ma.toFixed(2),
      unit: 'mA',
      beep: false,
      note: `Measured branch current through ${m?.designator ?? 'component'}.`,
    };
  }

  if (mode === 'DIODE') {
    if (redTarget.componentId === blackTarget.componentId) {
      const comp = components.find((c) => c.id === redTarget.componentId);
      if (comp && (comp.typeId === 'diode_1n4007' || isLedType(comp.typeId))) {
        const vf = numProp(comp, 'forwardVoltage', comp.typeId === 'diode_1n4007' ? 0.68 : 2.0);
        if (redTarget.pinId === 'anode' && blackTarget.pinId === 'cathode') {
          return {
            value: vf.toFixed(3),
            unit: 'V (Vf)',
            beep: false,
            note: 'Forward-biased PN junction detected.',
          };
        }
        if (redTarget.pinId === 'cathode' && blackTarget.pinId === 'anode') {
          return {
            value: 'OL',
            unit: '',
            beep: false,
            note: 'Reverse-biased junction blocks DMM test current (normal).',
          };
        }
      }
    }
    return { value: 'OL', unit: '', beep: false, note: 'No single forward diode junction across selected pins.' };
  }

  // Passive RES_OHM or CONTINUITY test using dedicated 1A test-current injection with Black probe as reference
  const graph = buildNetGraph(components, wires);
  const nRed = graph.pinToNode.get(redKey);
  const nBlk = graph.pinToNode.get(blackKey);
  if (nRed === undefined || nBlk === undefined) {
    return { value: 'OL', unit: 'Ω', beep: false, note: 'Invalid probe target.' };
  }
  if (nRed === nBlk) {
    return {
      value: '0.05',
      unit: 'Ω',
      beep: mode === 'CONTINUITY',
      note: 'Direct electrical continuity (same node).',
    };
  }

  // Build passive conductance matrix with nBlk grounded as reference node
  const N = graph.nodeCount;
  const idxMap = new Map<number, number>();
  let dim = 0;
  for (let i = 0; i < N; i++) {
    if (i === nBlk) continue;
    idxMap.set(i, dim++);
  }
  const G: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
  const I = new Array<number>(dim).fill(0);
  for (let i = 0; i < dim; i++) G[i][i] += G_BLEED;

  const stamp = (a: number, b: number, g: number) => {
    const ia = idxMap.get(a);
    const ib = idxMap.get(b);
    if (ia !== undefined) G[ia][ia] += g;
    if (ib !== undefined) G[ib][ib] += g;
    if (ia !== undefined && ib !== undefined) {
      G[ia][ib] -= g;
      G[ib][ia] -= g;
    }
  };

  const getN = (cid: string, pid: string) => graph.pinToNode.get(pinKey(cid, pid)) ?? 0;

  for (const comp of components) {
    const t = comp.typeId;
    if (t === 'resistor' || t === 'smd_resistor') {
      stamp(getN(comp.id, 'p1'), getN(comp.id, 'p2'), 1 / Math.max(0.1, numProp(comp, 'resistance', 330)));
    } else if (t === 'thermistor') {
      stamp(getN(comp.id, 'p1'), getN(comp.id, 'p2'), 1 / computeThermistorOhms(comp));
    } else if (t === 'potentiometer') {
      const total = Math.max(10, numProp(comp, 'resistance', 10000));
      const pos = Math.min(0.995, Math.max(0.005, numProp(comp, 'position', 0.5)));
      stamp(getN(comp.id, 'ccw'), getN(comp.id, 'wiper'), 1 / (total * pos));
      stamp(getN(comp.id, 'wiper'), getN(comp.id, 'cw'), 1 / (total * (1 - pos)));
    } else if (t === 'inductor') {
      stamp(getN(comp.id, 'p1'), getN(comp.id, 'p2'), 1 / Math.max(0.02, numProp(comp, 'dcrOhm', 0.1)));
    } else if (t === 'switch_spst' || t === 'button_tactile') {
      if (boolProp(comp, 'closed', true)) stamp(getN(comp.id, 'p1'), getN(comp.id, 'p2'), 1 / R_WIRE_CLOSED);
    } else if (t === 'fuse') {
      const blown = boolProp(comp, 'blown', false) || simResult?.componentMetrics[comp.id]?.fuseBlown;
      if (!blown) stamp(getN(comp.id, 'p1'), getN(comp.id, 'p2'), 1 / 0.1);
    } else if (t === 'motor_dc') {
      stamp(getN(comp.id, 'pos'), getN(comp.id, 'neg'), 1 / Math.max(2, numProp(comp, 'resistanceOhm', 30)));
    } else if (t === 'speaker_8ohm') {
      stamp(getN(comp.id, 'pos'), getN(comp.id, 'neg'), 1 / Math.max(2, numProp(comp, 'impedanceOhm', 8)));
    } else if (t === 'relay_5v') {
      stamp(getN(comp.id, 'coil1'), getN(comp.id, 'coil2'), 1 / numProp(comp, 'coilResistanceOhm', 125));
      stamp(getN(comp.id, 'com'), getN(comp.id, 'nc'), 1 / R_WIRE_CLOSED);
    }
  }

  // Inject 1.0 A into Red node => resulting voltage at Red node equals R_eq in Ohms
  const redIdx = idxMap.get(nRed);
  if (redIdx === undefined) {
    return { value: '0.05', unit: 'Ω', beep: mode === 'CONTINUITY', note: 'Direct continuity.' };
  }
  I[redIdx] = 1.0;
  const sol = solveLinearSystem(G, I);
  const rEq = Math.abs(sol[redIdx]);

  if (!Number.isFinite(rEq) || rEq > 5e6) {
    return { value: 'OL', unit: 'Ω', beep: false, note: 'Open circuit (> 5 MΩ).' };
  }

  const beep = mode === 'CONTINUITY' && rEq < 50;
  if (rEq >= 1000000) {
    return { value: (rEq / 1e6).toFixed(2), unit: 'MΩ', beep, note: 'Equivalent passive resistance.' };
  }
  if (rEq >= 1000) {
    return { value: (rEq / 1e3).toFixed(2), unit: 'kΩ', beep, note: 'Equivalent passive resistance.' };
  }
  return {
    value: rEq.toFixed(1),
    unit: 'Ω',
    beep,
    note: beep ? 'Continuity detected (< 50 Ω) — BEEP.' : 'Equivalent passive resistance.',
  };
}
