export function eventLocalTime(instant: string | number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${p.year.padStart(4, "0")}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function eventInstant(local: string, zone: string): string {
  const wall = Date.parse(local + ":00Z");
  if (!Number.isFinite(wall)) throw new Error("Enter a valid event date and time.");

  // Try offsets on both sides of a possible daylight-saving transition.
  // Only instants that round-trip to the chosen wall time are valid.
  const day = 86400000;
  const matches = new Set<number>();
  for (const sample of [wall - day, wall + day]) {
    const offset = Date.parse(eventLocalTime(sample, zone) + ":00Z") - sample;
    const candidate = wall - offset;
    if (eventLocalTime(candidate, zone) === local) matches.add(candidate);
  }
  if (!matches.size) {
    throw new Error("This time does not exist in the selected timezone. Choose another time.");
  }
  if (matches.size > 1) {
    throw new Error("This time occurs twice. Choose another time or enter the event in UTC.");
  }
  return new Date([...matches][0]).toISOString();
}
