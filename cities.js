/**
 * World city timezone database & live clock matcher.
 * Selects real IANA-timezone cities whose current hour matches each passcode digit (1-10, where 10 = 0),
 * ensuring accurate Today/Yesterday/Tomorrow labels, hour offsets, and day/night clock faces.
 */

export const WORLD_CITIES = [
  // UTC-11
  { city: 'Pago Pago', tz: 'Pacific/Pago_Pago', priority: 2 },
  { city: 'Midway', tz: 'Pacific/Midway', priority: 3 },
  { city: 'Niue', tz: 'Pacific/Niue', priority: 3 },

  // UTC-10
  { city: 'Honolulu', tz: 'Pacific/Honolulu', priority: 1 },
  { city: 'Tahiti', tz: 'Pacific/Tahiti', priority: 2 },
  { city: 'Rarotonga', tz: 'Pacific/Rarotonga', priority: 3 },

  // UTC-9
  { city: 'Anchorage', tz: 'America/Anchorage', priority: 1 },
  { city: 'Juneau', tz: 'America/Juneau', priority: 2 },
  { city: 'Gambier', tz: 'Pacific/Gambier', priority: 3 },

  // UTC-8 (PST)
  { city: 'Cupertino', tz: 'America/Los_Angeles', priority: 1 },
  { city: 'Vancouver', tz: 'America/Vancouver', priority: 1 },
  { city: 'Tijuana', tz: 'America/Tijuana', priority: 2 },
  { city: 'Whitehorse', tz: 'America/Whitehorse', priority: 3 },

  // UTC-7 (MST)
  { city: 'Denver', tz: 'America/Denver', priority: 1 },
  { city: 'Phoenix', tz: 'America/Phoenix', priority: 1 },
  { city: 'Calgary', tz: 'America/Edmonton', priority: 2 },
  { city: 'Hermosillo', tz: 'America/Hermosillo', priority: 3 },

  // UTC-6 (CST)
  { city: 'Chicago', tz: 'America/Chicago', priority: 1 },
  { city: 'Mexico City', tz: 'America/Mexico_City', priority: 1 },
  { city: 'Winnipeg', tz: 'America/Winnipeg', priority: 2 },
  { city: 'Costa Rica', tz: 'America/Costa_Rica', priority: 2 },

  // UTC-5 (EST)
  { city: 'New York', tz: 'America/New_York', priority: 1 },
  { city: 'Toronto', tz: 'America/Toronto', priority: 1 },
  { city: 'Lima', tz: 'America/Lima', priority: 2 },
  { city: 'Bogota', tz: 'America/Bogota', priority: 2 },

  // UTC-4 (AST)
  { city: 'Santiago', tz: 'America/Santiago', priority: 1 },
  { city: 'Halifax', tz: 'America/Halifax', priority: 2 },
  { city: 'San Juan', tz: 'America/Puerto_Rico', priority: 2 },
  { city: 'Caracas', tz: 'America/Caracas', priority: 3 },

  // UTC-3
  { city: 'São Paulo', tz: 'America/Sao_Paulo', priority: 1 },
  { city: 'Buenos Aires', tz: 'America/Argentina/Buenos_Aires', priority: 1 },
  { city: 'Montevideo', tz: 'America/Montevideo', priority: 2 },
  { city: 'Nuuk', tz: 'America/Nuuk', priority: 3 },

  // UTC-2
  { city: 'Fernando', tz: 'America/Noronha', priority: 2 },
  { city: 'South Georgia', tz: 'Atlantic/South_Georgia', priority: 3 },

  // UTC-1
  { city: 'Azores', tz: 'Atlantic/Azores', priority: 2 },
  { city: 'Cape Verde', tz: 'Atlantic/Cape_Verde', priority: 2 },
  { city: 'Praia', tz: 'Atlantic/Cape_Verde', priority: 3 },

  // UTC+0
  { city: 'London', tz: 'Europe/London', priority: 1 },
  { city: 'Lisbon', tz: 'Europe/Lisbon', priority: 1 },
  { city: 'Dublin', tz: 'Europe/Dublin', priority: 2 },
  { city: 'Reykjavik', tz: 'Atlantic/Reykjavik', priority: 2 },

  // UTC+1
  { city: 'Paris', tz: 'Europe/Paris', priority: 1 },
  { city: 'Berlin', tz: 'Europe/Berlin', priority: 1 },
  { city: 'Rome', tz: 'Europe/Rome', priority: 2 },
  { city: 'Madrid', tz: 'Europe/Madrid', priority: 2 },

  // UTC+2
  { city: 'Cairo', tz: 'Africa/Cairo', priority: 1 },
  { city: 'Athens', tz: 'Europe/Athens', priority: 1 },
  { city: 'Johannesburg', tz: 'Africa/Johannesburg', priority: 2 },
  { city: 'Helsinki', tz: 'Europe/Helsinki', priority: 2 },

  // UTC+3
  { city: 'Istanbul', tz: 'Europe/Istanbul', priority: 1 },
  { city: 'Moscow', tz: 'Europe/Moscow', priority: 1 },
  { city: 'Riyadh', tz: 'Asia/Riyadh', priority: 2 },
  { city: 'Nairobi', tz: 'Africa/Nairobi', priority: 2 },

  // UTC+4
  { city: 'Dubai', tz: 'Asia/Dubai', priority: 1 },
  { city: 'Baku', tz: 'Asia/Baku', priority: 2 },
  { city: 'Tbilisi', tz: 'Asia/Tbilisi', priority: 2 },
  { city: 'Mauritius', tz: 'Indian/Mauritius', priority: 3 },

  // UTC+5
  { city: 'Karachi', tz: 'Asia/Karachi', priority: 1 },
  { city: 'Tashkent', tz: 'Asia/Tashkent', priority: 2 },
  { city: 'Maldives', tz: 'Indian/Maldives', priority: 2 },
  { city: 'Yekaterinburg', tz: 'Asia/Yekaterinburg', priority: 3 },

  // UTC+6
  { city: 'Dhaka', tz: 'Asia/Dhaka', priority: 1 },
  { city: 'Almaty', tz: 'Asia/Almaty', priority: 2 },
  { city: 'Bishkek', tz: 'Asia/Bishkek', priority: 3 },
  { city: 'Omsk', tz: 'Asia/Omsk', priority: 3 },

  // UTC+7
  { city: 'Bangkok', tz: 'Asia/Bangkok', priority: 1 },
  { city: 'Jakarta', tz: 'Asia/Jakarta', priority: 1 },
  { city: 'Ho Chi Minh', tz: 'Asia/Ho_Chi_Minh', priority: 2 },
  { city: 'Novosibirsk', tz: 'Asia/Novosibirsk', priority: 3 },

  // UTC+8
  { city: 'Singapore', tz: 'Asia/Singapore', priority: 1 },
  { city: 'Hong Kong', tz: 'Asia/Hong_Kong', priority: 1 },
  { city: 'Taipei', tz: 'Asia/Taipei', priority: 2 },
  { city: 'Perth', tz: 'Australia/Perth', priority: 2 },

  // UTC+9
  { city: 'Tokyo', tz: 'Asia/Tokyo', priority: 1 },
  { city: 'Seoul', tz: 'Asia/Seoul', priority: 1 },
  { city: 'Dili', tz: 'Asia/Dili', priority: 3 },
  { city: 'Yakutsk', tz: 'Asia/Yakutsk', priority: 3 },

  // UTC+10
  { city: 'Brisbane', tz: 'Australia/Brisbane', priority: 1 },
  { city: 'Guam', tz: 'Pacific/Guam', priority: 2 },
  { city: 'Port Moresby', tz: 'Pacific/Port_Moresby', priority: 3 },
  { city: 'Vladivostok', tz: 'Asia/Vladivostok', priority: 3 },

  // UTC+11 (AEDT / Pacific)
  { city: 'Sydney', tz: 'Australia/Sydney', priority: 1 },
  { city: 'Melbourne', tz: 'Australia/Melbourne', priority: 1 },
  { city: 'Noumea', tz: 'Pacific/Noumea', priority: 2 },
  { city: 'Magadan', tz: 'Asia/Magadan', priority: 3 },

  // UTC+12
  { city: 'Fiji', tz: 'Pacific/Fiji', priority: 1 },
  { city: 'Tarawa', tz: 'Pacific/Tarawa', priority: 2 },
  { city: 'Kamchatka', tz: 'Asia/Kamchatka', priority: 3 },

  // UTC+13
  { city: 'Auckland', tz: 'Pacific/Auckland', priority: 1 },
  { city: 'Apia', tz: 'Pacific/Apia', priority: 2 },
  { city: "Nuku'alofa", tz: 'Pacific/Tongatapu', priority: 3 },

  // UTC+14
  { city: 'Kiritimati', tz: 'Pacific/Kiritimati', priority: 2 },

  // Half-hour fallback zones (only used if local user timezone is half-hour)
  { city: 'Kolkata', tz: 'Asia/Kolkata', priority: 2 },
  { city: 'Yangon', tz: 'Asia/Yangon', priority: 3 },
  { city: 'Adelaide', tz: 'Australia/Adelaide', priority: 2 },
  { city: 'Tehran', tz: 'Asia/Tehran', priority: 2 },
  { city: 'Kabul', tz: 'Asia/Kabul', priority: 3 },
  { city: "St. John's", tz: 'America/St_Johns', priority: 3 }
];

