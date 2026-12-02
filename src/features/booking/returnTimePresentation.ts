import { deviceHandoverTime } from "./handoverTime";

/** Display Vietnam calendar fields while preserving the form's existing device-local value. */
export function vietnamReturnTime(value: string | Date = new Date()): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 16) : "";
}

export function deviceReturnTime(vietnamValue: string): string {
  return deviceHandoverTime(new Date(`${vietnamValue}:00+07:00`));
}
