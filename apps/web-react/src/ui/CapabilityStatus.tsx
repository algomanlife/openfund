/* The state of a capability as the customer must read it (OPS S1). The text
   comes from src/data/capabilityStatus.ts, never from CMS copy. */
import { CAPABILITIES, STATE_LABELS, type CapabilityId } from '../data/capabilityStatus'
import type { AppLocale } from '../i18n/locales'

export default function CapabilityStatus({ id, locale }: { id: CapabilityId; locale: AppLocale }) {
  const c = CAPABILITIES[id]
  return <p className="capability-status" data-capability={id} data-state={c.state}>
    <span className="capability-status-label">{STATE_LABELS[c.state][locale]}</span>
    <span className="capability-status-note">{c.note[locale]}</span>
  </p>
}
