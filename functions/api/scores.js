// Онлайн-таблица лидеров Bass Rider: Cloudflare Pages Function + KV (привязка SCORES).
const TRACKS = ['Euphoria', 'Parallax'], MAX_SCORE = 3000000, KEEP = 50;
const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const top = (list, n) => list.slice(0, n).map((e) => ({ n: e.n, s: e.s }));
export async function onRequestGet({ request, env }) {
  const track = new URL(request.url).searchParams.get('track');
  if (!TRACKS.includes(track) || !env.SCORES) return json({ error: 'bad request' }, 400);
  return json({ top: top((await env.SCORES.get('lb:' + track, 'json')) || [], 10) });
}
export async function onRequestPost({ request, env }) {
  if (!env.SCORES) return json({ error: 'no storage' }, 503);
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
  const track = b.track, s = Math.floor(Number(b.score)), n = String(b.name || 'RIDER').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().toUpperCase().slice(0, 12) || 'RIDER';
  if (!TRACKS.includes(track) || !Number.isFinite(s) || s < 1 || s > MAX_SCORE) return json({ error: 'bad score' }, 400);
  const ip = request.headers.get('cf-connecting-ip') || 'x', rk = 'rl:' + ip;
  if (await env.SCORES.get(rk)) return json({ error: 'too fast' }, 429); // не чаще раза в минуту с одного адреса
  await env.SCORES.put(rk, '1', { expirationTtl: 60 });
  const key = 'lb:' + track, list = (await env.SCORES.get(key, 'json')) || [], e = { n, s, d: Date.now() };
  list.push(e); list.sort((x, y) => y.s - x.s || x.d - y.d); const keep = list.slice(0, KEEP);
  await env.SCORES.put(key, JSON.stringify(keep));
  const rank = keep.indexOf(e);
  return json({ top: top(keep, 10), rank: rank < 0 ? null : rank });
}
