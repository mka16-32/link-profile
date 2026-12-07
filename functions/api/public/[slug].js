import { jsonResponse } from '../../_utils.js';

export async function onRequestGet({ env, params }) {
  const slug = String(params.slug || '').trim().toLowerCase();

  const row = await env.DB.prepare(
    'SELECT enabled, profile_json, links_json FROM profiles WHERE slug = ?'
  ).bind(slug).first();

  if (!row) {
    return jsonResponse({
      enabled: false,
      message: '指定されたアドレスのページは見つかりません'
    }, 404);
  }

  if (!row.enabled) {
    return jsonResponse({
      enabled: false,
      message: 'このサイトは公開されていない'
    }, 200);
  }

  return jsonResponse({
    enabled: true,
    profile: JSON.parse(row.profile_json),
    links: JSON.parse(row.links_json),
  });
}