# Static markup helpers

render2Mkup renders a ReactNode to static markup with React's server renderer. render2Frag parses that markup in a template and returns a DocumentFragment for insertion. Event listeners are installed separately; no React root is mounted. waitForDomPaint resolves after the requested animation-frame cycles. Only trusted static component trees and escaped text belong in the render helpers.
