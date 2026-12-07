import {
  jsonResponse,
  assertDatabase,
  formatServerError,
  generateSalt,
  hashPassword
} from '../../_utils.js';

export async function onRequestPost({ request, env }) {
  try {
    assertDatabase(env);

    const body = await request.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    const user = await env.DB.prepare(
      'SELECT id, username, password_hash, salt FROM users WHERE LOWER(username) = LOWER(?)'
    ).bind(username).first();

    if (!user) {
      return jsonResponse({ error: 'ユーザー名またはパスワードが正しくありません' }, 401);
    }

    const computedHash = await hashPassword(password, user.salt);
    if (computedHash !== user.password_hash) {
      return jsonResponse({ error: 'ユーザー名またはパスワードが正しくありません' }, 401);
    }

    const token = generateSalt() + generateSalt();
    const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14;

    await env.DB.prepare(
      'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
    ).bind(token, user.id, expiresAt).run();

    return jsonResponse(
      { ok: true, user: { id: user.id, username: user.username } },
      200,
      { 'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}` }
    );
  } catch (e) {
    console.error('Login error:', e);
    return jsonResponse({ error: formatServerError(e, 'ログイン処理中にエラーが発生しました') }, 500);
  }
}