const formatterCache = new Map();

function getFormatter(tz) {
  if (!formatterCache.has(tz)) {
    formatterCache.set(
      tz,
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      })
    );
  }
  return formatterCache.get(tz);
}

/**
 * Convert a digit character ('0'-'9') to its clock display integer (1-10, where 0 -> 10).
 */
export function digitToClockValue(digitChar) {
  const n = parseInt(digitChar, 10);
  if (Number.isNaN(n)) return 10;
  return n === 0 ? 10 : n;
}

/**
 * Extract wall-clock date/time and exact UTC offset in minutes for a timezone.
 */
export function getTimezoneSnapshot(tz, date = new Date()) {
  const parts = getFormatter(tz).formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10);
  }
  const hour24 = map.hour === 24 ? 0 : map.hour;
  const wallAsUtc = Date.UTC(map.year, map.month - 1, map.day, hour24, map.minute, map.second);
  const utcSecondsAligned = Math.floor(date.getTime() / 1000) * 1000;
  const offsetMinutes = Math.round((wallAsUtc - utcSecondsAligned) / 60000);
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour24,
    hour12,
    minute: map.minute,
    offsetMinutes
  };
}

function getLocalSnapshot(date = new Date()) {
  const hour24 = date.getHours();
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour24,
    hour12: hour24 % 12 === 0 ? 12 : hour24 % 12,
    minute: date.getMinutes(),
    offsetMinutes: -date.getTimezoneOffset()
  };
}

