import { jsonResponse, generateSalt, hashPassword } from '../../_utils.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) {
      return jsonResponse({ error: 'ユーザー名は3〜24文字の半角英数字・ハイフン・アンダースコアで入力してください' }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: 'パスワードは6文字以上で設定してください' }, 400);
    }

    const existing = await env.DB.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)')
      .bind(username)
      .first();
    if (existing) {
      return jsonResponse({ error: 'このユーザー名は既に使用されています' }, 409);
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(password, salt);

    const result = await env.DB.prepare(
      'INSERT INTO users (username, password_hash, salt) VALUES (?, ?, ?)'
    ).bind(username, passwordHash, salt).run();

    const userId = result.meta.last_row_id;
    const token = generateSalt() + generateSalt();
    const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14;

    await env.DB.prepare(
      'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
    ).bind(token, userId, expiresAt).run();

    return jsonResponse(
      { ok: true, user: { id: userId, username } },
      201,
      { 'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}` }
    );
  } catch (e) {
    return jsonResponse({ error: '登録処理中にエラーが発生しました' }, 500);
  }
}