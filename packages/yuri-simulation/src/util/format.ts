import { pad } from './string';

export function formatTimeDuration(value: number, omitHoursIfZero = false): string {
  const hours = Math.floor(value / 3600);
  value -= 3600 * hours;
  const minutes = Math.floor(value / 60);
  const seconds = value - 60 * minutes;
  return [...(hours || !omitHoursIfZero ? [hours] : []), pad(minutes, '00'), pad(seconds, '00')].join(':');
}
