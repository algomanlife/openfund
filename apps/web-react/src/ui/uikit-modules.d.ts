/* UIkit ships UMD bundles without type declarations; the website only reads
   the default export (see src/ui/uikit.ts). */
declare module 'uikit/dist/js/uikit-core.min.js' {
  const UIkit: { version: string; update: (element?: Element) => void }
  export default UIkit
}
