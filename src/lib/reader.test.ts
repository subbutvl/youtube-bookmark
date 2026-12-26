// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractArticle, findRanges } from './reader';

const para = (n: number) => `<p>Paragraph ${n} of the article, with enough words in it to read like real prose about feeds and readers and the web.</p>`;
const PAGE = `<!doctype html><html><head><title>Big news | Example</title><meta property="og:site_name" content="Example News"></head>
<body>
  <nav><a href="/">Home</a><a href="/about">About</a></nav>
  <article>
    <h1>Big news</h1>
    <p class="byline">By Jane Doe</p>
    ${Array.from({ length: 8 }, (_, i) => para(i + 1)).join('\n')}
    <p><img src="/img/photo.jpg" alt="Photo"><img src="data:image/gif;base64,R0lGOD" data-src="/img/lazy.jpg" alt="Lazy"></p>
    <p>See <a href="/more">more</a>.</p>
    <script>alert('x')</script>
    <iframe src="https://ads.example.net/"></iframe>
    <p style="color:red" onclick="evil()">Styled paragraph that must lose its style and handler but keep its words for the reader.</p>
  </article>
  <footer>Copyright</footer>
</body></html>`;

describe('reader view', () => {
  it('keeps the article, makes addresses absolute and strips anything active', () => {
    const a = extractArticle(PAGE, 'https://news.example.com/2026/big-news')!;
    expect(a).not.toBeNull();
    expect(a.title).toContain('Big news');
    expect(a.siteName).toBe('Example News');
    expect(a.html).toContain('Paragraph 8 of the article');
    expect(a.html).toContain('https://news.example.com/img/photo.jpg');
    expect(a.html).toContain('https://news.example.com/img/lazy.jpg');
    expect(a.html).toContain('href="https://news.example.com/more"');
    expect(a.html).toContain('referrerpolicy="no-referrer"');
    expect(a.html).not.toMatch(/<script|<iframe|onclick|style=|alert\(/);
    expect(a.html).not.toContain('Copyright');
    expect(a.minutes).toBeGreaterThanOrEqual(1);
  });

  it('gives up on pages without an article', () => {
    expect(extractArticle('<html><body><nav><a href="/">Home</a></nav></body></html>', 'https://example.com/')).toBeNull();
    expect(extractArticle('', 'https://example.com/')).toBeNull();
  });

  it('finds saved highlights across elements, ignoring spacing and case', () => {
    const root = document.createElement('div');
    root.innerHTML = '<p>The quick <b>brown</b>\n   fox</p><p>jumps over</p>';
    const [r] = findRanges(root, ['quick brown fox']);
    expect(r.toString()).toBe('quick brown\n   fox');
    expect(findRanges(root, ['FOX'])[0].toString()).toBe('fox');
    expect(findRanges(root, ['not there'])).toEqual([]);
  });
});
