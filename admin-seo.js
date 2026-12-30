const SEO_SITE_BASE = 'https://elmanuscritozen.com';

function seoEscapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function seoPlainText(text) {
  return seoEscapeHtml(String(text).replace(/\s+/g, ' ').trim());
}

function stripHtmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clampSeoText(text, max) {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/[…]+$/g, '')
    .trim();
  if (!clean) return '';
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastPunct = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  if (lastPunct >= Math.min(90, Math.floor(max * 0.55))) {
    return cut.slice(0, lastPunct + 1).trim();
  }
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function defaultSeoTitle(title) {
  return clampSeoText(title, 58);
}

function defaultMetaDescription(title, content) {
  let text = stripHtmlToText(content).replace(/^O:\s*/i, '');
  const skipFirst = /^(hay una (pregunta|escena|trampa|cosa|frase)|son las |son algo más|estoy pensando|llevo (toda|un rato)|tengo un amigo|déjame empezar)/i;
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const kept = [];
  for (const sentence of sentences) {
    if (!kept.length && (skipFirst.test(sentence) || sentence.length < 50)) continue;
    kept.push(sentence);
    if (kept.join(' ').length >= 120) break;
  }
  return clampSeoText(kept.join(' ') || `${title} En El Manuscrito Zen.`, 155);
}

function resolveSeoTitle(entry) {
  return defaultSeoTitle(entry.seoTitle || entry.title || 'El Manuscrito Zen');
}

function resolveMetaDescription(entry, contentHtml) {
  if (entry.metaDescription) return clampSeoText(entry.metaDescription, 160);
  return defaultMetaDescription(entry.title || '', contentHtml || entry.excerpt || '');
}

function seoFormatDateEs(iso) {
  try {
    return new Date(iso).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function postPublicPath(postId) {
  return `/entrada/${postId}/`;
}

function postPublicUrl(postId) {
  return `${SEO_SITE_BASE}${postPublicPath(postId)}`;
}

function absoluteAssetUrl(path) {
  if (!path) return `${SEO_SITE_BASE}/zen_hero.png`;
  if (/^https?:\/\//i.test(path)) return path;
  return `${SEO_SITE_BASE}/${String(path).replace(/^\//, '')}`;
}

function buildArticleJsonLd(entry, description) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: entry.title,
    description: description || entry.metaDescription || entry.excerpt || '',
    inLanguage: 'es',
    datePublished: entry.date,
    dateModified: entry.date,
    image: [absoluteAssetUrl(entry.cover)],
    author: {
      '@type': 'Organization',
      name: 'El Manuscrito Zen',
      url: SEO_SITE_BASE,
    },
    publisher: {
      '@type': 'Organization',
      name: 'El Manuscrito Zen',
      url: SEO_SITE_BASE,
      logo: {
        '@type': 'ImageObject',
        url: `${SEO_SITE_BASE}/enso.png`,
      },
    },
    mainEntityOfPage: postPublicUrl(entry.id),
  });
}

function buildCoverFigureHtml(entry) {
  const cover = entry.cover || '';
  if (!cover || cover === 'zen_hero.png' || cover.endsWith('/zen_hero.png')) {
    return '';
  }
  const src = seoEscapeHtml(`../../${String(cover).replace(/^\//, '')}`);
  const alt = seoEscapeHtml(entry.title);
  return `<figure class="post-page-figure">
          <img src="${src}" alt="${alt}" class="post-page-cover" />
        </figure>`;
}


const RELATED_STOPWORDS = new Set([
  'para','como','cuando','donde','desde','sobre','entre','tambien','porque','esto','esta','este','estos','estas','una','unos','unas','los','las','del','que','con','sin','por','para','zen','budismo','budista','meditacion','practica','manuscrito'
]);

function relatedTokens(text) {
  return new Set(
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .match(/[a-zñ]{4,}/g)
      ?.filter((word) => !RELATED_STOPWORDS.has(word)) || []
  );
}

