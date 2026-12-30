export type MicroCmsImage = {
  url: string;
  height?: number;
  width?: number;
};

export type MicroCmsCategory = {
  id: string;
  name: string;
};

export type MicroCmsBlog = {
  id: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  revisedAt?: string;
  title: string;
  content: string;
  eyecatch?: MicroCmsImage;
  category?: MicroCmsCategory | null;
  date?: string;
};

type MicroCmsListResponse<T> = {
  contents: T[];
  totalCount: number;
  offset: number;
  limit: number;
};

function getEnv(name: string): string | undefined {
  const fromImportMeta = (import.meta.env as Record<string, string | undefined>)[name];
  const fromProcess = typeof process !== 'undefined' ? process.env[name] : undefined;
  return fromImportMeta || fromProcess;
}

let blogsCache: Promise<MicroCmsBlog[]> | null = null;

export function getAllBlogs(): Promise<MicroCmsBlog[]> {
  if (blogsCache) return blogsCache;

  blogsCache = (async () => {
    const rawDomain = getEnv('MICROCMS_SERVICE_DOMAIN');
    const apiKey = getEnv('MICROCMS_API_KEY');

    if (!rawDomain || !apiKey) {
      throw new Error(
        '環境変数 MICROCMS_SERVICE_DOMAIN または MICROCMS_API_KEY が設定されていません。'
      );
    }

    const serviceDomain = rawDomain
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/\.microcms\.io.*$/, '');

    const limit = 100;
    let offset = 0;
    const all: MicroCmsBlog[] = [];

    while (true) {
      const url = new URL(`https://${serviceDomain}.microcms.io/api/v1/blogs`);
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('offset', String(offset));
      url.searchParams.set('orders', '-publishedAt');

      const res = await fetch(url.toString(), {
        headers: { 'X-MICROCMS-API-KEY': apiKey.trim() },
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`microCMS API エラー (${res.status}): ${body}`);
      }

      const data = (await res.json()) as MicroCmsListResponse<MicroCmsBlog>;
      all.push(...data.contents);

      if (all.length >= data.totalCount || data.contents.length === 0) {
        break;
      }
      offset += limit;
    }

    all.sort((a, b) => getDisplayDate(b).getTime() - getDisplayDate(a).getTime());

    return all;
  })();

  return blogsCache;
}

export function getDisplayDate(post: MicroCmsBlog): Date {
  return new Date(post.date || post.publishedAt || post.createdAt);
}

export function formatJaDate(date: Date): string {
  return date.toLocaleDateString('ja-JP', {
    dateStyle: 'long',
    timeZone: 'Asia/Tokyo',
  });
}

export function optimizeMicroCmsUrl(rawUrl: string, width = 1200, quality = 80): string {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.endsWith('microcms-assets.io')) {
      return rawUrl;
    }
    parsed.searchParams.set('w', String(width));
    parsed.searchParams.set('fit', 'max');
    parsed.searchParams.set('fm', 'webp');
    parsed.searchParams.set('q', String(quality));
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function optimizeContentImages(html: string): string {
  if (!html) return '';
  return html.replace(/<img\b([^>]*?)(\s*\/?)>/gi, (_match, attrs: string, selfClose: string) => {
    let nextAttrs = attrs.replace(
      /\bsrc=(["'])(.*?)\1/i,
      (_srcMatch, quote: string, value: string) => {
        const unescaped = value.replace(/&amp;/g, '&');
        const optimized = optimizeMicroCmsUrl(unescaped, 1200, 82);
        const escaped = optimized.replace(/&/g, '&amp;');
        return `src=${quote}${escaped}${quote}`;
      }
    );
    if (!/\bloading\s*=/i.test(nextAttrs)) {
      nextAttrs += ' loading="lazy"';
    }
    if (!/\bdecoding\s*=/i.test(nextAttrs)) {
      nextAttrs += ' decoding="async"';
    }
    return `<img${nextAttrs}${selfClose}>`;
  });
}

export function createExcerpt(html: string, maxLength = 75): string {
  if (!html) return '';
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '…';
}

export function getCategorySummaries(posts: MicroCmsBlog[]) {
  const map = new Map<string, { id: string; name: string; count: number }>();
  for (const post of posts) {
    if (!post.category?.id) continue;
    const current = map.get(post.category.id);
    if (current) {
      current.count += 1;
    } else {
      map.set(post.category.id, {
        id: post.category.id,
        name: post.category.name,
        count: 1,
      });
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
}

export type MicroCmsProfile = {
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
  revisedAt?: string;
  summary?: string;
  lead?: string;
  photo?: MicroCmsImage;
  photoCaption?: string;
  content: string;
};

let profileCache: Promise<MicroCmsProfile | null> | null = null;

export function getProfile(): Promise<MicroCmsProfile | null> {
  if (profileCache) return profileCache;

  profileCache = (async () => {
    const rawDomain = getEnv('MICROCMS_SERVICE_DOMAIN');
    const apiKey = getEnv('MICROCMS_API_KEY');

    if (!rawDomain || !apiKey) {
      return null;
    }

    const serviceDomain = rawDomain
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/\.microcms\.io.*$/, '');

    try {
      const res = await fetch(`https://${serviceDomain}.microcms.io/api/v1/profile`, {
        headers: { 'X-MICROCMS-API-KEY': apiKey.trim() },
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        console.warn(`microCMS profile API エラー (${res.status}): ${body}`);
        return null;
      }

      return (await res.json()) as MicroCmsProfile;
    } catch (error) {
      console.warn('microCMS profile の取得に失敗しました:', error);
      return null;
    }
  })();

  return profileCache;
}
