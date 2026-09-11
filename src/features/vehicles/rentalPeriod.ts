const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export function calculateRentalDays(startDate: string, endDate: string) {
  if (!startDate || !endDate) return 0;
  const duration = new Date(endDate).getTime() - new Date(startDate).getTime();
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.ceil(duration / MILLISECONDS_PER_DAY);
}

export function appendRentalPeriod(path: string, startDate: string, endDate: string) {
  if (calculateRentalDays(startDate, endDate) === 0) return path;
  const separator = path.includes("?") ? "&" : "?";
  const params = new URLSearchParams({ startDate, endDate });
  return `${path}${separator}${params.toString()}`;
}