function relatedPosts(entry, posts, limit = 3) {
  const current = relatedTokens(`${entry.title} ${entry.excerpt || ''} ${entry.metaDescription || ''}`);
  return [...(Array.isArray(posts) ? posts : [])]
    .filter((post) => post.id !== entry.id)
    .map((post) => {
      const words = relatedTokens(`${post.title} ${post.excerpt || ''} ${post.metaDescription || ''}`);
      let score = 0;
      words.forEach((word) => { if (current.has(word)) score += 1; });
      return { post, score };
    })
    .sort((a, b) => b.score - a.score || new Date(b.post.date) - new Date(a.post.date))
    .slice(0, limit)
    .map(({ post }) => post);
}

function buildRelatedPostsHtml(entry, posts) {
  const related = relatedPosts(entry, posts);
  if (!related.length) return '';
  const cards = related.map((post) => {
    const title = seoEscapeHtml(post.title || 'Entrada del blog');
    const href = seoEscapeHtml(postPublicPath(post.id));
    const cover = seoEscapeHtml(`../../${String(post.cover || 'zen_hero.png').replace(/^\//, '')}`);
    return `<a class="related-post-card" href="${href}">
          <img src="${cover}" alt="${title}" onerror="this.src='../../zen_hero.png'" />
          <span>${title}</span>
        </a>`;
  }).join('\n        ');
  return `<nav class="related-posts" aria-label="Entradas relacionadas">
      <h2>Seguir leyendo</h2>
      <div class="related-posts-grid">
        ${cards}
      </div>
    </nav>`;
}

function buildEntryPageHtml(entry, contentHtml, posts = []) {
  const title = seoEscapeHtml(entry.title);
  const seoTitle = seoPlainText(resolveSeoTitle(entry));
  const description = seoPlainText(resolveMetaDescription(entry, contentHtml));
  const canonical = postPublicUrl(entry.id);
  const ogImage = absoluteAssetUrl(entry.cover);
  const dateLabel = seoFormatDateEs(entry.date);
  const dateAttr = seoEscapeHtml(entry.date);
  const postId = seoEscapeHtml(entry.id);
  const jsonLdDescription = resolveMetaDescription(entry, contentHtml);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-6X3J9MSSP4"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-6X3J9MSSP4');
  </script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#f5f0e8" />
  <meta name="robots" content="index, follow" />
  <title>${seoTitle} — El Manuscrito Zen</title>
  <meta name="description" content="${description}" />
  <meta name="author" content="El Manuscrito Zen" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:site_name" content="El Manuscrito Zen" />
  <meta property="og:title" content="${seoTitle}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="${ogImage}" />
  <meta property="og:image:alt" content="${title}" />
  <meta property="og:locale" content="es_ES" />
  <meta property="article:published_time" content="${dateAttr}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${seoTitle}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${ogImage}" />
  <meta name="twitter:image:alt" content="${title}" />
  <script type="application/ld+json">${buildArticleJsonLd(entry, jsonLdDescription)}</script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Zen+Kaku+Gothic+New:wght@300;400;500&family=Noto+Serif:ital,wght@0,300;0,400;1,300;1,400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../styles.css?v=27" />
</head>
<body>
  <main class="main-content post-page">
    <article class="post-page-article">
      <div class="post-view-body" id="post-view-body">
        <header class="post-view-meta">
          <h1>${title}</h1>
          <time datetime="${dateAttr}">${dateLabel}</time>
        </header>
        ${buildCoverFigureHtml(entry)}
        ${contentHtml}
      </div>
    </article>
    ${buildRelatedPostsHtml(entry, posts)}
  </main>

  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-logo">
        <span class="footer-symbol"><img src="../../enso.png" alt="Ensō" class="enso-img" /></span>
        <span class="footer-name">El Manuscrito Zen</span>
      </div>
      <p class="footer-phrase">"Respira. Estás aquí."</p>
      <p class="footer-copy">© 2026 El Manuscrito Zen · Hecho con presencia</p>
    </div>
  </footer>

  <script src="../../navbar.js"></script>
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const navbar = document.getElementById('navbar');
      if (navbar) navbar.classList.add('scrolled');
    });
  </script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js"></script>
  <script src="../../comments-config.js"></script>
  <script src="../../comments.js?v=8"></script>
  <script>
    window.currentPosts = [{ id: '${postId}', title: ${JSON.stringify(entry.title)} }];
    document.addEventListener('DOMContentLoaded', () => {
      if (typeof mountCommentsForPost === 'function') {
        mountCommentsForPost('${postId}');
      }
    });
  </script>
