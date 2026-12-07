const RESERVED_SLUGS = new Set([
  'admin', 'api', 'login', 'register', 'logout', 'dashboard',
  'u', 'public', 'static', 'assets', 'js', 'css', 'img', 'images', 'favicon', 'profile'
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

// D1バインディングの存在確認
export function assertDatabase(env) {
  if (!env || !env.DB) {
    const err = new Error('DB_BINDING_MISSING');
    err.userMessage = 'D1データベースが接続されていません。Cloudflare Pagesの「Settings > Bindings」で変数名を「DB」に設定し、再デプロイ（Retry deployment）してください。';
    throw err;
  }
}

// テーブルが存在しない場合に自動作成する
export async function ensureTables(env) {
  assertDatabase(env);
  await env.DB.batch([
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        enabled INTEGER NOT NULL DEFAULT 1,
        profile_json TEXT NOT NULL,
        links_json TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `)
  ]);
}

// 500エラーの原因を分かりやすいメッセージに変換
export function formatServerError(e, fallbackMessage = 'サーバーエラーが発生しました') {
  if (e && e.userMessage) return e.userMessage;
  const msg = String(e?.message || e || '');
  if (msg.includes('no such table')) {
    return 'データベースのテーブルが見つかりません（D1でschema.sqlを実行してください）。';
  }
  if (msg.includes('Cannot read properties of undefined') || msg.includes('DB')) {
    return 'D1バインディング(DB)が未設定です。Pagesの設定後に再デプロイしてください。';
  }
  return `${fallbackMessage}（詳細: ${msg}）`;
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
  if (!env || !env.DB) return null;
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

// Pagesの環境変数 MAX_PROFILES_PER_USER から作成上限数を取得
export function getMaxProfiles(env) {
  const parsed = parseInt(env?.MAX_PROFILES_PER_USER, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3;
}