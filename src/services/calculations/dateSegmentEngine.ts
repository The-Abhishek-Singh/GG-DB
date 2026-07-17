/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { differenceInDays, parseISO, format, startOfMonth, endOfMonth, addDays, isWithinInterval, getDaysInMonth } from "date-fns";

export interface DateSegment {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: number; // inclusive number of days
  totalDaysInMonth: number; // total days in the calendar month of this segment
}

/**
 * Validates date string to be YYYY-MM-DD within a sensible business range (2000-2100).
 */
export function isValidDateString(dateStr: any): boolean {
  if (!dateStr || typeof dateStr !== "string") return false;
  const regex = /^(\d{4})-(\d{2})-(\d{2})$/;
  const match = dateStr.match(regex);
  if (!match) return false;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (year < 2000 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return !isNaN(d.getTime());
}

/**
 * Parses YYYY-MM-DD into a clean Date object at UTC/local midnight
 */
export function parseDateOnly(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

/**
 * Returns the inclusive number of days between two dates
 */
export function getInclusiveDays(start: string, end: string): number {
  if (!isValidDateString(start) || !isValidDateString(end)) return 0;
  const s = parseDateOnly(start);
  const e = parseDateOnly(end);
  if (s > e) return 0;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Splits a given date range [startDate, endDate] into segments
 * based on a list of significant boundary/event dates.
 */
export function segmentDateRange(startDate: string, endDate: string, boundaryDates: string[]): DateSegment[] {
  if (!isValidDateString(startDate) || !isValidDateString(endDate)) return [];
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);

  if (start > end) return [];

  // 1. Collect all potential boundary dates
  const datesSet = new Set<string>();
  datesSet.add(startDate);
  datesSet.add(format(addDays(end, 1), "yyyy-MM-dd")); // end boundary is exclusive for split points

  // Add month starts and month ends (+1 day) within range
  let current = parseDateOnly(startDate);
  while (current <= end) {
    const mStartStr = format(startOfMonth(current), "yyyy-MM-dd");
    const nextMonthStr = format(addDays(endOfMonth(current), 1), "yyyy-MM-dd");
    
    datesSet.add(mStartStr);
    datesSet.add(nextMonthStr);
    
    current = addDays(endOfMonth(current), 1);
  }

  // Add other dynamic boundaries if they are within [startDate, endDate + 1]
  const endPlusOne = addDays(end, 1);
  for (const bStr of boundaryDates) {
    try {
      const bDate = parseDateOnly(bStr);
      if (bDate >= start && bDate <= endPlusOne) {
        datesSet.add(bStr);
      }
    } catch {
      // ignore bad date strings
    }
  }

  // Sort dates
  const sortedDates = Array.from(datesSet).sort((a, b) => a.localeCompare(b));

  const segments: DateSegment[] = [];
  for (let i = 0; i < sortedDates.length - 1; i++) {
    const sStr = sortedDates[i];
    const nextStr = sortedDates[i + 1];
    const eDate = addDays(parseDateOnly(nextStr), -1);
    const eStr = format(eDate, "yyyy-MM-dd");

    if (parseDateOnly(sStr) > end) {
      break;
    }

    const sDate = parseDateOnly(sStr);
    const days = getInclusiveDays(sStr, eStr);
    if (days > 0) {
      segments.push({
        startDate: sStr,
        endDate: eStr,
        days,
        totalDaysInMonth: getDaysInMonth(sDate),
      });
    }
  }

  return segments;
}
