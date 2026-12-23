// Счётчик Bass Rider: Cloudflare Pages Function + D1 (привязка STATS). Хранит только суммы по дням: без cookies, адресов и имён.
// Не KV: там лимит 1000 записей в день, общий с таблицей лидеров.
const EVENTS = ['visit', 'start', 'finish', 'listen', 'instagram', 'share'], PLACES = ['', 'menu', 'pause', 'finish', 'challenge', 'free', 'track'], TRACKS = ['Euphoria', 'Parallax'];
const done = (status) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });
export async function onRequestPost({ request, env }) {
  if (!env.STATS) return done(503);
  if (request.headers.get('origin') !== new URL(request.url).origin) return done(403);
  let b; try { b = JSON.parse((await request.text()).slice(0, 300)); } catch (e) { return done(400); }
  if (!b || !EVENTS.includes(b.ev) || !PLACES.includes(b.place) || !TRACKS.includes(b.track)) return done(400);
  await env.STATS.batch([
    env.STATS.prepare('CREATE TABLE IF NOT EXISTS events (day TEXT, ev TEXT, place TEXT, track TEXT, n INTEGER, PRIMARY KEY (day, ev, place, track))'),
    env.STATS.prepare('INSERT INTO events VALUES (?, ?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1').bind(new Date().toISOString().slice(0, 10), b.ev, b.place, b.track),
  ]);
  return done(204);
}
