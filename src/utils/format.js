// Formatting utilities

const timeZone = 'Asia/Kolkata';

export const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone,
});

export const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone,
});

export const dayFmt = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  timeZone,
});

export const moneyFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function localDate(value) {
  return new Date((value.includes('T') ? value : value + 'T00:00') + '+05:30');
}

export function when(value) {
  return dateTimeFmt.format(localDate(value));
}

export function format(value) {
  return moneyFmt.format(value);
}

export function formatDate(dateStr) {
  const date = new Date(dateStr + '+05:30');
  return dateFmt.format(date);
}

export function formatTime(dateStr) {
  const date = new Date(dateStr + '+05:30');
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}