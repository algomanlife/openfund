export type PaintKind = 'purchase' | 'completion' | 'payout' | 'trial' | 'stage_pass' | 'trial_pass'
export interface PaintCertificate { serial: string; kind: PaintKind; status: string; holder: string; plan: string; amount: string; currency: string; issuedAt: string }
export interface Palette { top: string; mid: string; glow: string; accent: string; soft: string; metal: string[] }
export const CERTIFICATE_SIZE: 2000
export const PALETTES: Record<PaintKind, Palette>
export function drawCertificate(options: {
  canvas: HTMLCanvasElement
  createCanvas: (width: number, height: number) => HTMLCanvasElement
  mark: HTMLImageElement
  qr: HTMLCanvasElement | null
  certificate: PaintCertificate | null
  kind: PaintKind
  locale: string
  t: (key: any) => string
  fontStack: (weight: number) => string
}): void
