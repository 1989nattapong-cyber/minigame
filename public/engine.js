export const games = [
  ["เป่าลูกโป่ง", "Balloon Battle", "รัวปุ่มให้ลูกโป่งแตกก่อน", "เป่า"],
  ["ชักเย่อ", "Tug of War", "ช่วยกันดึงธงข้ามเส้นฝั่งเรา", "ดึง"],
  ["วิ่งสู้ฟัด", "Sprint Race", "แตะสลับซ้าย–ขวาให้ถึงเส้นชัย", "วิ่ง"],
  ["เรือยาว", "Paddle Rush", "พายตอนวงไฟสีเหลืองติด ได้แรงสองเท่า", "พาย"],
  ["ขุนหมู", "Hungry Pig", "ป้อนอาหารให้หมูหนักที่สุด", "ป้อน"],
  ["ไก่ไข่แตก", "Egg Rush", "ช่วยแม่ไก่ออกไข่ให้มากที่สุด", "ออกไข่"],
  ["จรวดทะยาน", "Rocket Race", "เติมพลังให้จรวดไปถึงดวงจันทร์", "เติมพลัง"],
  ["ทุบกำแพง", "Brick Bash", "เร่งทุบอิฐให้พังก่อนอีกทีม", "ทุบ"],
  ["สูบน้ำ", "Splash Pump", "ปั๊มน้ำให้เต็มถังก่อน", "สูบ"],
  ["ไฟแดงไฟเขียว", "Stop & Go", "ไฟเขียวให้วิ่ง ไฟแดงให้หยุด กดผิดถอยหลัง", "วิ่ง"],
];
export const init = () => ({
  phase: "lobby",
  game: 0,
  round: 0,
  total: [0, 0],
  score: [0, 0],
  ms: 30000,
  left: 30000,
  history: [],
  solo: false,
  leaders: [],
  ticket: 0,
  people: {},
  open: true,
  average: true,
  fever: true,
  counts: [0, 0],
  raw: [0, 0],
  speed: [0, 0],
});
const teams = [0, 1];
export function tick(s, now, batch, commands) {
  let users = Object.values(s.people);
  const live = (p) => now - p.seen < 9000;
  const active = () => ["play", "paused", "count"].includes(s.phase);
  for (let { id, team, name } of batch) {
    name = String(name || "")
      .trim()
      .slice(0, 18);
    if (!/^[a-zA-Z0-9ก-๙][a-zA-Z0-9 ก-๙._-]*$/.test(name)) continue;
    let p = s.people[id];
    if (p && !active() && p.team === team) p.name = name;
    if (
      !p &&
      s.open &&
      !active() &&
      users.length < 200 &&
      users.filter((p) => p.team === team && live(p)).length < 60
    ) {
      p = s.people[id] = {
        team,
        name,
        points: 0,
        seq: 0,
        round: -1,
        seen: now,
      };
      users.push(p);
    }
    if (p && p.team === team) p.seen = now;
  }
  if (!active())
    for (let [id, p] of Object.entries(s.people))
      if (!live(p)) delete s.people[id];
  users = Object.values(s.people);
  s.ticket ||= 0;
  for (const p of users) p.ticket ||= ++s.ticket;
  function rank() {
    const sorted = users
      .filter((p) => p.round === s.round && p.points > 0)
      .sort((a, b) => b.points - a.points || a.tie - b.tie);
    sorted.forEach((p, i) => (p.rank = i + 1));
    s.leaders = sorted
      .slice(0, 3)
      .map((p) => ({
        name: p.name,
        team: p.team,
        points: p.points,
        ticket: p.ticket,
      }));
  }
  s.counts = teams.map(
    (t) => users.filter((p) => p.team === t && live(p)).length,
  );
  function finish() {
    const w = s.score[0] === s.score[1] ? 2 : +(s.score[1] > s.score[0]);
    s.winner = w;
    s.phase = "end";
    s.mvp = users
      .filter((p) => p.round === s.round && p.points > 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, 5)
      .map((p) => [p.name, p.team, p.points]);
    if (s.solo) {
      rank();
      const winner = s.leaders[0];
      s.history.push([
        "เดี่ยว • " + games[s.game][0],
        "",
        "",
        "",
        "",
        winner
          ? "ผู้ชนะ " +
            winner.name +
            " #" +
            winner.ticket +
            " • " +
            winner.points +
            " แต้ม"
          : "ไม่มีผู้ได้คะแนน",
      ]);
      s.history = s.history.slice(-100);
      return;
    }
    s.total = s.total.map((n, i) => n + (w === 2 ? 75 : w === i ? 100 : 50));
    s.history.push([
      games[s.game][0],
      ...s.raw,
      ...s.score.map(Math.round),
      ["แดง", "น้ำเงิน", "เสมอ"][w],
    ]);
    s.history = s.history.slice(-100);
  }
  if (s.phase === "count" && now >= s.start) s.phase = "play";
  if (s.phase === "play") {
    s.left = Math.max(0, s.ms - now + s.start);
    const elapsed = now - s.start;
    const cycle = elapsed % 4800;
    s.stop = s.game === 9 && cycle >= 3200;
    s.beat = s.game === 3 && elapsed % 1200 < 600;
    s.hot = s.fever && s.left <= Math.min(10000, s.ms / 3);
    let delta = [0, 0];
    for (let { id, team, n, seq, round, cumulative } of batch) {
      let p = s.people[id];
      if (
        !p ||
        p.team !== team ||
        p.round !== round ||
        round !== s.round ||
        !(seq > p.seq) ||
        !Number.isInteger(n) ||
        n < 1 ||
        n > 10
      )
        continue;
      if (cumulative) n = Math.min(10, seq - p.seq);
      p.seq = seq;
      p.credit = Math.min(10, p.credit + Math.max(0, now - p.at) * 0.016);
      p.at = now;
      let k = Math.min(n, Math.floor(p.credit));
      p.credit -= k;
      s.raw[team] += k;
      const points =
        k *
        (s.stop ? (cycle < 3650 ? 0 : -1) : s.beat ? 2 : 1) *
        (s.hot ? 2 : 1);
      p.points += points;
      delta[team] += points;
    }
    for (let t of teams) {
      s.score[t] = Math.max(0, s.score[t] + (delta[t] * 100) / s.div[t]);
      s.speed[t] =
        s.speed[t] * 0.7 +
        (0.3 * delta[t] * 1000) / Math.max(100, now - s.last);
    }
    s.last = now;
    if (s.solo) rank();
    if (
      !s.left ||
      (!s.solo &&
        (s.game === 1
          ? Math.abs(s.score[0] - s.score[1]) >= s.goal
          : ![4, 5].includes(s.game) && Math.max(...s.score) >= s.goal))
    )
      finish();
  }
  for (let c of commands) {
    if (c.action === "reset") Object.assign(s, init(), { round: s.round + 1 });
    if (c.action === "open") s.open = !s.open;
    if (c.action === "lobby") s.phase = "lobby";
    if (c.action === "final" && !active()) s.phase = "final";
    if (c.action === "pause" && s.phase === "play") s.phase = "paused";
    if (c.action === "resume" && s.phase === "paused") {
      s.phase = "play";
      s.start = now - s.ms + s.left;
      s.last = now;
    }
    if (c.action === "end" && ["play", "paused"].includes(s.phase)) finish();
    if (
      ["intro", "start"].includes(c.action) &&
      !active() &&
      Number.isInteger(c.game) &&
      games[c.game]
    ) {
      s.game = c.game;
      s.solo = c.solo === true;
      s.leaders = [];
      s.ms = ([15, 30, 45, 60, 90].includes(c.seconds) ? c.seconds : 30) * 1000;
      s.left = s.ms;
      s.raw = [0, 0];
      s.score = [0, 0];
      s.speed = [0, 0];
      s.hot = s.stop = s.beat = false;
      s.average = c.average !== false;
      s.fever = c.fever !== false;
      s.div = s.counts.map((n) => (s.average ? Math.max(1, n) : 1));
      s.goal =
        (+c.goal > 0 && +c.goal <= 10000
          ? +c.goal
          : (s.ms / 1000) * (s.game === 1 ? 1.2 : s.game === 9 ? 2 : 6)) *
        100 *
        (s.average ? 1 : Math.max(1, ...s.counts));
      s.phase = "intro";
      if (c.action === "start") {
        s.phase = "count";
        s.start = now + 3200;
        s.last = s.start;
        s.round++;
        for (let p of users)
          Object.assign(p, {
            points: 0,
            rank: 0,
            tie: Math.random(),
            round: live(p) ? s.round : -1,
            seq: 0,
            at: s.start,
            credit: 6,
          });
      }
    }
  }
  s.now = now;
  return s;
}
