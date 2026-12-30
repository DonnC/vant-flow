/**
 * Cleans HTML from a form's Html field, Text Editor content or an Html page block before it shows, whoever wrote it.
 * Removes what can run or reach out: scripts, frames, embedded objects, `<style>`, `<base>`, form controls, event
 * handler attributes, script links, and inline styles that load from elsewhere or pin themselves over the page. Inline
 * layout and colour (`style="display:grid;color:#475569"`) are kept, which Angular's own cleaning would remove.
 */
const REMOVED = new Set(['script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'link', 'meta', 'base',
  'form', 'input', 'button', 'textarea', 'select', 'option', 'template', 'noscript', 'foreignobject', 'portal']);
const URL_ATTRIBUTES = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'poster', 'background', 'cite', 'srcset']);
const SAFE_LINK = /^(?:https?:|mailto:|tel:|#|\/(?!\/)|\.{0,2}\/|[^:]*$)/i;
const SAFE_IMAGE = /^data:image\/(?:png|gif|jpe?g|webp);base64,/i;
const UNSAFE_STYLE = /url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:|-moz-binding|position\s*:\s*(?:fixed|sticky)/i;

export function cleanHtml(html: unknown): string {
  const source = html == null ? '' : String(html);
  if (!source.trim()) return '';
  if (typeof DOMParser === 'undefined') return source.replace(/<[^>]*>/g, '');
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${source}`, 'text/html');
  clean(doc.body);
  return doc.body.innerHTML;
}

/**
 * A frame with an empty `sandbox` attribute can run no scripts, submit no forms and navigate nothing, so a preview
 * shown in one (`<iframe sandbox srcdoc="...">`) is kept, with only its inline document.
 */
function sealedFrame(element: Element): boolean {
  return element.localName.toLowerCase() === 'iframe' && element.hasAttribute('sandbox') && element.getAttribute('sandbox')!.trim() === '';
}

function clean(root: Element): void {
  for (const element of Array.from(root.querySelectorAll('*'))) {
    if (sealedFrame(element)) {
      for (const attribute of Array.from(element.attributes)) {
        const name = attribute.name.toLowerCase();
        const keep = name === 'sandbox' || name === 'srcdoc' || name === 'title' || name === 'class'
          || (name === 'style' && !UNSAFE_STYLE.test(attribute.value));
        if (!keep) element.removeAttribute(attribute.name);
      }
      continue;
    }
    if (REMOVED.has(element.localName.toLowerCase())) {
      element.remove();
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.replace(/[\u0000-\u0020]/g, '');
      if (name.startsWith('on') || name === 'srcdoc') element.removeAttribute(attribute.name);
      else if (URL_ATTRIBUTES.has(name)) {
        const allowed = name === 'src' && SAFE_IMAGE.test(value) ? true : name === 'srcset' ? !/javascript:/i.test(value) : SAFE_LINK.test(value);
        if (!allowed) element.removeAttribute(attribute.name);
      } else if (name === 'style' && UNSAFE_STYLE.test(attribute.value)) element.removeAttribute(attribute.name);
    }
    // Links that open elsewhere cannot reach back into this page.
    if (element.localName === 'a' && element.getAttribute('target') === '_blank') element.setAttribute('rel', 'noopener noreferrer');
  }
}
