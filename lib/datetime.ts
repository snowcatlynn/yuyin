const DEFAULT_TIME_ZONE = "Europe/Rome"
const DEFAULT_LOCALE: Intl.LocalesArgument = "en-GB"

type DateInput = Date | string | number

type LocaleInput = Intl.LocalesArgument

type DateParts = {
  year?: string
  month?: string
  day?: string
  hour?: string
  minute?: string
  second?: string
}

function toDate(input: DateInput): Date {
  return input instanceof Date ? input : new Date(input)
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat(DEFAULT_LOCALE, { timeZone }).format(new Date())
    return true
  } catch {
    return false
  }
}

function resolveTimeZone(): string {
  if (typeof process !== "undefined") {
    const tz = process.env.TZ || process.env.NEXT_PUBLIC_TZ
    if (tz && isValidTimeZone(tz)) {
      return tz
    }
  }
  return DEFAULT_TIME_ZONE
}

function resolveLocale(locale?: LocaleInput): LocaleInput {
  return locale ?? DEFAULT_LOCALE
}

function getParts(date: Date, options: Intl.DateTimeFormatOptions): DateParts {
  const parts = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    timeZone: resolveTimeZone(),
    ...options,
  }).formatToParts(date)
  const values: DateParts = {}
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type as keyof DateParts] = part.value
    }
  }
  return values
}

export function getAppTimeZone(): string {
  return resolveTimeZone()
}

export function formatInAppTimeZone(
  input: DateInput,
  locale: LocaleInput = DEFAULT_LOCALE,
  options: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat(resolveLocale(locale), {
    timeZone: resolveTimeZone(),
    ...options,
  }).format(toDate(input))
}

export function formatDateInAppTimeZone(input: DateInput, locale: LocaleInput = "zh-CN"): string {
  const date = toDate(input)
  if (locale === "zh-CN") {
    const parts = getParts(date, {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    })
    return `${parts.year ?? ""}年${parts.month ?? ""}月${parts.day ?? ""}日`
  }
  return new Intl.DateTimeFormat(resolveLocale(locale), {
    timeZone: resolveTimeZone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

export function formatDateTimeInAppTimeZone(input: DateInput, locale: LocaleInput = "zh-CN"): string {
  const date = toDate(input)
  if (locale === "zh-CN") {
    const parts = getParts(date, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
    return `${parts.year ?? ""}年${parts.month ?? ""}月${parts.day ?? ""}日 ${parts.hour ?? ""}:${parts.minute ?? ""}:${parts.second ?? ""}`
  }
  return new Intl.DateTimeFormat(resolveLocale(locale), {
    timeZone: resolveTimeZone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date)
}

export function formatDateKeyInAppTimeZone(input: DateInput): string {
  const date = toDate(input)
  const parts = getParts(date, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  return `${parts.year ?? ""}-${parts.month ?? ""}-${parts.day ?? ""}`
}
