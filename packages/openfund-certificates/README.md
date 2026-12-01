# Openfund certificate drawing

`paint.mjs` draws the 2000x2000 certificate on any 2D canvas. It is shared by
the browser (`apps/web-react/src/features/certificates/export.ts`) and by the
server image recorded on chain (`apps/backend/certificate-image.js`, ADR 0073),
so both are the same design. Pure ES module, no dependencies: the caller
supplies the canvas, the mark, the QR code, the copy and the font stack.

Tests: `apps/backend/test/certificate-image.test.mjs`.
