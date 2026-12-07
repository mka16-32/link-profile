export async function onRequestGet(context) {
  const { request, env, params } = context;
  const slug = String(params.slug || '');

  // .html や .js などの静的ファイルはそのまま配信
  if (slug.includes('.')) {
    return context.next();
  }

  const url = new URL(request.url);
  url.pathname = '/profile';
  let assetRes = await env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));

  if (assetRes.status >= 300 && assetRes.status < 400) {
    const location = assetRes.headers.get('Location');
    if (location) {
      const nextUrl = new URL(location, url.origin);
      assetRes = await env.ASSETS.fetch(new Request(nextUrl.toString(), { method: 'GET' }));
    }
  }

  return new Response(assetRes.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}