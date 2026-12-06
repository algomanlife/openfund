import { useTerminal } from '../terminal/TerminalContext'
import OpenChartWorkspace from './OpenChartWorkspace'

/* Open Chart inside the terminal (/:locale/<product>/openchart, owner
   request 2026-12-06): the same tabs, symbol search and per-wallet saving as
   /:locale/openchart, under the terminal header. The Chart tab keeps the
   trading workspace with Quick Trade. */
export default function TerminalOpenChart() {
  const { locale } = useTerminal()
  return <OpenChartWorkspace locale={locale} className="oc-in-terminal" />
}
