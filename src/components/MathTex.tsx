import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTexProps {
  tex: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Converts user-typed math expressions (e.g. "0.25x^2 + 0.5", "sqrt(x+2)", "sin(2x)")
 * into clean textbook LaTeX for KaTeX rendering.
 */
export function exprToLatex(raw: string): string {
  let s = raw.trim();
  if (!s) return '0';

  // Normalize unicode superscripts & middle dot from presets
  s = s
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/·/g, ' \\cdot ')
    .replace(/\*/g, ' \\cdot ');

  // Convert sqrt(...) -> \sqrt{...}
  s = s.replace(/\bsqrt\(([^()]+)\)/gi, '\\sqrt{$1}');
  // Convert abs(...) -> \left|...\right|
  s = s.replace(/\babs\(([^()]+)\)/gi, '\\left|$1\\right|');
  // Convert exp(...) -> e^{...}
  s = s.replace(/\bexp\(([^()]+)\)/gi, 'e^{$1}');
  // Convert trig / log functions
  s = s.replace(/\b(sin|cos|tan|ln|log)\b/gi, (m) => `\\${m.toLowerCase()}`);
  // Convert pi -> \pi
  s = s.replace(/\bpi\b/gi, '\\pi');
  // Convert ^(expr) -> ^{expr}
  s = s.replace(/\^\(([^()]+)\)/g, '^{$1}');
  // Convert ^token -> ^{token}
  s = s.replace(/\^([0-9a-zA-Z.-]+)/g, '^{$1}');

  return s;
}

export const MathTex: React.FC<MathTexProps> = ({
  tex,
  displayMode = false,
  className = '',
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return tex;
    }
  }, [tex, displayMode]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
