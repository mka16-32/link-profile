function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ensureAbsoluteUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '#';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (/^javascript:/i.test(trimmed)) return '#';
  return `https://${trimmed}`;
}

function detectSnsIcon(title, url) {
  const target = `${title || ''} ${url || ''}`.toLowerCase();

  const rules = [
    { key: ['twitter.com', 'x.com', 'twitter', 'エックス'], icon: 'fa-brands fa-x-twitter', color: '#0f172a' },
    { key: ['instagram.com', 'instagram', 'インスタ'], icon: 'fa-brands fa-instagram', color: '#e1306c' },
    { key: ['youtube.com', 'youtu.be', 'youtube'], icon: 'fa-brands fa-youtube', color: '#ff0000' },
    { key: ['tiktok.com', 'tiktok'], icon: 'fa-brands fa-tiktok', color: '#0f172a' },
    { key: ['github.com', 'github'], icon: 'fa-brands fa-github', color: '#181717' },
    { key: ['discord.gg', 'discord.com', 'discord'], icon: 'fa-brands fa-discord', color: '#5865f2' },
    { key: ['line.me', 'lin.ee', 'line'], icon: 'fa-brands fa-line', color: '#06c755' },
    { key: ['facebook.com', 'fb.com', 'facebook'], icon: 'fa-brands fa-facebook', color: '#1877f2' },
    { key: ['threads.net', 'threads'], icon: 'fa-brands fa-threads', color: '#0f172a' },
    { key: ['twitch.tv', 'twitch'], icon: 'fa-brands fa-twitch', color: '#9146ff' },
    { key: ['spotify.com', 'spotify'], icon: 'fa-brands fa-spotify', color: '#1db954' },
    { key: ['mailto:', 'メール', 'contact', 'お問い合わせ'], icon: 'fa-solid fa-envelope', color: '#0ea5e9' },
  ];

  for (const r of rules) {
    if (r.key.some(k => target.includes(k))) {
      return { icon: r.icon, color: r.color, faviconUrl: null };
    }
  }

  try {
    const parsed = new URL(ensureAbsoluteUrl(url));
    if (parsed.hostname && parsed.hostname.includes('.')) {
      return {
        icon: 'fa-solid fa-globe',
        color: '#0ea5e9',
        faviconUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=64`,
      };
    }
  } catch (_) {}

  return { icon: 'fa-solid fa-link', color: '#0ea5e9', faviconUrl: null };
}

function renderSiteIconHtml(meta, sizeClass = 'fa-lg') {
  if (meta.faviconUrl) {
    return `<img src="${escapeHtml(meta.faviconUrl)}" alt="" class="site-favicon-img" onerror="this.outerHTML='<i class=\\'fa-solid fa-globe ${sizeClass}\\'></i>'" />`;
  }
  return `<i class="${escapeHtml(meta.icon)} ${sizeClass}"></i>`;
}