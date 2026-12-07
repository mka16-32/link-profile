import { jsonResponse, getAuthUser, getMaxProfiles } from '../../_utils.js';

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user) {
    return jsonResponse({ authenticated: false, maxProfiles: getMaxProfiles(env) }, 200);
  }
  return jsonResponse({
    authenticated: true,
    user,
    maxProfiles: getMaxProfiles(env),
  });
}