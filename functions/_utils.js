const RESERVED_SLUGS = new Set([
  'admin', 'api', 'login', 'register', 'logout', 'dashboard',
  'u', 'public', 'static', 'assets', 'js', 'css', 'img', 'images', 'favicon'
]);

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

// ランダムソルト生成
export function generateSalt() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
}

// PBKDF2によるパスワードハッシュ化
export async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = new Uint8Array(saltHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// Cookieからログイン中ユーザーを取得
export async function getAuthUser(request, env) {
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.match(/(?:^|;\s*)session_token=([a-f0-9]+)/);
  if (!match) return null;

  const token = match[1];
  const now = Math.floor(Date.now() / 1000);

  const row = await env.DB.prepare(`
    SELECT users.id, users.username
    FROM sessions
    JOIN users ON sessions.user_id = users.id
    WHERE sessions.token = ? AND sessions.expires_at > ?
  `).bind(token, now).first();

  return row || null;
}

// 公開アドレス(slug)の形式・予約語チェック
export function validateSlug(rawSlug) {
  const slug = String(rawSlug || '').trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,32}$/.test(slug)) {
    return { valid: false, error: 'アドレスは3〜32文字の半角英小文字・数字・ハイフン・アンダースコアのみ使用できます' };
  }
  if (RESERVED_SLUGS.has(slug)) {
    return { valid: false, error: 'このアドレスはシステムで予約されているため使用できません' };
  }
  return { valid: true, slug };
}

// Pagesの環境変数 MAX_PROFILES_PER_USER から作成上限数を取得（未設定時は3）
export function getMaxProfiles(env) {
  const parsed = parseInt(env.MAX_PROFILES_PER_USER, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3;
}