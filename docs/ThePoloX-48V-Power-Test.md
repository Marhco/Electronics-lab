# ThePoloX — 48 V Power Circuit Experiment

This is the first engineering experiment for ThePoloX, created as a project note inside Electronics Lab. It is a **calculation-based reference**, not a claim that the app simulation has already run.

## Circuit to build in Electronics Lab

A 48 V nominal DC source connected in series to a switch, fuse, and a representative resistive load, with a voltmeter across the load and an ammeter in series.

```text
48 V (+) ── fuse ── switch ── 24 Ω load ── 48 V (−)
                          |           |
                          +─ voltmeter+
```

The 24 Ω resistor is a *test load* standing in for a 96 W electrical device, **not** a faithful model of a DJ controller, speaker, motor, or inverter.

## Expected ideal results

- Source voltage: 48.0 V DC.
- Load resistance: 24.0 Ω.
- Current: I = V/R = 48/24 = **2.00 A**.
- Load power: P = VI = 48 × 2 = **96 W**.
- Energy over 1 hour: **96 Wh**.
- If the switch opens: ideal current **0 A**.

With nonzero source internal resistance, fuse resistance, and wiring resistance, the measured load voltage and current will be lower. A 48 V lithium-ion battery pack changes voltage with state of charge; do not treat 48 V as a fixed voltage across its entire discharge.

## How to validate in Electronics Lab

1. Open Circuit Builder and create a new project named `ThePoloX — 48 V Test`.
2. Add a DC source that can actually be configured to **48 V**. If the available battery component has a lower voltage limit, do not silently substitute it; extend the catalog or use a suitable adjustable source.
3. Add a 24 Ω resistor and connect a closed loop. Use a resistor with a power rating appropriate to the simulated 96 W; a common 0.25 W resistor is not suitable as a real 96 W load.
4. Start Test, inspect voltage and current, and compare them to **48 V / 2 A / 96 W**.
5. Repeat with an open switch and with nonzero source resistance.
6. Record measured simulation values and any diagnostics below.

## Results to fill in after running the app

| Test | Expected | Simulated | Pass? |
|---|---:|---:|---|
| Closed-loop current | 2.00 A (ideal) | Not run | Pending |
| Load voltage | 48.0 V (ideal) | Not run | Pending |
| Load power | 96.0 W (ideal) | Not run | Pending |
| Open-switch current | 0 A (ideal) | Not run | Pending |

## Next ThePoloX modeling stage

Replace the resistive placeholder with separate realistic models for the DJ controller, speakers, lighting, DC-DC converters and lift motor. Calculate energy demand and runtime separately; the existing DC circuit solver alone does not validate mechanical lifting or battery-pack behavior.
