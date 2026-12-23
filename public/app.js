import { install } from "./art.js";
install();
import { setup, soundBtn, tap, update } from "./music.js";
import { init, tick, games } from "./engine.js";
import {
  hero,
  icon,
  svg,
  group,
  piece,
  runner,
  colors,
  paper,
  el,
} from "./art.js";
const $ = (q) => document.querySelector(q),
  root = $("main"),
  page = location.pathname.slice(1),
  demo = page === "demo",
  host = page === "admin",
  team = ["red", "blue"].indexOf(page),
  player = team >= 0;
const names = ["แดง", "น้ำเงิน"],
  english = ["RED", "BLUE"],
  phase = {
    lobby: "รอผู้เล่น",
    intro: "แนะนำเกม",
    count: "เตรียมพร้อม",
    play: "กำลังแข่ง",
    paused: "พักเกม",
    end: "จบรอบ",
    final: "สรุปผล",
  };
const logo =
  '<a href="/" class="brand">' +
  svg(
    '<path d="M4 4h34v34H4z" fill="#ffdc48" stroke-width="3"/><path d="M24 5L10 23h10l-3 13 15-19H21z" fill="#182040" stroke-width="2"/>',
    "0 0 42 42",
  ) +
  " SCI PARTY</a>";
const nav = (links) =>
  "<nav>" + logo + '<div class="row">' + links + "</div></nav>";
const grid = games
  .map(
    ([name], i) =>
      `<button class="tile" data-game="${i}" style="--tone:${paper[i]}"><i>0${i + 1}</i>${icon(i)}<b>${name}</b></button>`,
  )
  .join("")
  .replace(">010<", ">10<");
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const badge = (t, label) =>
  `<span class="badge ${t ? "blue" : "red"}">${label}</span>`;
const status = '<span class="status" id="status">เชื่อมต่อ…</span>';
let s = init(),
  prev = "",
  chosen = 0,
  ws,
  backup = false,
  bad = 0,
  queue = [],
  key = "",
  me = {},
  seq = 0,
  pending = 0,
  last = -1,
  shown = [0, 0],
  toast;
