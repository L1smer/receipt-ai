// Receipts carry local time as printed, "YYYY-MM-DDTHH:mm", with no time zone.

export function toLocalIso(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalIso(text: string): Date {
  const [year, month, day, hours = 0, minutes = 0] = text.split(/[-T:]/).map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

/** "Dec 8" */
export const formatDay = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "18:42" */
export const formatTime = (date: Date) => toLocalIso(date).slice(11);

/** "December" */
export const formatMonth = (date: Date) => date.toLocaleDateString("en-US", { month: "long" });
