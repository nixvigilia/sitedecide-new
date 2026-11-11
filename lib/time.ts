export const APP_TIME_ZONE = "Asia/Manila";
export const APP_TIME_ZONE_LABEL = "PHT";

const logClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** ISO-like timestamp in Philippine time, with the fixed UTC+8 offset. */
export function formatLogInstant(date = new Date()) {
  const wall = logClock.format(date).replace(" ", "T");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  return `${wall}.${ms}+08:00`;
}

/** Start of a `YYYY-MM-DD` calendar day in Philippine time. */
export function startOfPhilippineDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000+08:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}
