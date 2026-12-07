export async function onRequestGet(context) {
  const { request, env, params } = context;
  const segments = Array.isArray(params.path)
    ? params.path
    : params.path
      ? [params.path]
      : [];

  // トップページ (/) はそのまま作成ページ (index.html) を配信
  if (segments.length === 0) {
    return context.next();
  }

  // API や静的ファイル (.js, .css, .ico など) はそのまま配信
  const lastSegment = segments[segments.length - 1];
  if (segments[0] === 'api' || lastSegment.includes('.')) {
    return context.next();
  }

  // /アドレス または /u/アドレス に対して profile.template を HTML として返す
  const assetUrl = new URL('/profile.template', request.url);
  const assetRes = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));

  return new Response(assetRes.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}