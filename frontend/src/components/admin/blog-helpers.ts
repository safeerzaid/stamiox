import { BLOG_POSTS, BlogPost } from '@/data/blogs';

/** built-in articles still visible on the site + dashboard posts that are live */
export function blogTotals(blogs: any) {
  const removed = new Set<string>([...(blogs?.hiddenBuiltinSlugs || []), ...(blogs?.replacedBuiltinSlugs || [])]);
  const builtinLive = BLOG_POSTS.filter((p) => !removed.has(p.slug)).length;
  return { live: builtinLive + (blogs?.published || 0), builtinLive, drafts: blogs?.drafts || 0, scheduled: blogs?.scheduled || 0 };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Turn a built-in article (structured data in the site's code) into editor HTML, so an admin
 * can convert it into an editable post. Callouts, steps and spec tables are kept.
 */
export function builtinToHtml(p: BlogPost): string {
  const out: string[] = [];
  if (p.subtitle) out.push(`<p><em>${esc(p.subtitle)}</em></p>`);
  if (p.keyTakeaways?.length) {
    out.push('<h2>Key takeaways</h2>');
    out.push(`<ul>${p.keyTakeaways.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>`);
  }
  for (const s of p.sections) {
    out.push(`<h2>${esc(s.title)}</h2>`);
    s.paragraphs.forEach((para) => out.push(`<p>${esc(para)}</p>`));
    if (s.steps?.length) out.push(`<ol>${s.steps.map((st) => `<li><strong>${esc(st.title)}</strong> — ${esc(st.desc)}</li>`).join('')}</ol>`);
    if (s.specs?.length) {
      out.push(
        `<table><tbody><tr><th>Parameter</th><th>Value</th><th>Recommendation</th></tr>${s.specs
          .map((sp) => `<tr><td>${esc(sp.label)}</td><td>${esc(sp.value)}</td><td>${esc(sp.recommendation)}</td></tr>`)
          .join('')}</tbody></table>`
      );
    }
    if (s.callout) out.push(`<blockquote><p><strong>${esc(s.callout.title)}</strong> ${esc(s.callout.text)}</p></blockquote>`);
  }
  return out.join('\n');
}
