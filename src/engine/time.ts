// All instants are UTC ISO strings. Calendar-day deadlines count whole local days in clinic time.
export const TZ = 'America/New_York'
export const DEMO_NOW = '2027-01-05T15:00:00.000Z' // Tue 5 Jan 2027, 10:00 New York
const DAY = 86400000
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })

function parts(iso: string) {
  const p: Record<string, string> = {}
  for (const x of fmt.formatToParts(new Date(iso))) p[x.type] = x.value
  return p
}
export const localDate = (iso: string) => { const p = parts(iso); return `${p.year}-${p.month}-${p.day}` }
export const localTime = (iso: string) => { const p = parts(iso); return `${p.hour}:${p.minute}` }

/** Local clinic wall time to UTC. Two passes settle the offset around clock changes. */
export function toUtc(date: string, time = '00:00'): string {
  const wall = Date.parse(`${date}T${time.length === 5 ? time + ':00' : time}Z`)
  let guess = wall
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(guess).toISOString())
    const seen = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)
    guess += wall - seen
  }
  return new Date(guess).toISOString()
}
const dn = (d: string) => Date.parse(d + 'T00:00:00Z') / DAY
export const daysBetween = (a: string, b: string) => dn(b) - dn(a)
export const addDays = (d: string, n: number) => new Date((dn(d) + n) * DAY).toISOString().slice(0, 10)
export const weekday = (d: string) => new Date(dn(d) * DAY).getUTCDay()

// Federal holidays that fall on weekdays in the demo window. Extend yearly.
export const HOLIDAYS = ['2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-10-11', '2027-11-11', '2027-11-25', '2027-12-24']
export function addBusinessDays(d: string, n: number) {
  let x = d
  while (n > 0) { x = addDays(x, 1); const w = weekday(x); if (w !== 0 && w !== 6 && !HOLIDAYS.includes(x)) n-- }
  return x
}
export const showDate = (d: string, year = true) => `${WD[weekday(d)]} ${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}${year ? ' ' + d.slice(0, 4) : ''}`
export const showDateTime = (iso: string, year = false) => `${showDate(localDate(iso), year)} ${localTime(iso)}`

/** Reads "2 Nov 2026", "Nov 2, 2026", "11/2/2026" and "2026-11-02". A first date without a year borrows the later one's year. */
export function findDates(text: string): string[] {
  const m = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec'
  const re = new RegExp(`(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})/(\\d{1,2})/(\\d{4})|(\\d{1,2})\\s+(${m})[a-z]*\\.?(?:\\s+(\\d{4}))?|\\b(${m})[a-z]*\\.?\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?`, 'gi')
  const out: { y: number | null; m: number; d: number }[] = []
  const mi = (s: string) => m.split('|').indexOf(s.slice(0, 3).toLowerCase()) + 1
  for (const x of text.matchAll(re)) {
    if (x[1]) out.push({ y: +x[1], m: +x[2], d: +x[3] })
    else if (x[4]) out.push({ y: +x[6], m: +x[4], d: +x[5] })
    else if (x[7]) out.push({ y: x[9] ? +x[9] : null, m: mi(x[8]), d: +x[7] })
    else out.push({ y: x[12] ? +x[12] : null, m: mi(x[10]), d: +x[11] })
  }
  const res: string[] = []
  for (let i = out.length - 1, y: number | null = null; i >= 0; i--) {
    const o = out[i]; o.y ??= y; if (o.y === null) continue
    y = o.y
    const s = `${o.y}-${String(o.m).padStart(2, '0')}-${String(o.d).padStart(2, '0')}`
    const t = Date.parse(s + 'T00:00:00Z')
    if (!Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s) res.unshift(s)
  }
  return res
}
const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }
export function findDuration(text: string): number | null {
  const x = text.toLowerCase().match(/\b(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|twelve)[\s-]*(days?|weeks?|wks?|months?|mos?)\b/) ?? text.toLowerCase().match(/x\s?(\d{1,3})\s*(days?|weeks?|wks?|months?|mos?)\b/)
  if (!x) return null
  const n = NUM[x[1]] ?? +x[1]
  return n * (x[2].startsWith('d') ? 1 : x[2].startsWith('w') ? 7 : 30)
}
