import { jsonResponse, getAuthUser, validateSlug } from '../../_utils.js';

// プロフィール更新
export async function onRequestPut({ request, env, params }) {
  const user = await getAuthUser(request, env);
  if (!user) return jsonResponse({ error: 'ログインが必要です' }, 401);

  const id = Number(params.id);
  const existing = await env.DB.prepare(
    'SELECT id FROM profiles WHERE id = ? AND user_id = ?'
  ).bind(id, user.id).first();

  if (!existing) {
    return jsonResponse({ error: '対象のプロフィールが見つかりません' }, 404);
  }

  try {
    const body = await request.json();
    const slugCheck = validateSlug(body.slug);
    if (!slugCheck.valid) {
      return jsonResponse({ error: slugCheck.error }, 400);
    }

    const dup = await env.DB.prepare(
      'SELECT id FROM profiles WHERE slug = ? AND id != ?'
    ).bind(slugCheck.slug, id).first();
    if (dup) {
      return jsonResponse({ error: `アドレス「${slugCheck.slug}」は既に使用されています` }, 409);
    }

    const enabled = body.enabled !== false ? 1 : 0;
    const profileJson = JSON.stringify(body.profile || {});
    const linksJson = JSON.stringify(Array.isArray(body.links) ? body.links : []);

    await env.DB.prepare(`
      UPDATE profiles
      SET slug = ?, enabled = ?, profile_json = ?, links_json = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?
    `).bind(slugCheck.slug, enabled, profileJson, linksJson, id, user.id).run();

    return jsonResponse({ ok: true, slug: slugCheck.slug });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) {
      return jsonResponse({ error: 'このアドレスは既に使用されています' }, 409);
    }
    return jsonResponse({ error: '更新中にエラーが発生しました' }, 500);
  }
}

// プロフィール削除
export async function onRequestDelete({ request, env, params }) {
  const user = await getAuthUser(request, env);
  if (!user) return jsonResponse({ error: 'ログインが必要です' }, 401);

  const id = Number(params.id);
  await env.DB.prepare('DELETE FROM profiles WHERE id = ? AND user_id = ?')
    .bind(id, user.id)
    .run();

  return jsonResponse({ ok: true });
}