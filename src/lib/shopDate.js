// "Today" in the shop's timezone (YYYY-MM-DD). Matches the server's SHOP_TIME_ZONE.
// shortcut: hard-coded to Asia/Karachi like the server; move to config when a second shop timezone exists.
const SHOP_TIME_ZONE = 'Asia/Karachi'

export function shopTodayIso(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TIME_ZONE }).format(now)
}
