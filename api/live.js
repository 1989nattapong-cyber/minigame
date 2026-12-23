import http from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer } from "ws";
import pg from "pg";
import { init, tick } from "../public/engine.js";
const pool = process.env.DATABASE_URL
  ? new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      connectionTimeoutMillis: 6000,
      idleTimeoutMillis: 10000,
    })
  : null;
if (process.env.VERCEL && !pool) throw Error("Missing DATABASE_URL");
let ready,
  memory = init();
async function transact(batch, commands) {
  if (!pool) return tick(memory, Date.now(), batch, commands);
  if (!ready)
    ready = pool
      .query(
        "CREATE TABLE IF NOT EXISTS party(id int primary key, state jsonb)",
      )
      .then(() =>
        pool.query("INSERT INTO party VALUES(1,$1) ON CONFLICT DO NOTHING", [
          init(),
        ]),
      )
      .catch((e) => {
        ready = null;
        throw e;
      });
  await ready;
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const {
      rows: [{ state }],
    } = await db.query("SELECT state FROM party WHERE id=1 FOR UPDATE");
    const s = tick(state, Date.now(), batch, commands);
    await db.query("UPDATE party SET state=$1 WHERE id=1", [s]);
    await db.query("COMMIT");
    return s;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/api/live") {
    res.setHeader("Cache-Control", "no-store");
    try {
      if (req.method === "POST") {
        let raw = "";
        for await (const bytes of req) {
          raw += bytes;
          if (raw.length > 2048) {
            res.writeHead(413);
            return res.end();
          }
        }
        const m = JSON.parse(raw);
        const w = {
          readyState: 1,
          send: (body) => {
            res.setHeader("Content-Type", "application/json");
            res.end(body);
            pending.delete(w);
          },
        };
        if (m.key) {
          if (m.key !== process.env.HOST_KEY)
            return w.send('{"error":"รหัสไม่ถูกต้อง"}');
          w.admin = true;
          if (m.action) commands.push(m);
        }
        if (
          typeof m.id === "string" &&
          /^[a-f0-9-]{30,40}$/.test(m.id) &&
          [0, 1].includes(m.team)
        ) {
          w.player = {
            id: m.id,
            team: m.team,
            name: String(m.name || "")
              .replace(/[^a-zA-Z0-9 ก-๙._-]/g, "")
              .slice(0, 18)
              .trim(),
          };
          if (Number.isSafeInteger(m.seq))
            w.tap = {
              seq: m.seq,
              n: m.n,
              round: m.round,
              cumulative: m.cumulative === true,
            };
        }
        pending.add(w);
        if (pending.size === 1) schedule(30);
        return;
      }
      if (pool) await pool.query("select 1");
      res.end("online");
    } catch {
      res.writeHead(503);
      res.end("offline");
    }
    return;
  }
  if (process.env.VERCEL) {
    res.writeHead(404);
    return res.end();
  }
  const file = /^\/[\w.-]+\.(js|css|svg|webp|woff2)$/.test(path)
    ? path
    : "/index.html";
  try {
    const data = await readFile("public" + file);
    res.setHeader(
      "Content-Type",
      {
        js: "text/javascript",
        css: "text/css",
        html: "text/html",
        svg: "image/svg+xml",
        webp: "image/webp",
        woff2: "font/woff2",
      }[file.split(".").pop()],
    );
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
const sockets = new WebSocketServer({
  server,
  maxPayload: 2048,
  perMessageDeflate: false,
});
const pending = new Set();
let commands = [],
  timer,
  busy = false;
function schedule(ms = 0) {
  clearTimeout(timer);
  timer = setTimeout(pump, ms);
}
async function pump() {
  if (busy || (!sockets.clients.size && !pending.size)) return;
  busy = true;
  const clients = [...sockets.clients, ...pending];
  const batch = [];
  for (let w of clients) if (w.player) batch.push({ ...w.player, ...w.tap });
  const todo = commands.splice(0);
  const begin = Date.now();
  let delay = 800;
  try {
    const s = await transact(batch, todo);
    const { people, history, ...view } = s;
    view.rounds = history.length;
    if (s.phase === "play" || s.phase === "count") delay = 190;
    const common = JSON.stringify(view);
    for (const w of clients) {
      if (w.readyState !== 1 || w.bufferedAmount > 64000) continue;
      const p = people[w.player?.id];
      w.send(
        w.admin
          ? JSON.stringify({ ...view, admin: true, history })
          : w.player
            ? JSON.stringify({
                ...view,
                joined: !!p && p.team === w.player.team,
                allowed: p?.round === s.round,
                own: p?.points || 0,
                ticket: p?.ticket,
                myName: p?.name,
                rank: p?.points > 0 ? p.rank : 0,
                seq: p?.seq || 0,
              })
            : common,
      );
    }
  } catch (e) {
    console.error("sync", e.code || e.name);
    for (const w of clients)
      if (w.readyState === 1) w.send('{"error":"ซิงก์ไม่สำเร็จ ลองอีกครั้ง"}');
  } finally {
    busy = false;
    if (pending.size) schedule(5);
    else if (sockets.clients.size)
      schedule(commands.length ? 0 : Math.max(10, delay - Date.now() + begin));
  }
}
sockets.on("connection", (w, req) => {
  try {
    if (
      req.headers.origin &&
      new URL(req.headers.origin).host !== req.headers.host &&
      !process.env.VERCEL
    )
      return w.close();
  } catch {
    return w.close();
  }
  let rate = 0,
    at = 0;
  w.on("message", (data) => {
    if (Date.now() - at >= 1000) {
      at = Date.now();
      rate = 0;
    }
    if (++rate > 20) return w.close();
    try {
      const m = JSON.parse(data);
      if (m.key) {
        if (!process.env.HOST_KEY || m.key !== process.env.HOST_KEY)
          return w.send('{"error":"รหัสไม่ถูกต้อง"}');
        w.admin = true;
        schedule();
      } else if (m.action && w.admin) {
        commands.push(m);
        schedule();
      } else if (
        !w.player &&
        typeof m.id === "string" &&
        /^[a-f0-9-]{30,40}$/.test(m.id) &&
        [0, 1].includes(m.team)
      ) {
        w.player = {
          id: m.id,
          team: m.team,
          name: String(m.name || "")
            .replace(/[^a-zA-Z0-9 ก-๙._-]/g, "")
            .slice(0, 18)
            .trim(),
        };
        schedule();
      } else if (
        w.player &&
        Number.isSafeInteger(m.seq) &&
        m.seq > 0 &&
        m.n > 0 &&
        m.n <= 10
      ) {
        w.tap = {
          seq: m.seq,
          n: m.n,
          round: m.round,
          cumulative: m.cumulative === true,
        };
      }
    } catch {}
  });
  schedule();
});
export default server;
