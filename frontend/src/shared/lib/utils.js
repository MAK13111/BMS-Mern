import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('en-IN');

/** ₹1,24,500.00 — Indian digit grouping with tabular-friendly formatting (expects rupees). */
export function formatINR(value, options) {
  const num = Number(value) || 0;
  const decimals = options?.decimals ?? true;
  return decimals ? inrFormatter.format(num) : inrWholeFormatter.format(num);
}

/** Converts integer paise (stored in MongoDB) to formatted INR string. */
export function formatPaiseINR(paise, options) {
  return formatINR((Number(paise) || 0) / 100, options);
}

/** 1,24,500 */
export function formatNumberIN(value) {
  return numberFormatter.format(Number(value) || 0);
}

/** Compact Indian currency for chart axes: ₹1.2L, ₹4.8Cr, ₹18k. */
export function formatCompactINR(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_00_00_000) return `${sign}₹${trimZero(abs / 1_00_00_000)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${trimZero(abs / 1_00_000)}L`;
  if (abs >= 1_000) return `${sign}₹${trimZero(abs / 1_000)}k`;
  return `${sign}₹${abs}`;
}

function trimZero(value) {
  return Number(value.toFixed(1)).toString();
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/** Local date as YYYY-MM-DD (safe for <input type="date">). */
export function toISODate(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function addDaysISO(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** 16 Dec 2026 */
export function formatDate(isoDate, options) {
  if (!isoDate) return '';
  const date = isoDate.includes('T') ? new Date(isoDate) : new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(isoDate);
  return new Intl.DateTimeFormat(
    'en-IN',
    options ?? { day: '2-digit', month: 'short', year: 'numeric' }
  ).format(date);
}

export function formatDateShort(isoDate) {
  return formatDate(isoDate, { day: '2-digit', month: 'short' });
}

export function formatTime(isoDateTime) {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function initials(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function isValidIndianMobile(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(
    digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  );
}

export function pluralize(count, singular, plural) {
  return `${formatNumberIN(count)} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}
