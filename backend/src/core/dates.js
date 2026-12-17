/** Dates as the app writes them. Times that people read go by India time. */
const IST = 'Asia/Kolkata'

/** The UTC date, like "2026-12-17". */
export const day = (moment) => moment.toISOString().slice(0, 10)

/** The date in India, like "2026-12-17". */
export const indiaDay = (moment) => moment.toLocaleDateString('en-CA', { timeZone: IST })

/** The hour in India, 0 to 23. */
export const indiaHour = (moment) => Number(moment.toLocaleString('en-GB', { timeZone: IST, hour: 'numeric', hourCycle: 'h23' }))

/** The time in India, like "10:00 am". */
export const indiaTime = (moment) => moment.toLocaleString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit' })

/** The day and time in India, like "Mon, 21 Dec, 11:00 am". */
export const indiaDayTime = (moment) =>
  moment.toLocaleString('en-IN', { timeZone: IST, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
