import { getAppTimeZone } from "@/lib/datetime"

const ITALY_TIME_ZONE = getAppTimeZone()
const CUTOFF_HOUR = 3

type DateParts = {
  year: string
  month: string
  day: string
  hour?: string
  minute?: string
  second?: string
}

function getDateParts(date: Date, timeZone: string, withTime: boolean): DateParts {
  const options: Intl.DateTimeFormatOptions = withTime
    ? {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }
    : {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }

  const parts = new Intl.DateTimeFormat("en-GB", options).formatToParts(date)
  const values: Record<string, string> = {}
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value
    }
  }

  return values as DateParts
}

function formatDateInTimeZone(date: Date, timeZone: string): string {
  const parts = getDateParts(date, timeZone, false)
  return `${parts.year}-${parts.month}-${parts.day}`
}

function getTimeZoneOffset(date: Date, timeZone: string): number {
  const parts = getDateParts(date, timeZone, true)
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  )
  return asUtc - date.getTime()
}

function makeDateInTimeZone(dateStr: string, hour: number, minute: number, timeZone: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number)
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0))
  const offset = getTimeZoneOffset(utcGuess, timeZone)
  return new Date(utcGuess.getTime() - offset)
}

function addDays(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T00:00:00.000Z`)
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}

export function getItalyBillingDateFromDate(date: Date): string {
  const shifted = new Date(date.getTime() - CUTOFF_HOUR * 60 * 60 * 1000)
  return formatDateInTimeZone(shifted, ITALY_TIME_ZONE)
}

export function getItalyBillingWindow(dateStr: string): { start: Date; end: Date } {
  const start = makeDateInTimeZone(dateStr, CUTOFF_HOUR, 0, ITALY_TIME_ZONE)
  const nextDate = addDays(dateStr, 1)
  const end = makeDateInTimeZone(nextDate, CUTOFF_HOUR, 0, ITALY_TIME_ZONE)
  return { start, end }
}