function formatOffsetLabel(diffMinutes) {
  if (diffMinutes % 60 === 0) {
    const diffHours = diffMinutes / 60;
    const sign = diffHours >= 0 ? '+' : '-';
    const absH = Math.abs(diffHours);
    return `${sign}${absH}${absH === 1 ? 'HR' : 'HRS'}`;
  }
  const sign = diffMinutes >= 0 ? '+' : '-';
  const absTotal = Math.abs(diffMinutes);
  const hours = Math.floor(absTotal / 60);
  const mins = absTotal % 60;
  return `${sign}${hours}:${String(mins).padStart(2, '0')}`;
}

function formatDayLabel(citySnap, localSnap) {
  const cityDayUtc = Date.UTC(citySnap.year, citySnap.month - 1, citySnap.day);
  const localDayUtc = Date.UTC(localSnap.year, localSnap.month - 1, localSnap.day);
  const dayDiff = Math.round((cityDayUtc - localDayUtc) / 86400000);
  if (dayDiff <= -1) return 'Yesterday';
  if (dayDiff >= 1) return 'Tomorrow';
  return 'Today';
}

/**
 * Given 4 target clock hours (integers in 1..10), select 4 real cities whose
 * current local hour matches each target hour, avoiding duplicates.
 */
export function matchWorldClockCities(targetHours, date = new Date()) {
  const localSnap = getLocalSnapshot(date);

  const enriched = [];
  for (const entry of WORLD_CITIES) {
    try {
      const snap = getTimezoneSnapshot(entry.tz, date);
      const diffMinutes = snap.offsetMinutes - localSnap.offsetMinutes;
      const dayLabel = formatDayLabel(snap, localSnap);
      enriched.push({
        city: entry.city,
        tz: entry.tz,
        priority: entry.priority,
        snap,
        diffMinutes,
        dayLabel,
        offsetLabel: formatOffsetLabel(diffMinutes),
        isDay: snap.hour24 >= 6 && snap.hour24 < 18
      });
    } catch {
      // Skip unsupported IANA identifiers in older engines
    }
  }

  const usedCities = new Set();
  const usedOffsets = new Set();

  return targetHours.map((targetHour) => {
    const candidates = enriched.filter(
      (c) => !usedCities.has(c.city) && c.snap.hour12 === targetHour
    );

    candidates.sort((a, b) => {
      // 1. Strongly prefer whole-hour offset differences from local time
      const aWhole = a.diffMinutes % 60 === 0 ? 0 : 1;
      const bWhole = b.diffMinutes % 60 === 0 ? 0 : 1;
      if (aWhole !== bWhole) return aWhole - bWhole;

      // 2. Prefer an unused UTC offset so the 4 clocks show diverse time zones
      const aUsedOff = usedOffsets.has(a.snap.offsetMinutes) ? 1 : 0;
      const bUsedOff = usedOffsets.has(b.snap.offsetMinutes) ? 1 : 0;
      if (aUsedOff !== bUsedOff) return aUsedOff - bUsedOff;

      // 3. Prefer famous tier-1 cities
      if (a.priority !== b.priority) return a.priority - b.priority;

      // 4. Slight preference for "Today"
      const aToday = a.dayLabel === 'Today' ? 0 : 1;
      const bToday = b.dayLabel === 'Today' ? 0 : 1;
      if (aToday !== bToday) return aToday - bToday;

      return Math.abs(a.diffMinutes) - Math.abs(b.diffMinutes);
    });

    const chosen = candidates[0];
    if (chosen) {
      usedCities.add(chosen.city);
      usedOffsets.add(chosen.snap.offsetMinutes);
      return {
        city: chosen.city,
        dayLabel: chosen.dayLabel,
        offsetLabel: chosen.offsetLabel,
        hour: targetHour,
        isDay: chosen.isDay
      };
    }

    // Ultimate theoretical fallback (should never trigger with 80+ global cities)
    return {
      city: 'UTC',
      dayLabel: 'Today',
      offsetLabel: '+0HRS',
      hour: targetHour,
      isDay: targetHour >= 6 && targetHour < 12
    };
  });
}
