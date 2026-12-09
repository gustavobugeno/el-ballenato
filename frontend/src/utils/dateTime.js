export const APP_TIME_ZONE = "America/Santiago";

function getParts(date, options) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: APP_TIME_ZONE,
      ...options,
    }).formatToParts(date).map(({ type, value }) => [type, value]),
  );
}

export function getCalendarDate(value) {
  const parts = getParts(new Date(value), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatAppDate(value, options = {}) {
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00Z`)
    : new Date(value);
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: APP_TIME_ZONE,
    ...options,
  }).format(date);
}

export function formatAppDateTime(value) {
  return formatAppDate(value, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getDateTimeInputValue(value = new Date()) {
  const parts = getParts(value, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function localDateTimeInputToIso(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new RangeError("La fecha y hora no son válidas.");
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const target = {
    year: Number(yearText),
    month: Number(monthText),
    day: Number(dayText),
    hour: Number(hourText),
    minute: Number(minuteText),
  };
  const wallTime = Date.UTC(
    target.year,
    target.month - 1,
    target.day,
    target.hour,
    target.minute,
  );
  const checkDate = new Date(wallTime);
  if (
    checkDate.getUTCFullYear() !== target.year
    || checkDate.getUTCMonth() + 1 !== target.month
    || checkDate.getUTCDate() !== target.day
    || target.hour > 23
    || target.minute > 59
  ) {
    throw new RangeError("La fecha y hora no son válidas.");
  }

  let timestamp = wallTime;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = getParts(new Date(timestamp), {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const representedWallTime = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    const adjustment = wallTime - representedWallTime;
    if (adjustment === 0) return new Date(timestamp).toISOString();
    timestamp += adjustment;
  }
  throw new RangeError("La hora seleccionada no existe en la zona horaria de Santiago.");
}
