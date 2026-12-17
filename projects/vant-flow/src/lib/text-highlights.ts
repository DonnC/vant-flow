import { InjectionToken } from '@angular/core';

export type VfHighlightTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

/** Text worth noticing in a Data, Text or Text Editor field. Only a look: the value stays as typed. */
export interface VfTextHighlight {
  /** What a field's `text_highlights` calls it. */
  name: string;
  /** Its switch in the builder. */
  label: string;
  /** What to look for, within one line or paragraph. */
  pattern: string | RegExp;
  /** Default `primary`. */
  tone?: VfHighlightTone;
}

/** A highlight by name, or one written on the field itself. */
export type VfFieldHighlight = string | Pick<VfTextHighlight, 'pattern' | 'tone'>;

/** `{{ doc.name }}`, filled in when a template is used. */
export const VF_PLACEHOLDER_HIGHLIGHT: VfTextHighlight = { name: 'placeholder', label: 'Highlight {{ }}', pattern: /\{\{[^{}]+\}\}/ };

/** The named highlights of this host: the built-in ones, then those given to `provideVfFlow({ textHighlights })`. */
export const VF_TEXT_HIGHLIGHTS = new InjectionToken<readonly VfTextHighlight[]>('VF_TEXT_HIGHLIGHTS', {
  providedIn: 'root', factory: () => [VF_PLACEHOLDER_HIGHLIGHT]
});

export interface VfHighlightRule { pattern: RegExp; tone: VfHighlightTone }
export interface VfTextPart { text: string; tone: VfHighlightTone | null }

const TONES: readonly string[] = ['primary', 'success', 'warning', 'danger', 'neutral'];

/** The rules behind a field's `text_highlights`. Unknown names and broken patterns are skipped. */
export function highlightRules(wanted: unknown, known: readonly VfTextHighlight[]): VfHighlightRule[] {
  return (Array.isArray(wanted) ? wanted as VfFieldHighlight[] : []).flatMap(entry => {
    const rule = typeof entry === 'string' ? known.find(highlight => highlight.name === entry) : entry;
    if (!rule?.pattern) return [];
    try {
      const [source, flags] = rule.pattern instanceof RegExp ? [rule.pattern.source, rule.pattern.flags] : [rule.pattern, ''];
      return [{ pattern: new RegExp(source, [...new Set(`${flags.replace('y', '')}g`)].join('')), tone: TONES.includes(rule.tone ?? '') ? rule.tone! : 'primary' }];
    } catch {
      return [];
    }
  });
}

/** Splits text into plain and highlighted parts, line by line. Where two rules overlap, the earlier rule wins. */
export function highlightParts(text: string, rules: readonly VfHighlightRule[]): VfTextPart[] {
  const parts: VfTextPart[] = [];
  const add = (part: string, tone: VfHighlightTone | null) => {
    const last = parts.at(-1);
    if (!part) return;
    if (last && last.tone === null && tone === null) last.text += part;
    else parts.push({ text: part, tone });
  };
  for (const line of text.split(/(\n)/)) {
    const found: Array<{ from: number; to: number; tone: VfHighlightTone }> = [];
    for (const { pattern, tone } of rules) {
      for (const match of line.matchAll(pattern)) {
        const [from, to] = [match.index, match.index + match[0].length];
        if (to > from && !found.some(other => from < other.to && to > other.from)) found.push({ from, to, tone });
      }
    }
    let at = 0;
    for (const { from, to, tone } of found.sort((a, b) => a.from - b.from)) {
      add(line.slice(at, from), null);
      add(line.slice(from, to), tone);
      at = to;
    }
    add(line.slice(at), null);
  }
  return parts;
}
