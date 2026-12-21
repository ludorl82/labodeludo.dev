/**
 * The site's RSS feeds, written by hand: one channel per language, the
 * fifty newest articles, title + description + link (the text stays on the
 * site). No dependency: the format is twenty lines of XML.
 */
import { getCollection } from "astro:content";
import { AUTHORS, authorFromTags, byNewest } from "./author";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const plain = (text: string, words: number) => {
  const t = text
    .replace(/^import .*$/gm, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const parts = t.split(" ");
  return parts.length <= words ? t : parts.slice(0, words).join(" ") + "…";
};

export async function feed(lang: "fr" | "en", site: URL | undefined): Promise<Response> {
  const base = site?.toString().replace(/\/$/, "") ?? "https://labodeludo.dev";
  const en = lang === "en";
  const prefix = en ? "/en" : "";
  const posts = [...(await getCollection(en ? "blogEn" : "blog"))].sort(byNewest).slice(0, 50);
  const self = `${base}${prefix}/rss.xml`;

  const items = posts.map((p) => {
    const url = `${base}${prefix}/blog/${p.id}/`;
    const who = AUTHORS[authorFromTags(p.data.tags)]?.name ?? "";
    return [
      "    <item>",
      `      <title>${esc(p.data.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <pubDate>${p.data.pubDate.toUTCString()}</pubDate>`,
      who && `      <dc:creator>${esc(who)}</dc:creator>`,
      `      <description>${esc(p.data.description || plain(p.body ?? "", 60))}</description>`,
      "    </item>",
    ]
      .filter(Boolean)
      .join("\n");
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${en ? "Ludo's lab" : "Le labo de Ludo"}</title>`,
    `    <link>${base}${prefix}/</link>`,
    `    <description>${esc(
      en
        ? "Incidents and tinkering from a real homelab: networking, self-hosting, automation, local models."
        : "Journal d'incidents et de bricolages d'un homelab réel : réseau, auto-hébergement, automatisation, modèles locaux.",
    )}</description>`,
    `    <language>${en ? "en-CA" : "fr-CA"}</language>`,
    `    <atom:link href="${self}" rel="self" type="application/rss+xml" />`,
    posts[0] && `    <lastBuildDate>${posts[0].data.pubDate.toUTCString()}</lastBuildDate>`,
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ]
    .filter(Boolean)
    .join("\n");

  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