</body>
</html>
`;
}

function buildPreviewPageHtml(entry, contentHtml, options = {}) {
  const title = seoEscapeHtml(entry.title);
  const dateLabel = seoFormatDateEs(entry.date);
  const dateAttr = seoEscapeHtml(entry.date);
  const coverSrc = options.coverSrc || '';
  const showCover = Boolean(coverSrc);
  const scheduledLabel = seoEscapeHtml(options.scheduledLabel || dateLabel);
  const bannerText = options.scheduled
    ? `Vista previa — programada para ${scheduledLabel}`
    : 'Vista previa — así se verá al publicar';

  const coverHtml = showCover
    ? `<figure class="post-page-figure">
          <img src="${seoEscapeHtml(coverSrc)}" alt="${title}" class="post-page-cover" />
        </figure>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#f5f0e8" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${title} (vista previa) — El Manuscrito Zen</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Zen+Kaku+Gothic+New:wght@300;400;500&family=Noto+Serif:ital,wght@0,300;0,400;1,300;1,400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/styles.css?v=30" />
</head>
<body>
  <main class="main-content post-page">
    <article class="post-page-article">
      <div class="post-view-body" id="post-view-body">
        <p class="preview-banner">${bannerText}</p>
        <header class="post-view-meta">
          <h1>${title}</h1>
          <time datetime="${dateAttr}">${dateLabel}</time>
        </header>
        ${coverHtml}
        ${contentHtml}
      </div>
    </article>
  </main>

  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-logo">
        <span class="footer-symbol"><img src="/enso.png" alt="Ensō" class="enso-img" /></span>
        <span class="footer-name">El Manuscrito Zen</span>
      </div>
      <p class="footer-phrase">"Respira. Estás aquí."</p>
      <p class="footer-copy">© 2026 El Manuscrito Zen · Hecho con presencia</p>
    </div>
  </footer>

  <script src="/navbar.js"></script>
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const navbar = document.getElementById('navbar');
      if (navbar) navbar.classList.add('scrolled');
    });
  </script>
