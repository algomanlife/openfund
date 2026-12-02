/* The operator a FIX8 credential proved for the current admin request (OPS D5).
 * adminAuth runs the rest of the request inside this context; the financial
 * audit writer reads it, so every financial row records the verified operator
 * and session without each route passing them. A leaf module (ADR 0068). */
import { AsyncLocalStorage } from 'node:async_hooks'

export const operatorContext = new AsyncLocalStorage()
/** { username, session } of the verified operator, or null (bootstrap, user or system work). */
export const verifiedOperator = () => operatorContext.getStore() ?? null
