/** The canonical public website origin, without a trailing slash (ADR 0043). */
export const publicOrigin = (env = process.env) => String(env.PUBLIC_ORIGIN || 'https://openfi.cloud').replace(/\/+$/, '')
