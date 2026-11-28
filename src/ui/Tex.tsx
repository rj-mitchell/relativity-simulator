import { useMemo } from 'react';
import katex from 'katex';

export function Tex({ expr, display = false }: { expr: string; display?: boolean }) {
  const html = useMemo(() => katex.renderToString(expr, { displayMode: display, throwOnError: false, output: 'html' }), [expr, display]);
  return <span className={display ? 'row' : undefined} style={display ? { display: 'block' } : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
}
