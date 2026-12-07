export async function onRequestGet(context) {
  const { request, env, params } = context;
  const slug = String(params.slug || '');

  // .js や .css などの静的ファイルはそのまま配信
  if (slug.includes('.')) {
    return context.next();
  }

  // .html ではないテンプレートファイルを取得して HTML として返す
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