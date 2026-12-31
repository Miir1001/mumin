export type Pin = { id: string; x: number; y: number; width: number; height: number };

/**
 * Groups pins that would cover each other on screen. Pins come in order of
 * importance: the first of a group leads it and keeps its label.
 */
export function groupPins<T extends Pin>(pins: T[], gap = 4): { lead: T; hidden: T[] }[] {
  const groups: { lead: T; hidden: T[] }[] = [];
  for (const pin of pins) {
    const group = groups.find(({ lead }) =>
      Math.abs(lead.x - pin.x) < (lead.width + pin.width) / 2 + gap && Math.abs(lead.y - pin.y) < (lead.height + pin.height) / 2 + gap);
    if (group) group.hidden.push(pin);
    else groups.push({ lead: pin, hidden: [] });
  }
  return groups;
}
