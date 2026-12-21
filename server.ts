import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IDTF_NEWS_URL = 'https://www.icrt-idtf.com/news/';
const ALLOWED_FETCH_HOSTS = new Set(['www.icrt-idtf.com', 'icrt-idtf.com']);
const ALLOWED_ATTACHMENT_HOSTS = new Set([
  'www.icrt-idtf.com',
  'icrt-idtf.com',
  'www.gmpplus.org',
  'gmpplus.org',
]);

const CACHE_TTL_MS = 15 * 60 * 1000;

type IdtfAttachment = {
  kind: 'new_products' | 'modifications' | 'document';
  label: string;
  url: string;
};

type IdtfNewsletter = {
  id: string;
  title: string;
  url: string;
  publishedDate: string;
  isoDate: string;
  summary: string;
  attachments: IdtfAttachment[];
};

type IdtfFeedPayload = {
  sourceUrl: string;
  fetchedAt: string;
  cached: boolean;
  newsletters: IdtfNewsletter[];
  error?: string;
};

let cache: { timestamp: number; payload: IdtfFeedPayload } | null = null;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&#39;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&ndash;|&mdash;/gi, '–')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function isAllowedUrl(rawUrl: string, allowSet: Set<string>): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return allowSet.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function toIsoDate(dmy: string): string {
  const m = dmy.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return '';
  return `${m[3]}-${m[2]}-${m[1]}`;
}

async function fetchHtml(url: string, timeoutMs = 6500): Promise<string> {
  if (!isAllowedUrl(url, ALLOWED_FETCH_HOSTS)) {
    throw new Error('URL source non autorisée');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'VracConform-BYOD/1.0 (+https://www.icrt-idtf.com/)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} depuis icrt-idtf.com`);
    }
    const finalUrl = response.url || url;
    if (!isAllowedUrl(finalUrl, ALLOWED_FETCH_HOSTS)) {
      throw new Error('Redirection externe bloquée');
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

function parseNewsletterPage(url: string, html: string): IdtfNewsletter | null {
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = h1Match ? stripTags(h1Match[1]) : '';
  if (!title) return null;

  const dateMatch = html.match(/\b(\d{2}-\d{2}-\d{4})\b/);
  const publishedDate = dateMatch ? dateMatch[1] : '';
  const isoDate = toIsoDate(publishedDate);

  let summary = '';
  if (publishedDate) {
    const dateIdx = html.indexOf(publishedDate);
    if (dateIdx > -1) {
      const slice = stripTags(html.slice(dateIdx, dateIdx + 2400))
        .replace(publishedDate, '')
        .replace(/\bback to overview\b/gi, '')
        .replace(/\bPrint\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      const cutAt = slice.search(/(New products classified|Modifications in classified|Please note|Click on)/i);
      summary = (cutAt > 80 ? slice.slice(0, cutAt) : slice.slice(0, 420)).trim();
    }
  }

  const seenPdf = new Set<string>();
  const attachments: IdtfAttachment[] = [];
  const pdfRegex = /href="(https:\/\/[^"]+\.pdf(?:\?[^"]*)?)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null = null;
  while ((match = pdfRegex.exec(html)) !== null) {
    const pdfUrl = match[1].trim();
    const rawLabel = stripTags(match[2]);
    if (!isAllowedUrl(pdfUrl, ALLOWED_ATTACHMENT_HOSTS)) continue;
    if (seenPdf.has(pdfUrl)) continue;
    if (/user-manual-idtf/i.test(pdfUrl)) continue;
    seenPdf.add(pdfUrl);

    const lower = `${rawLabel} ${pdfUrl}`.toLowerCase();
    let kind: IdtfAttachment['kind'] = 'document';
    let label = rawLabel || 'Document PDF IDTF';

    if (lower.includes('new products') || lower.includes('tabel-1') || lower.includes('table-1')) {
      kind = 'new_products';
      label = 'Nouveaux produits classés IDTF (Table 1)';
    } else if (lower.includes('modification') || lower.includes('tabel-2') || lower.includes('table-2')) {
      kind = 'modifications';
      label = 'Modifications de produits classés IDTF (Table 2)';
    }

    attachments.push({ kind, label, url: pdfUrl });
  }

  const id = url
    .replace(/^https:\/\/www\.icrt-idtf\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/[^a-z0-9_-]/gi, '-');

  return {
    id,
    title,
    url,
    publishedDate,
    isoDate,
    summary,
    attachments,
  };
}

export async function fetchIdtfUpdates(forceRefresh = false): Promise<IdtfFeedPayload> {
  const now = Date.now();
  if (!forceRefresh && cache && now - cache.timestamp < CACHE_TTL_MS) {
    return { ...cache.payload, cached: true };
  }

  const fetchedAt = new Date().toISOString();
  try {
    const indexHtml = await fetchHtml(IDTF_NEWS_URL, 7000);
    const linkMatches = [
      ...indexHtml.matchAll(/href="(https:\/\/www\.icrt-idtf\.com\/[^"]*newsletter[^"]*\/)"/gi),
    ].map((m) => m[1]);

    const uniqueLinks = Array.from(new Set(linkMatches))
      .filter((u) => isAllowedUrl(u, ALLOWED_FETCH_HOSTS))
      .slice(0, 8);

    const results = await Promise.allSettled(
      uniqueLinks.map(async (link) => {
        const pageHtml = await fetchHtml(link, 6500);
        return parseNewsletterPage(link, pageHtml);
      })
    );

    const newsletters: IdtfNewsletter[] = [];
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value) {
        newsletters.push(r.value);
      }
    }

    newsletters.sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || ''));

    const payload: IdtfFeedPayload = {
      sourceUrl: IDTF_NEWS_URL,
      fetchedAt,
      cached: false,
      newsletters,
    };

    if (newsletters.length > 0) {
      cache = { timestamp: now, payload };
    }
    return payload;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue';
    if (cache) {
      return {
        ...cache.payload,
        cached: true,
        error: `Synchronisation temps réel indisponible (${message}). Dernier instantané conservé.`,
      };
    }
    return {
      sourceUrl: IDTF_NEWS_URL,
      fetchedAt,
      cached: false,
      newsletters: [],
      error: `Impossible de contacter icrt-idtf.com (${message}). Vérifiez la connexion réseau.`,
    };
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/idtf-updates', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const data = await fetchIdtfUpdates(forceRefresh);
    const statusCode = data.newsletters.length === 0 && data.error ? 502 : 200;
    res.setHeader('Cache-Control', 'no-store');
    res.status(statusCode).json(data);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VracConform serveur actif sur http://0.0.0.0:${PORT}`);
  });
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Échec démarrage serveur:', err);
    process.exit(1);
  });
}
