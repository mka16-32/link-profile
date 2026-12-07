import { jsonResponse, getAuthUser, validateSlug, getMaxProfiles } from '../../_utils.js';

// ログイン中ユーザーのプロフィール一覧を取得
export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user) return jsonResponse({ error: 'ログインが必要です' }, 401);

  const { results } = await env.DB.prepare(
    'SELECT id, slug, enabled, profile_json, links_json, updated_at FROM profiles WHERE user_id = ? ORDER BY id DESC'
  ).bind(user.id).all();

  const items = results.map(row => ({
    id: row.id,
    slug: row.slug,
    enabled: Boolean(row.enabled),
    profile: JSON.parse(row.profile_json),
    links: JSON.parse(row.links_json),
    updated_at: row.updated_at,
  }));

  return jsonResponse({
    profiles: items,
    maxProfiles: getMaxProfiles(env),
  });
}

// プロフィール新規作成（Pages環境変数の上限チェック＋アドレス重複チェック）
export async function onRequestPost({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user) return jsonResponse({ error: 'ログインが必要です' }, 401);

  try {
    const maxProfiles = getMaxProfiles(env);
    const countRow = await env.DB.prepare(
      'SELECT COUNT(*) as cnt FROM profiles WHERE user_id = ?'
    ).bind(user.id).first();

    if ((countRow?.cnt || 0) >= maxProfiles) {
      return jsonResponse({
        error: `作成上限（1アカウントにつき最大${maxProfiles}個）に達しています。不要なページを削除してから作成してください。`
      }, 403);
    }

    const body = await request.json();
    const slugCheck = validateSlug(body.slug);
    if (!slugCheck.valid) {
      return jsonResponse({ error: slugCheck.error }, 400);
    }

    const dup = await env.DB.prepare('SELECT id FROM profiles WHERE slug = ?')
      .bind(slugCheck.slug)
      .first();
    if (dup) {
      return jsonResponse({ error: `アドレス「${slugCheck.slug}」は既に他のユーザーに使用されています` }, 409);
    }

    const enabled = body.enabled !== false ? 1 : 0;
    const profileJson = JSON.stringify(body.profile || { name: user.username });
    const linksJson = JSON.stringify(Array.isArray(body.links) ? body.links : []);

    const res = await env.DB.prepare(
      'INSERT INTO profiles (user_id, slug, enabled, profile_json, links_json) VALUES (?, ?, ?, ?, ?)'
    ).bind(user.id, slugCheck.slug, enabled, profileJson, linksJson).run();

    return jsonResponse({
      ok: true,
      id: res.meta.last_row_id,
      slug: slugCheck.slug,
    }, 201);
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) {
      return jsonResponse({ error: 'このアドレスは既に使用されています' }, 409);
    }
    return jsonResponse({ error: '保存中にエラーが発生しました' }, 500);
  }
}