// 遊んでいる人の数をかぞえる。名前・IPアドレス・端末の番号は送らない（送るのは、開くたびに変わる乱数と「今日はじめてか」だけ）。
// 保存先のしくみは stats/setup.sql、数字を見るページは stats/。キーは公開用で、呼べるのは決まった関数だけ。
const Count = (() => {
  const URL_ = 'https://uoxlpsekjptygzngjmhn.supabase.co', KEY_ = 'sb_publishable__dw9ivlMDianFSQAX4D9fg_sdohK7jU', DAY = 'yoru-count-day';
  const call = (fn, body) => fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY_, 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => { if (!r.ok) throw new Error('count ' + r.status); return r; });
  const on = !!URL_ && location.hostname === 'pushups-forever.github.io'; // 手元のテストや、ほかの場所に置いたコピーは数えない
  const sid = Array.from(crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join('');
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間
  const get = () => { try { return localStorage.getItem(DAY); } catch { return today(); } };
  let last = 0;
  // ゲームを始めた時に1回
  function start() {
    if (!on) return; last = performance.now(); const was = get(), day = today();
    call('yoru_start', { sid, first_today: was !== day, first_ever: !was }).then(() => { try { localStorage.setItem(DAY, day); } catch {} }).catch(() => {});
  }
  // 遊んでいる間は1分ごと
  function beat() { if (!on || !last || performance.now() - last < 60000) return; last = performance.now(); call('yoru_beat', { sid }).catch(() => {}); }
  return { start, beat, ready: !!URL_, stats: () => call('yoru_stats', {}).then(r => r.json()) };
})();
