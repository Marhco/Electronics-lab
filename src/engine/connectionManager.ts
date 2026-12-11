import { getComponentDef } from '../data/componentCatalog';
import { PlacedComponent, PinDefinition, WireConnection } from '../types/electronics';

/**
 * Computes exact world canvas coordinates of a component's pin, accounting for rotation.
 * Wires reference (componentId, pinId), so moving or rotating a component keeps all wires attached automatically.
 */
export function getPinWorldPosition(
  comp: PlacedComponent,
  pin: PinDefinition
): { x: number; y: number } {
  const rad = ((comp.rotation % 360) * Math.PI) / 180;
  const cos = Math.round(Math.cos(rad));
  const sin = Math.round(Math.sin(rad));
  return {
    x: comp.x + pin.dx * cos - pin.dy * sin,
    y: comp.y + pin.dx * sin + pin.dy * cos,
  };
}

export function getPinPositionById(
  components: PlacedComponent[],
  componentId: string,
  pinId: string
): { x: number; y: number } | null {
  const comp = components.find((c) => c.id === componentId);
  if (!comp) return null;
  const def = getComponentDef(comp.typeId);
  if (!def) return null;
  const pin = def.pins.find((p) => p.id === pinId);
  if (!pin) return null;
  return getPinWorldPosition(comp, pin);
}

/**
 * Generates next sequential designator (e.g. R1, R2, LED1, BT1) without collisions.
 */
export function generateNextDesignator(
  typeId: string,
  existing: PlacedComponent[]
): string {
  const def = getComponentDef(typeId);
  const prefix = def?.designatorPrefix ?? 'X';
  const used = new Set(existing.map((c) => c.designator));
  let idx = 1;
  while (used.has(`${prefix}${idx}`)) {
    idx++;
  }
  return `${prefix}${idx}`;
}

/**
 * Validates only neutral physical attachment constraints (not electrical correctness!).
 * Users are strictly allowed to wire backwards, create shorts, connect mismatched voltages, etc.
 */
export function canAttachWire(
  fromComponentId: string,
  fromPinId: string,
  toComponentId: string,
  toPinId: string
): { allowed: boolean; reason?: string } {
  if (fromComponentId === toComponentId && fromPinId === toPinId) {
    return { allowed: false, reason: 'Cannot connect a pin directly to itself.' };
  }
  return { allowed: true };
}

/**
 * Creates a wire connection between any two distinct physical pins without electrical gating.
 */
export function createWireConnection(
  fromComponentId: string,
  fromPinId: string,
  toComponentId: string,
  toPinId: string,
  color: string,
  style: 'solid' | 'jumper' | 'ribbon' = 'solid',
  waypoints: { x: number; y: number }[] = []
): WireConnection {
  return {
    id: `wire_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    fromComponentId,
    fromPinId,
    toComponentId,
    toPinId,
    color,
    style,
    waypoints,
  };
}

/**
 * Removes specified components and prunes orphaned wires attached to them.
 */
export function removeComponentsAndWires(
  components: PlacedComponent[],
  wires: WireConnection[],
  idsToRemove: Set<string>
): { components: PlacedComponent[]; wires: WireConnection[] } {
  return {
    components: components.filter((c) => !idsToRemove.has(c.id)),
    wires: wires.filter(
      (w) => !idsToRemove.has(w.fromComponentId) && !idsToRemove.has(w.toComponentId)
    ),
  };
}

/**
 * Duplicates a set of components and any internal wires connecting them, offset on the canvas.
 */
export function duplicateSelection(
  allComponents: PlacedComponent[],
  allWires: WireConnection[],
  selectedIds: Set<string>,
  offset = 40
): { newComponents: PlacedComponent[]; newWires: WireConnection[] } {
  const idMap = new Map<string, string>();
  const workingList = [...allComponents];
  const newComponents: PlacedComponent[] = [];

  for (const comp of allComponents) {
    if (!selectedIds.has(comp.id)) continue;
    const newId = `comp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    idMap.set(comp.id, newId);
    const designator = generateNextDesignator(comp.typeId, workingList);
    const clone: PlacedComponent = {
      ...comp,
      id: newId,
      designator,
      x: comp.x + offset,
      y: comp.y + offset,
      props: { ...comp.props },
    };
    workingList.push(clone);
    newComponents.push(clone);
  }

  const newWires: WireConnection[] = [];
  for (const w of allWires) {
    const newFrom = idMap.get(w.fromComponentId);
    const newTo = idMap.get(w.toComponentId);
    if (newFrom && newTo) {
      newWires.push({
        ...w,
        id: `wire_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fromComponentId: newFrom,
        toComponentId: newTo,
        waypoints: w.waypoints.map((pt) => ({ x: pt.x + offset, y: pt.y + offset })),
      });
    }
  }

  return { newComponents, newWires };
}

/**
 * State controller helper enforcing Fundamental Rule #3 (Delayed Feedback):
 * Any circuit mutation during construction guarantees simulation output is cleared to null.
 */
export interface WorkbenchFeedbackState {
  mode: 'construction' | 'testing';
  hasRevealedFeedback: boolean;
}

export function onCircuitMutated(): WorkbenchFeedbackState {
  return {
    mode: 'construction',
    hasRevealedFeedback: false,
  };
}

export function onStartTestPressed(): WorkbenchFeedbackState {
  return {
    mode: 'testing',
    hasRevealedFeedback: true,
  };
}