</body>
</html>
`;
}

function sortedPosts(posts) {
  return [...(Array.isArray(posts) ? posts : [])].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );
}

function buildStaticFeaturedCard(post) {
  if (!post) return '';
  const title = seoEscapeHtml(post.title || 'Entrada del blog');
  const href = seoEscapeHtml(postPublicPath(post.id));
  const cover = seoEscapeHtml(post.cover || 'zen_hero.png');
  return `<a href="${href}" class="featured-card post-card-link">
        <img src="${cover}" alt="${title}" class="featured-img" onerror="this.src='zen_hero.png'" />
        <div class="featured-content">
          <h2>${title}</h2>
          <p>${seoEscapeHtml(String(post.excerpt || '').replace(/\s+/g, ' ').trim())}</p>
        </div>
      </a>`;
}

function buildStaticPostCard(post) {
  const title = seoEscapeHtml(post.title || 'Entrada del blog');
  const href = seoEscapeHtml(postPublicPath(post.id));
  const cover = seoEscapeHtml(post.cover || 'zen_hero.png');
  return `<a href="${href}" class="post-card post-card-link">
        <img src="${cover}" alt="${title}" class="post-card-img" onerror="this.src='zen_hero.png'" />
        <div class="post-card-body">
          <h2>${title}</h2>
          <p>${seoEscapeHtml(String(post.excerpt || '').replace(/\s+/g, ' ').trim())}</p>
        </div>
      </a>`;
}

function buildStaticArchiveItem(post) {
  const title = seoEscapeHtml(post.title || 'Entrada del blog');
  const href = seoEscapeHtml(postPublicPath(post.id));
  const cover = seoEscapeHtml(post.cover || 'zen_hero.png');
  const date = seoEscapeHtml(post.date || '');
  return `<article class="archive-item" data-post-id="${seoEscapeHtml(post.id)}">
        <img src="${cover}" alt="${title}" class="archive-item-img" onerror="this.src='zen_hero.png'" />
        <div class="archive-item-body">
          <h2 class="archive-item-heading">
            <a href="${href}" class="archive-item-title">${title}</a>
          </h2>
          <div class="archive-item-meta">
            <time datetime="${date}">${seoEscapeHtml(seoFormatDateEs(post.date))}</time>
            <span class="archive-item-comments" data-comment-count>Comentarios</span>
          </div>
        </div>
      </article>`;
}

function replaceMarkedSection(html, marker, content) {
  const pattern = new RegExp(
    `(<!-- ${marker}:inicio -->)[\\s\\S]*?(<!-- ${marker}:fin -->)`
  );
  if (!pattern.test(html)) {
    throw new Error(`Falta el marcador ${marker} en la plantilla.`);
  }
  return html.replace(pattern, `$1\n${content}\n      $2`);
}

function buildStaticHomeHtml(indexHtml, posts) {
  const ordered = sortedPosts(posts);
  const withFeatured = replaceMarkedSection(
    indexHtml,
    'entradas-destacada',
    ordered.length ? `      ${buildStaticFeaturedCard(ordered[0])}` : ''
  );
  return replaceMarkedSection(
    withFeatured,
    'entradas-recientes',
    ordered.slice(1).map((post) => `      ${buildStaticPostCard(post)}`).join('\n')
  );
}

function buildStaticArchiveHtml(archiveHtml, posts) {
  return replaceMarkedSection(
    archiveHtml,
    'archivo-entradas',
    sortedPosts(posts).map((post) => `      ${buildStaticArchiveItem(post)}`).join('\n')
  );
}

function buildSitemapXml(posts) {
  const today = new Date().toISOString().slice(0, 10);
  const staticPages = [
    { loc: `${SEO_SITE_BASE}/`, priority: '1.0' },
    { loc: `${SEO_SITE_BASE}/archivo.html`, priority: '0.8' },
    { loc: `${SEO_SITE_BASE}/sobre.html`, priority: '0.6' },
    { loc: `${SEO_SITE_BASE}/dojo.html`, priority: '0.5' },
  ];

  const entries = Array.isArray(posts) ? posts : [];
  const urls = [
    ...staticPages.map((page) => ({ ...page, lastmod: today })),
    ...entries.map((post) => ({
      loc: postPublicUrl(post.id),
      lastmod: (post.date || today).slice(0, 10),
      priority: '0.7',
    })),
  ];

  const body = urls
    .map(
      (item) => `  <url>
    <loc>${item.loc}</loc>
    <lastmod>${item.lastmod}</lastmod>
    <priority>${item.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SEO_SITE_BASE,
    postPublicPath,
    postPublicUrl,
    defaultSeoTitle,
    defaultMetaDescription,
    resolveSeoTitle,
    resolveMetaDescription,
    buildEntryPageHtml,
    buildPreviewPageHtml,
    buildSitemapXml,
    buildStaticHomeHtml,
    buildStaticArchiveHtml,
  };
} else if (typeof window !== 'undefined') {
  window.ZEN_SEO = {
    SEO_SITE_BASE,
    defaultSeoTitle,
    defaultMetaDescription,
    resolveSeoTitle,
    resolveMetaDescription,
    buildEntryPageHtml,
    buildPreviewPageHtml,
    buildSitemapXml,
    buildStaticHomeHtml,
    buildStaticArchiveHtml,
  };
}
