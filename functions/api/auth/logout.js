import { jsonResponse } from '../../_utils.js';

export async function onRequestPost({ request, env }) {
  const cookieHeader = request.headers.get('Cookie') || '';
  const match = cookieHeader.match(/(?:^|;\s*)session_token=([a-f0-9]+)/);
  if (match) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(match[1]).run();
  }
  return jsonResponse(
    { ok: true },
    200,
    { 'Set-Cookie': 'session_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' }
  );
}