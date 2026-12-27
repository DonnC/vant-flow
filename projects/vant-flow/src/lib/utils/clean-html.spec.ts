import { cleanHtml } from './clean-html';

describe('cleanHtml', () => {
  it('keeps inline layout and colour', () => {
    const html = cleanHtml('<section style="display:grid;gap:16px;color:#0f172a"><a href="/desk/app/Task" style="color:#2563eb">All</a></section>');
    expect(html).toContain('style="display:grid;gap:16px;color:#0f172a"');
    expect(html).toContain('href="/desk/app/Task"');
  });

  it('removes scripts, handlers, script links and styles that load or pin themselves', () => {
    const html = cleanHtml('<p onclick="alert(1)">Hi</p><script>alert(2)</script><a href="java\tscript:alert(3)">x</a>'
      + '<div style="background:url(https://evil.test/a.png)">b</div><div style="position: fixed;top:0">c</div>'
      + '<iframe src="https://evil.test"></iframe><form action="https://evil.test"><input name="p"></form><style>body{display:none}</style>'
      + '<img src="data:image/png;base64,AAAA"><img src="data:text/html;base64,AAAA">');
    expect(html).toContain('Hi');
    expect(html).not.toMatch(/onclick|<script|javascript|url\(|position: fixed|<iframe|<form|<input|<style/);
    expect(html).toContain('src="data:image/png;base64,AAAA"');
    expect(html).not.toContain('data:text/html');
  });

  it('gives links that open a new tab noopener', () => {
    expect(cleanHtml('<a href="https://example.com" target="_blank">x</a>')).toContain('rel="noopener noreferrer"');
  });
});
