import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import { tick, init } from "./public/engine.js";
import { setTimeout as sleep } from "node:timers/promises";
for (let game = 0; game < 10; game++) {
  const s = init(),
    people = [
      { id: "a", name: "ต๋อง", team: 0 },
      { id: "b", name: "ต๋อง", team: 1 },
      { id: "c", name: "   ", team: 1 },
    ];
  tick(s, 1000, people, [{ action: "start", game, solo: true }]);
  assert.deepEqual(s.counts, [1, 1]);
  tick(
    s,
    4400,
    people.map((p, i) => ({
      ...p,
      round: 1,
      n: game === 1 ? 2 : i + 1,
      seq: 1,
    })),
    [{ action: "end" }],
  );
  assert.equal(s.leaders.length, 2);
  assert.notEqual(s.leaders[0].ticket, s.leaders[1].ticket);
  if (game !== 1) assert.equal(s.leaders[0].team, 1);
  assert.deepEqual(s.total, [0, 0]);
  assert.equal(s.history.length, 1);
}
console.log(
  "Solo games, duplicate names, blank rejection, prize and team isolation PASS",
);
delete process.env.DATABASE_URL;
process.env.HOST_KEY = randomUUID();
const { default: server } = await import("./api/live.js");
for (let g = 0; g < 10; g++) {
  const s = init(),
    roster = Array.from({ length: 110 }, (_, i) => ({
      id: randomUUID(),
      team: +(i >= 50),
      name: String(i),
    }));
  tick(s, 10000, roster, [{ action: "start", game: g, seconds: 15 }]);
  const b = roster.map((p) => ({ ...p, round: 1, seq: 1, n: 2 }));
  tick(s, 13300, b, []);
  tick(s, 13400, b, []);
  assert.deepEqual(s.raw, [100, 120]);
  assert.equal(s.score[0], s.score[1]);
  tick(s, 13500, b, [{ action: "pause" }]);
  tick(s, 14000, b, [{ action: "resume" }]);
  tick(s, 32000, roster, []);
  assert.equal(s.winner, 2);
  assert.deepEqual(s.total, [75, 75]);
}
console.log("10 games: balance 50 vs 60, duplicate, pause, resume, tie PASS");
server.listen(0, "127.0.0.1", async () => {
  try {
    function dial(hello) {
      const w = new WebSocket(
        "ws://127.0.0.1:" + server.address().port + "/api/live",
      );
      w.on("open", () => w.send(JSON.stringify(hello)));
      w.on("message", (data) => (w.state = JSON.parse(data)));
      return w;
    }
    const h = dial({ key: process.env.HOST_KEY }),
      clients = Array.from({ length: 120 }, (_, i) =>
        dial({ id: randomUUID(), team: i % 2, name: "test" + i }),
      );
    const until = async (f) => {
      for (let i = 0; i < 170; i++) {
        if (f()) return;
        await sleep(60);
      }
      throw Error(JSON.stringify(h.state));
    };
    await until(() => clients.every((c) => c.state?.joined) && h.state.admin);
    assert.deepEqual(h.state.counts, [60, 60]);
    h.send(JSON.stringify({ action: "start", game: 4, seconds: 30 }));
    await until(() => clients.every((c) => c.state.phase === "play"));
    const start = Date.now();
    for (let seq = 1; seq <= 30; seq++) {
      for (let c of clients)
        c.send(
          JSON.stringify({ n: 2, round: 1, seq: 2 * seq, cumulative: true }),
        );
      await sleep(200);
    }
    await sleep(400);
    console.log(
      "120 sockets, 30 batches x 2 taps in " +
        (Date.now() - start - 400) +
        " ms. Expected 3600 each, actual:",
      h.state.raw,
    );
    assert.deepEqual(h.state.raw, [3600, 3600]);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
});
