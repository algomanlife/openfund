/** node-postgres emits 'error' on the pool when an idle client loses its
 *  connection (database restart, failover, network drop). Without a listener
 *  that event ends the process. The pool has already discarded the client and
 *  opens a new one on demand, so logging is all that is needed. */
export function guardPool(pool, name, log = console) {
  pool.on('error', error => log.error(`[pg:${name}] idle connection lost:`, error?.message || error))
  return pool
}