function note(t) {
  $("aside").hidden = false;
  $("aside").textContent = t;
  clearTimeout(toast);
  toast = setTimeout(() => ($("aside").hidden = true), 2700);
}
function home() {
  root.innerHTML =
    nav('<a class="btn" href="/admin">พิธีกร</a>') +
    `<section class="hero"><div><div class="tag">PSRU &nbsp; / &nbsp; SCIENCE & TECHNOLOGY</div><h1>SCI PARTY<br><span>GAMES</span></h1><p>รวมพลังสองสี • 10 เกม • ทีมละ 60 คน</p><div class="row"><a class="btn dark" href="/display">เปิดจอ LED</a><a class="btn" href="/demo">ทดลองเล่น</a></div></div></section><div class="bar title"><h2>เลือกเกมทดลอง</h2><span class="small">เล่นคนเดียวได้</span></div><div class="grid">${grid}</div><div class="panel bar"><b>เข้าห้องแข่งขัน</b><div class="row"><a class="btn red" href="/red">ทีมแดง</a><a class="btn blue" href="/blue">ทีมน้ำเงิน</a></div></div>`;
  root.onclick = (e) => {
    const b = e.target.closest(".tile");
    if (b) location.href = "/demo?game=" + b.dataset.game;
  };
}
function send(m) {
  if (demo) return;
  if (backup) {
    if (m.action) queue.push(m);
    return;
  }
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
  else if (m.action) note("กำลังเชื่อมต่อ กรุณากดอีกครั้ง");
}
function receive(r) {
  if (r.error) {
    note(r.error);
    if (host) {
      key = "";
      sessionStorage.removeItem("key");
    }
    return;
  }
  if ($("#status"))
    $("#status").textContent = backup ? "ออนไลน์ • HTTP" : "ออนไลน์";
  if (host && !r.admin) return;
  if (host && !$("#control")) {
    sessionStorage.key = key;
    control(r);
  }
  if (s.round !== r.round || s.phase !== r.phase) {
    pending = 0;
    seq = r.seq || 0;
    last = -1;
  }
  seq = Math.max(seq, r.seq || 0);
  s = r;
  render();
}
async function poll() {
  try {
    const cmd = queue.shift(),
      m = { ...me, key, ...cmd, ...take() };
    const r = await fetch("/api/live", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(m),
      signal: AbortSignal.timeout(8000),
    });
    receive(await r.json());
  } catch {
    if ($("#status")) $("#status").textContent = "กำลังลองใหม่";
  }
  setTimeout(
    poll,
    queue.length ? 0 : ["play", "count"].includes(s.phase) ? 180 : 700,
  );
}
function connect() {
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/api/live",
  );
  let got = false;
  const timeout = setTimeout(() => {
    if (!got) ws.close();
  }, 6500);
  ws.onopen = () => send({ ...me, key });
  ws.onmessage = (e) => {
    got = true;
    bad = 0;
    receive(JSON.parse(e.data));
  };
  ws.onclose = () => {
    clearTimeout(timeout);
    if ($("#status")) $("#status").textContent = "เชื่อมต่อใหม่…";
    if (!got && ++bad >= 2) {
      backup = true;
      poll();
    } else setTimeout(connect, 550);
  };
}
function take() {
  if (!pending) return {};
  let n = Math.min(10, pending);
  pending = 0;
  return { seq: (seq += n), n, round: s.round, cumulative: true };
}
setInterval(() => {
  if (player && !backup && pending && ws?.readyState === 1) send(take());
}, 210);
function login() {
  root.innerHTML =
    nav('<a href="/display" target="_blank" class="btn">เปิดจอ LED</a>') +
    `<form class="panel login center">${hero}<h2>ช่องควบคุมพิธีกร</h2><input type="password" placeholder="รหัสพิธีกร" required autocomplete="current-password"><button class="yellow">เข้าสู่ระบบ</button>${status}</form>`;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    key = $("input").value;
    send({ key });
  };
  key = sessionStorage.key || "";
  connect();
}
function control(r) {
  chosen = r.game;
  root.innerHTML =
    nav(
      status +
        '<a href="/display" target="_blank" class="btn yellow">เปิดจอ LED</a><button id="exit">ออก</button>',
    ) +
    `
 <div class="bar"><h2>ควบคุมการแข่งขัน</h2><div class="row" id="members"></div></div>
 <section id="control" class="panel">
 <div class="bar"><b id="current"></b><span id="live"></span></div>
 <div class="tools"><label>รูปแบบ <select id="mode"><option value="teams">แข่ง 2 ทีม</option><option value="solo">แข่งเดี่ยวชิงรางวัล</option></select></label><label>เวลา <select id="duration">${[15, 30, 45, 60, 90].map((n) => "<option " + (r.ms === n * 1000 ? "selected" : "") + ' value="' + n + '">' + n + " วิ</option>").join("")}</select></label>
 <label><input type="checkbox" id="average" checked>เฉลี่ยต่อคน</label><label><input type="checkbox" id="fever" checked>ท้ายเกม ×2</label>
 <label>เป้าต่อคน <input id="goal" type="number" min="1" max="10000" placeholder="อัตโนมัติ" style="width:130px"></label></div>
 <div class="tools">${[
   ["intro", "แนะนำเกม"],
   ["start", "เริ่มแข่ง"],
   ["pause", "พัก"],
   ["resume", "เล่นต่อ"],
   ["end", "จบและให้คะแนน"],
   ["lobby", "กลับหน้า QR"],
   ["open", "ปิดรับคน"],
   ["final", "ประกาศแชมป์"],
 ]
   .map(
     ([a, l]) =>
       '<button data-do="' +
       a +
       '" class="' +
       (a === "start" ? "yellow" : "") +
       '">' +
       l +
       "</button>",
   )
   .join("")}</div></section>
 <h2 id="choice" class="title"></h2><div class="grid">${grid}</div><section class="panel"><h2>คะแนนสะสม</h2><div id="record"></div><div class="tools"><button id="csv">ดาวน์โหลด CSV</button><button data-do="reset">ล้างทั้งงาน</button></div></section>`;
  $("#mode").value = r.solo ? "solo" : "teams";
  const modeInfo = document.createElement("p");
  $("#control").append(modeInfo);
  $("#mode").onchange = () => {
    const single = $("#mode").value === "solo";
    for (let id of ["average", "goal"])
      $("#" + id).closest("label").hidden = single;
    modeInfo.textContent = single
      ? "ทุกสีแข่งรวมกันจนหมดเวลา • รางวัลอันดับ 1 • ถ้าแต้มเท่ากันระบบจับสลาก • ไม่บวกคะแนนทีม"
      : "";
  };
  $("#mode").onchange();
  function choose() {
    $("#choice").textContent = "เกมถัดไป • " + games[chosen][0];
    document
      .querySelectorAll(".tile")
      .forEach((b, i) => b.classList.toggle("active", chosen === i));
  }
  choose();
  root.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.game != null) {
      chosen = +b.dataset.game;
      choose();
      return;
    }
    const action = b.dataset.do;
    if (!action) return;
    if (action === "reset" && !confirm("ล้างคะแนนและสมาชิกทั้งหมด?")) return;
    if (
      action === "lobby" &&
      ["count", "play", "paused"].includes(s.phase) &&
      !confirm("ยกเลิกรอบนี้โดยไม่คิดคะแนน?")
    )
      return;
    if (
      action === "start" &&
      $("#mode").value !== "solo" &&
      s.counts.includes(0) &&
      !confirm("มีทีมที่ยังไม่มีผู้เล่น เริ่มทดสอบเลยไหม?")
    )
      return;
    send({
      action,
      game: chosen,
      solo: $("#mode").value === "solo",
      seconds: +$("#duration").value,
      average: $("#average").checked,
      fever: $("#fever").checked,
      goal: +$("#goal").value,
    });
  };
  $("#exit").onclick = () => {
    sessionStorage.removeItem("key");
    location.reload();
  };
  $("#csv").onclick = () => {
    let a = document.createElement("a");
    a.download = "scores.csv";
    a.href = URL.createObjectURL(
      new Blob(
        [
          "\ufeffเกม,กดแดง,กดน้ำเงิน,พลังแดง,พลังน้ำเงิน,ผล\n" +
            s.history.map((r) => r.join(",")).join("\n"),
        ],
        { type: "text/csv" },
      ),
    );
    a.click();
  };
}
function dashboard() {
  $("#members").innerHTML = names
    .map((n, t) => badge(t, n + " " + s.counts[t] + "/60"))
    .join("");
  $("#current").textContent =
    games[s.game][0] +
    " • " +
    phase[s.phase] +
    " " +
    Math.ceil(s.left / 1000) +
    " วิ";
  $("#live").textContent =
    s.solo && s.phase !== "lobby"
      ? "เดี่ยว • " +
        (s.leaders[0]
          ? s.leaders[0].name +
            " #" +
            s.leaders[0].ticket +
            " • " +
            s.leaders[0].points +
            " แต้ม"
          : "รอคะแนน")
      : "พลัง " + s.score.map(fmt).join(" : ");
  $("[data-do=open]").textContent = s.open ? "ปิดรับสมาชิก" : "เปิดรับสมาชิก";
  const active = ["play", "paused", "count"].includes(s.phase);
  for (let b of document.querySelectorAll("[data-do]")) {
    const a = b.dataset.do;
    b.disabled = ["start", "intro", "final"].includes(a)
      ? active
      : a === "pause"
        ? s.phase !== "play"
        : a === "resume"
          ? s.phase !== "paused"
          : a === "end"
            ? !["play", "paused"].includes(s.phase)
            : false;
  }
  $("#record").innerHTML =
    "แดง " +
    s.total[0] +
    " • น้ำเงิน " +
    s.total[1] +
    "<br>" +
    s.history
      .map((r, i) =>
        r[1] === ""
          ? r[0] + " • " + r[5]
          : i + 1 + ". " + r[0] + " • " + r[3] + " : " + r[4] + " • " + r[5],
      )
      .join("<br>");
}
function join() {
  document.body.className = "mobile";
  document.body.style.setProperty("--team", colors[team]);
  root.innerHTML =
    '<div class="bar">' +
    logo +
    badge(team, "TEAM " + english[team]) +
    '<button id="audio" class="small">เปิดเสียง</button></div><div id="stage"></div><div class="bar">' +
    status +
    '<span id="mine"></span></div>';
  setup(true);
  let id = (localStorage["sci" + team] ||= Array.from(
    crypto.getRandomValues(new Uint8Array(16)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join(""));
  function enter(name) {
    me = { team, id, name };

    $("#stage").innerHTML = "<b>กำลังเข้าทีม…</b>";
    connect();
    navigator.wakeLock?.request("screen").catch(() => {});
  }

  $("#stage").innerHTML =
    `<form class="panel login">${svg(runner(team), "-130 -90 260 170")}<h2>เข้าทีม${names[team]}</h2><input maxlength="18" required placeholder="กรอกชื่อเพื่อรับรางวัล" autocomplete="off"><button class="yellow">พร้อมเล่น</button></form>`;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const name = $("form input").value.trim();
    if (!/^[a-zA-Z0-9ก-๙][a-zA-Z0-9 ก-๙._-]*$/.test(name))
      return note("กรอกชื่อไทยหรืออังกฤษ ขึ้นต้นด้วยตัวอักษรหรือตัวเลข");
    enter(name);
  };
}
function pads() {
  return (
    '<div class="pads">' +
    (s.game === 2 ? ["ซ้าย", "ขวา"] : [games[s.game][3]])
      .map(
        (l, i) => '<button class="tap" data-pad="' + i + '">' + l + "</button>",
      )
      .join("") +
    "</div>"
  );
}
root.addEventListener("pointerdown", (e) => {
  const b = e.target.closest(".tap");
  if (!b || s.phase !== "play" || (!demo && !s.allowed)) return;
  e.preventDefault();
  let i = +b.dataset.pad;
  if (s.game === 2 && last === i) return;
  tap(s.game, s.stop);
  last = i;
  pending++;
  navigator.vibrate?.(9);
  if (s.game === 2)
    document
      .querySelectorAll(".tap")
      .forEach((a, j) => a.classList.toggle("next", i !== j));
  if ($("#mine"))
    $("#mine").textContent = "พลังของฉัน " + fmt((s.own || 0) + pending);
});
function signal() {
  return s.game === 9
    ? s.stop
      ? "ไฟแดง • หยุด"
      : "ไฟเขียว • วิ่ง"
    : s.game === 3
      ? s.beat
        ? "พาย ×2"
        : "รอจังหวะ"
      : s.hot
        ? "FEVER ×2"
        : games[s.game][2];
}
function phone(changed) {
  let area = $("#stage");
  if (!s.joined) {
    area.innerHTML =
      '<div class="panel">รอเข้าทีม • ห้องเต็ม ปิดรับ หรือกำลังแข่งขัน</div>';
    return;
  }
  if (s.solo && s.phase === "end") {
    const prize = s.leaders[0];
    area.innerHTML =
      '<div class="panel">' +
      svg(runner(team)) +
      "<h2>" +
      (prize && prize.ticket === s.ticket
        ? "ชนะแล้ว! แสดงหน้านี้รับรางวัล"
        : s.rank
          ? "อันดับ " + s.rank
          : "จบรอบ") +
      "</h2><p>" +
      s.myName +
      " #" +
      s.ticket +
      " • " +
      s.own +
      " แต้ม</p><b>" +
      (prize ? "ผู้ชนะ " + prize.name + " #" + prize.ticket : "ไม่มีผู้ได้คะแนน") +
      "</b></div>";
    return;
  }
  $("#mine").textContent =
    s.myName +
    " #" +
    s.ticket +
    " • " +
    (s.phase === "lobby"
      ? "ทีม" + names[team] + " • " + s.counts[team] + " คน"
      : "แต้ม " + fmt(s.own));
  if (s.phase === "play" && s.allowed) {
    if (changed || !$(".tap"))
      area.innerHTML =
        '<div id="info" class="flag"></div>' +
        pads() +
        '<div id="power" class="flag"></div>';
    $("#info").textContent = Math.ceil(s.left / 1000) + " วิ • " + signal();
    $("#power").textContent =
      "แดง " + fmt(s.score[0]) + " : " + fmt(s.score[1]) + " น้ำเงิน";
    if (s.solo)
      $("#power").textContent =
        "แข่งเดี่ยว • " +
        (s.rank ? "อันดับ " + s.rank : "เริ่มกดได้เลย") +
        " • " +
        s.own +
        " แต้ม";
    $(".tap").classList.toggle("stop", s.stop);
    $(".tap").classList.toggle("next", s.beat);
  } else {
    let title =
      s.phase === "end" || s.phase === "final"
        ? win()
        : s.phase === "count"
          ? Math.max(1, Math.ceil((s.start - s.now) / 1000))
          : phase[s.phase];
    area.innerHTML =
      '<div class="panel">' +
      (s.phase === "lobby" ? svg(runner(team)) : icon(s.game)) +
      "<h2>" +
      title +
      "</h2>" +
      (s.phase === "lobby"
        ? "เข้าทีมแล้ว • รอพิธีกรเริ่มเกม"
        : s.phase === "intro"
          ? (s.solo ? "แข่งเดี่ยว • " : "") + games[s.game][2]
          : "คะแนนรวม " + s.total.join(" : ")) +
      "</div>";
  }
}
function win() {
  if (s.solo && s.phase === "end")
    return s.leaders.length ? "ชนะเลิศ" : "ไม่มีผู้ได้คะแนน";
  let t =
    s.phase === "final"
      ? s.total[0] === s.total[1]
        ? 2
        : +(s.total[1] > s.total[0])
      : s.winner;
  return t === 2 ? "เสมอกัน!" : "ทีม" + names[t] + " ชนะ!";
}
function display() {
  document.body.className = "board";
  root.innerHTML =
    nav(status + soundBtn + '<button id="full">เต็มจอ</button>') +
    '<section id="stage"></section>';
  setup();
  $("#full").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen?.();
  connect();
}
function arena(changed) {
  const g = s.game,
    area = $("#stage"),
    phase = s.phase;
  if (phase === "lobby") {
    if (changed)
      area.innerHTML =
        '<div class="teams">' +
        names
          .map(
            (n, i) =>
              `<div class="side" style="--team:${colors[i]}"><div class="latin">TEAM ${english[i]}</div><img src="/${i ? "blue" : "red"}.svg" alt="QR ทีม${n}"><div id="count${i}"></div>${svg(runner(i), "-86 -92 172 172")}</div>`,
          )
          .join("") +
        "</div>";
    for (let i of [0, 1])
      $("#count" + i).textContent =
        (s.open ? "สแกนเข้าทีม" : "ปิดรับแล้ว") + " • " + s.counts[i] + " / 60";
    return;
  }
  if (changed) {
    shown = [0, 0];

    if (phase === "intro")
      area.innerHTML = `<div class="arena" style="--tone:${paper[g]}"><div class="tag">${games[g][1].toUpperCase()}</div><div class="big">${games[g][0]}</div>${icon(g)}<h2>${games[g][2]}</h2></div>`;
    else if (phase === "end" || phase === "final") {
      const final = phase === "final";
      const t = final ? +(s.total[1] > s.total[0]) : s.winner % 2;
      const trophy =
        '<path d="M-30 -42H-62Q-67 4 -20 4M30 -42H62Q67 4 20 4M-41 -52H41Q42 7 8 16V40H28V52H-28V40H-8V16Q-42 7 -41 -52Z" fill="#ffda47"/><path d="M0 -40L6 -28L20 -26L10 -16L13 -3L0 -9L-13 -3L-10 -16L-20 -26L-6 -28Z" fill="white"/>';
      area.innerHTML = `<div class="arena" style="--tone:#ffdf65"><span class="tag">${final ? "CHAMPIONS" : games[g][1].toUpperCase()}</span><div class="big">${win()}</div>${svg(group("translate(0 0)", final ? trophy : runner(t), "jump"), "-175 -90 350 175")}<div class="row">${names.map((n, i) => badge(i, n + " " + fmt((final ? s.total : s.score)[i]))).join("")}</div><b>${final ? "แข่งทั้งหมด " + s.rounds + " รอบ" : "จำนวนกด " + s.raw.join(" : ") + " • คะแนนรวม " + s.total.join(" : ")}</b><p id="mvp"></p>${Array.from({ length: 33 }, (_, i) => '<i class="spark" style="left:' + Math.random() * 100 + "%;background:" + ["#ff5944", "#367aff", "white", "#62ddab"][i % 4] + ";animation-delay:-" + Math.random() * 3 + 's"></i>').join("")}</div>`;
      if (!final && s.mvp?.length)
        $("#mvp").textContent =
          "MVP • " + s.mvp.map((p) => p[0] + " (" + p[2] + ")").join("  ·  ");
    } else {
      area.innerHTML = `<div class="arena" style="--tone:${g === 6 ? "#9186ea" : paper[g]}"><div class="bar">${badge(0, '<span class="num" id="r"></span>')}<div><b>${games[g][0]}</b> <span class="clock"></span></div>${badge(1, '<span class="num" id="b"></span>')}</div><svg id="field" viewBox="0 0 800 244" stroke="#6a498261" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" fill="none"></svg><div class="bar"><span id="a0"></span><b class="flag" id="signal"></b><span id="a1"></span></div><div class="overlay"></div></div>`;
    }
    if (demo)
      $("#demoTools").innerHTML =
        phase === "play"
          ? pads()
          : phase === "count"
            ? "<b>เตรียมกดให้ทีมแดง</b>"
            : '<button class="yellow" id="go">' +
              (phase === "end" ? "เล่นอีกครั้ง" : "เริ่มทดลอง") +
              "</button>";
  }
  if (s.solo && phase === "intro")
    $(".arena h2").textContent =
      "เดี่ยวชิงรางวัล • " + games[g][2] + " • แต้มเท่ากันจับสลาก";
  if (s.solo && phase === "end") {
    const first = s.leaders[0];
    if (changed) {
      $(".arena .row").innerHTML = s.leaders
        .map((p, i) =>
          badge(
            p.team,
            i + 1 + ". " + p.name + " #" + p.ticket + " • " + p.points,
          ),
        )
        .join("");
      $(".arena b").textContent = first
        ? "ผู้รับรางวัล • " + first.name + " #" + first.ticket
        : "ไม่มีผู้ได้รางวัล";
      $("#mvp").textContent = first ? "แสดงหน้าผลบนมือถือเพื่อรับรางวัล" : "";
      if (demo) $("#mvp").textContent = "ผลทดลอง • ไม่สะสมรางวัล";
      if (first) $(".arena svg").innerHTML = runner(first.team);
    }
    return;
  }
  if (!$(".clock")) return;
  if (s.solo) {
    $(".clock").textContent = Math.ceil(s.left / 1000) + "s";
    if (changed) {
      $("#field").outerHTML = '<div id="ranking"></div>';
      $("#r").textContent = "เดี่ยว";
      $("#b").textContent = "TOP 3";
    }
    $("#ranking").innerHTML = s.leaders.length
      ? s.leaders
          .map(
            (p, i) =>
              "<div>" +
              svg(
                piece(
                  g,
                  p.team,
                  Math.min(0.92, 0.2 + p.points / (s.ms * 0.007)),
                  p.points,
                ),
                "-110 -110 220 220",
              ) +
              badge(p.team, i + 1 + ". " + p.name + " #" + p.ticket) +
              " <b>" +
              p.points +
              " แต้ม</b></div>",
          )
          .join("")
      : "รอคะแนนแรก";
    $("#signal").textContent = signal();
    $(".overlay").style.display = phase === "play" ? "none" : "grid";
    $(".overlay").textContent =
      phase === "paused"
        ? "พักเกม"
        : Math.max(1, Math.min(3, Math.ceil((s.start - s.now) / 1000)));
    return;
  }
  const left = Math.ceil(s.left / 1000);
  $(".clock").textContent = left + "s";
  $("#r").textContent = fmt(s.score[0]);
  $("#b").textContent = fmt(s.score[1]);
  for (let t of [0, 1])
    $("#a" + t).textContent =
      g === 4
        ? fmt(20 + s.score[t] / 100) + " kg"
        : g === 5
          ? fmt(s.score[t] / 100) + " ฟอง"
          : s.raw[t] + " ครั้ง";
  $("#signal").textContent = signal();
  $("#signal").style.background = s.stop
    ? "#ff5345"
    : s.beat || s.hot
      ? "#ffda47"
      : g === 9
        ? "#75ed83"
        : "white";
  const n = Math.min(3, Math.max(1, Math.ceil((s.start - s.now) / 1000)));
  $(".overlay").style.display = phase === "play" ? "none" : "grid";
  $(".overlay").textContent = phase === "paused" ? "พักเกม" : n;
}
let frame = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const field = $("#field");
  if (!field || now - frame < 34) return;
  frame = now;
  const g = s.game;
  const f = s.phase === "play" ? now / 100 : 0;
  shown = shown.map((v, t) => v + (s.score[t] - v) * 0.26);
  const progress = shown.map((n) => Math.min(1, n / s.goal));
  const line = (d, c = "#182040", w = 4) =>
    `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
  let out = "";
  if (g === 1) {
    const x = Math.min(
      170,
      Math.max(-170, (170 * (shown[1] - shown[0])) / s.goal),
    );
    out =
      line("M30 205H770") +
      line("M230 184V215M570 184V215", "#ff5044", 8) +
      line("M400 180V220") +
      line("M40 137H760", "#182040", 18) +
      line("M40 137H760", "#dda35c", 11) +
      group(
        "translate(" + (400 + x) + " 137)",
        '<path d="M-16 -10H16V42L0 31L-16 42Z" fill="#ff4b47"/>',
      );
    for (let t of [0, 1])
      for (let i = 0; i < 3; i++)
        out += group(
          "translate(" +
            (400 + x * 0.53 + (t ? 1 : -1) * (106 + i * 86)) +
            " 144) scale(" +
            (t ? -0.87 : 0.87) +
            " .87) rotate(" +
            (-11 + Math.sin(f) * 5) +
            ")",
          runner(t, i % 2),
        );
  } else if ([2, 3, 9].includes(g)) {
    out =
      line("M0 114H800M0 233H800", g === 3 ? "#36a9ef" : "white", 9) +
      line("M718 0V233", "#182040", 7);
    for (let i = 0; i < 11; i++)
      out += line("M718 " + i * 22 + "v10", "white", 7);
    for (let t of [0, 1])
      out += group(
        "translate(" +
          (81 + progress[t] * 637) +
          " " +
          (63 + t * 118) +
          ") scale(.75)",
        piece(g, t, s.score[t], s.stop ? 0 : f + t),
      );
  } else {
    for (let t of [0, 1]) {
      let p = progress[t],
        x = t ? 600 : 200;
      out += group(
        "translate(" +
          x +
          " " +
          (g === 6 ? 165 - 88 * p : 115) +
          ") scale(" +
          (g === 6 ? 0.88 : 1.13) +
          ")",
        piece(g, t, p, f + t),
      );
      out +=
        line("M" + (x - 130) + " 232h260", "#182040", 14) +
        line("M" + (x - 130) + " 232h" + 260 * p, colors[t], 8);
    }
  }
  field.innerHTML = out;
  if (g === 1)
    field.innerHTML +=
      line("M44 157H756", "#9a4365", 10) + line("M44 155H756", "#ffe29c", 6);
}
function render() {
  if (!host) update(s, page === "display");
  const token = [s.phase, s.game, s.round, s.joined].join();
  const changed = prev !== token;
  prev = token;
  if (host) dashboard();
  else if (player) phone(changed);
  else arena(changed);
}
function practice() {
  document.body.className = "demo";
  chosen = Number(new URLSearchParams(location.search).get("game")) || 0;
  if (!Number.isInteger(chosen) || !games[chosen]) chosen = 0;
  root.innerHTML =
    nav(soundBtn + '<a class="btn" href="/">เลือกเกม</a>') +
    '<div class="bar"><b>ทดลอง • คุณอยู่ทีมแดง</b><span>คู่แข่งเป็นบอต</span></div><br><div id="stage"></div><div id="demoTools" class="center" style="margin:22px 0"></div>';
  setup();
  const solo = new URLSearchParams(location.search).has("solo");
  if (solo) $(".demo .bar b").textContent = "แข่งเดี่ยว • คุณ vs บอต";
  const bots = [
    { id: "a", team: 0, name: "คุณ" },
    { id: "b", team: 1, name: "บอต" },
  ];
  function start(action) {
    pending = seq = 0;
    last = -1;
    tick(s, Date.now(), bots, [{ action, game: chosen, seconds: 15, solo }]);
    render();
  }
  start("intro");
  root.addEventListener("click", (e) => {
    if (e.target.id === "go") start("start");
  });
  setInterval(() => {
    if (!["count", "play"].includes(s.phase)) return;
    tick(
      s,
      Date.now(),
      [
        { ...bots[0], ...take() },
        {
          ...bots[1],
          round: s.round,
          seq: Date.now(),
          n: Math.random() < 0.75 && !s.stop ? 1 : 0,
        },
      ],
      [],
    );
    render();
  }, 195);
}
if (host) login();
else if (player) join();
else if (demo) practice();
else if (page === "display") display();
else home();
if (demo || page === "display") requestAnimationFrame(animate);
