/** P5 · Completion checklists by trade (matched on the service name, so admins can rename freely). */
const LISTS: [RegExp, string[]][] = [
  [/aircon|air ?con|ac |freon|split|window type/i, ["Filters, coils & blower cleaned", "Drain line flushed", "Cooling test passed"]],
  [/plumb|leak|pipe|faucet|toilet|drain|water heater/i, ["Leak fixed and pipes dry", "Water pressure tested", "Work area wiped clean"]],
  [/electric|wiring|outlet|breaker|light|switch/i, ["Power tested at every point", "Covers and plates back on", "Breaker labeled"]],
  [/wash|fridge|refrigerator|appliance|oven|microwave|dryer/i, ["Appliance runs a full cycle", "No error codes or leaks", "Old parts shown to the customer"]],
  [/car|auto|battery|tire|vehicle/i, ["Test drive or start check done", "Fluids and tools put back", "Old parts shown to the customer"]],
  [/clean|sofa|carpet|mattress|deep/i, ["All agreed areas cleaned", "Furniture put back", "Trash taken out"]],
  [/carpent|paint|door|cabinet|furniture|wood/i, ["Work checked for level and finish", "Screws and fittings tight", "Dust and offcuts cleaned up"]],
];
export function checklistFor(serviceName: string): string[] {
  return LISTS.find(([re]) => re.test(serviceName))?.[1] ?? ["Work done as agreed", "Tested with the customer", "Work area cleaned up"];
}
