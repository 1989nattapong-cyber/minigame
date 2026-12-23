export const colors = ["#ff5148", "#3578ff"];
const ink = "#66367545",
  white = "url(#pearl)",
  sun = "url(#gold)";
export const paper = [
  "#ffd8dc",
  "#c4e9ff",
  "#ffe681",
  "#9aebde",
  "#f8c8ff",
  "#ffe79a",
  "#c5beff",
  "#ffb989",
  "#94e5ff",
  "#b0eb99",
];
export const el = (x, y, a, b, c, w = 4) =>
  `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke-width="${c === "none" ? w : w * 0.25}"/>`;
const path = (d, c = "none", w = 5) =>
  `<path d="${d}" fill="${c}" stroke-width="${c === "none" ? w : w * 0.25}"/>`;
const rect = (x, y, a, b, c, r = 6) =>
  `<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="${r}" fill="${c}"/>`;
export const group = (transform, inner, cls = "") =>
  `<g class="${cls}" transform="${transform}">${inner}</g>`;
export const svg = (inner, box = "-150 -105 300 210") =>
  `<svg viewBox="${box}" stroke="${ink}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round" fill="none" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const paints = {
  coral: ["#ffdfb8", "#ff717d", "#d83162"],
  azure: ["#e4feff", "#71baff", "#4865db"],
  pearl: ["#fff", "#fff3ff", "#bda4e6"],
  skin: ["#fffbe8", "#ffdecf", "#f6979b"],
  pink: ["#ffecf6", "#ffb2ce", "#e968a5"],
  gold: ["#fffdd1", "#ffdf67", "#fa9552"],
  eye: ["#c06a5b", "#492640", "#210e35"],
  glass: ["#fff", "#a5ebff", "#7b7ced"],
};
export function install() {
  document.body.insertAdjacentHTML(
    "beforeend",
    '<svg width="0" height="0" style="position:absolute;pointer-events:none"><defs>' +
      Object.entries(paints)
        .map(
          ([k, [a, b, c]]) =>
            `<radialGradient id="${k}" cx="33%" cy="20%" r="81%"><stop stop-color="${a}"/><stop offset="55%" stop-color="${b}"/><stop offset="94%" stop-color="${c}"/><stop offset="100%" stop-color="${b}"/></radialGradient>`,
        )
        .join("") +
      "</defs></svg>",
  );
}
const eye = (x, y) =>
  el(x, y, 7.3, 9, "url(#eye)", 0) +
  el(x - 2, y - 4, 2.8, 2.9, "white", 0) +
  el(x + 3, y + 3, 1.3, 1.3, "#ffc19b", 0);
const face =
  eye(-16, -1) +
  eye(16, -1) +
  el(-24, 9, 6, 3, "#ffa1ac", 0) +
  el(24, 9, 6, 3, "#ffa1ac", 0) +
  path("M-6 7Q0 10 6 7Q5 19 0 18Q-6 17 -6 7", "#672240", 0) +
  el(0, 15, 3.5, 2.6, "#ff8997", 0);
export function runner(t, pose = 0) {
  const c = t ? "url(#azure)" : "url(#coral)",
    skin = "url(#skin)",
    k = pose % 2 ? -1 : 1;
  let ears = "",
    legs = "",
    arms = "";
  for (let i of [-1, 1]) {
    ears += group(
      "translate(" + i * 29 + " -43) rotate(" + i * (t ? 15 : 21) + ")",
      el(0, t ? 0 : -10, t ? 18 : 12, t ? 19 : 29, c, 0) +
        el(0, t ? 0 : -11, t ? 11 : 6, t ? 11 : 21, skin, 0),
    );
    legs += group(
      "translate(" +
        i * (24 + k * i * 3) +
        " " +
        (50 + i * k * 5) +
        ") rotate(" +
        i * 37 +
        ")",
      el(0, 0, 14, 21, c, 0) + el(2, 7, 9, 11, skin, 0),
    );
    arms += group(
      "translate(" +
        i * 36 +
        " " +
        (21 - i * k * 9) +
        ") rotate(" +
        i * (79 - i * k * 37) +
        ")",
      el(0, 0, 12, 22, c, 0) + el(0, -18, 9, 8, skin, 0),
    );
  }
  return group(
    "scale(.94)",
    legs +
      arms +
      el(0, 24, 34, 33, c, 0) +
      el(2, 31, 20, 21, skin, 0) +
      ears +
      el(0, -13, 48, 42, c, 0) +
      el(4, -12, 39, 33, skin, 0) +
      group("translate(5 -10)", face),
  );
}
const star = path("M0 -18L5 -5L16 0L5 5L0 18L-5 5L-16 0L-5 -5Z", sun, 3);
const shadow = el(0, 80, 65, 7, "#64339627", 0);
export const hero = svg(
  group(
    "translate(-10 0)",
    path("M-56 -88L33 -91L-7 -19L65 -27L-44 98L-18 18L-88 24Z", sun, 6),
  ) +
    group("translate(-93 -8) rotate(-12) scale(1.28)", runner(0), "jump") +
    group(
      "translate(97 15) scale(-1.21 1.21) rotate(-12)",
      runner(1, 1),
      "jump2",
    ) +
    group("translate(150 -75)", star) +
    group("translate(-160 70)", star) +
    path("M-186 -13l-23 -3M-177 -32l-15 -9M182 4l21 -6M177 20l30 2"),
  "-220 -110 440 220",
);
export function piece(g, t, p = 0.48, f = 0) {
  const c = t ? "url(#azure)" : "url(#coral)",
    x = Math.sin(f) * 7,
    scale = 0.55 + p * 0.83;
  switch (g) {
    case 0:
      return (
        path("M0 6Q-21 38 3 58T0 105", "none", 2) +
        group(
          "translate(0 -10) scale(" + scale + ")",
          path("M0 43L-9 59H9Z", c) +
            path("M0 48C-60 26 -67 -65 0 -65S60 26 0 48Z", c) +
            path("M-34 -24Q-32 -41 -18 -47", "none", 7).replace(
              "<path",
              '<path stroke="white"',
            ) +
            face,
        )
      );
    case 1:
      return (
        group("translate(0 -6) rotate(-15)", runner(t)) +
        path("M-160 16H160", "#8e5622", 17) +
        path("M-160 16H160", "#ffc265", 10) +
        group("translate(44 15)", el(0, 0, 16, 17, white))
      );
    case 2:
    case 9:
      return (
        group(
          "translate(0 " + x + ") rotate(8)",
          runner(t, Math.round(f / Math.PI)),
        ) + path("M-112 2H-81M-102 17H-87M-94 -14H-80")
      );
    case 3:
      return (
        group(
          "translate(0 " + x / 2 + ")",
          group("scale(.74)", runner(t)) +
            path("M-96 5Q0 32 96 5L66 49Q0 62 -64 49Z", c) +
            group(
              "rotate(" + x * 4 + ")",
              path("M-17 -17L55 57", "#efa33b", 9) + el(58, 60, 16, 10, sun),
            ),
        ) + path("M-112 64q22 14 44 0t44 0t44 0t44 0t44 0", "none", 5)
      );
    case 4:
      return group(
        "translate(0 " + (33 - p * 36) + ") scale(" + (0.6 + 0.58 * p) + ")",
        rect(-45, 41, 25, 23, c) +
          rect(20, 41, 25, 23, c) +
          path("M-61 -17Q-80 -94 -23 -48H23Q80 -94 61 -17", "#ff899e") +
          el(0, 2, 74, 56, "url(#pink)") +
          path("M-64 -27Q0 -54 64 -27L69 -11Q0 -37 -69 -11Z", c) +
          face +
          el(0, 21, 26, 16, "#ff7d99") +
          el(-10, 21, 3, 6, ink, 0) +
          el(10, 21, 3, 6, ink, 0),
      );
    case 5:
      return (
        group(
          "translate(0 " + (x - 9) + ")",
          path("M-14 -41Q-37 -81 -8 -69Q8 -97 12 -66Q45 -72 22 -40", c) +
            el(0, 0, 51, 50, white) +
            face +
            path("M-14 12L0 5L14 12L0 24Z", sun),
        ) +
        Array.from({ length: Math.min(7, 1 + Math.floor(p * 7)) }, (_, i) =>
          el(
            (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 28,
            55 + x * (i % 2),
            15,
            20,
            i === 4 ? sun : white,
          ),
        ).join("")
      );
    case 6:
      return group(
        "rotate(25)",
        path("M-14 29L0 " + (78 + x) + "L14 29Z", sun) +
          path("M-15 -14L-48 48L0 32L48 48L15 -14Z", c) +
          path("M0 -80Q-40 -40 -21 31H21Q40 -40 0 -80Z", white) +
          path("M0 -80Q-17 -62 -22 -42H22Q17 -62 0 -80Z", c) +
          el(0, -12, 16, 16, "url(#glass)"),
      );
    case 7:
      return (
        Array.from({ length: 12 - Math.floor(12 * p) }, (_, i) =>
          rect(-80 + 54 * (i % 3), 49 - Math.floor(i / 3) * 34, 53, 33, c),
        ).join("") +
        group(
          "translate(24 -18) rotate(" + (35 + x * 3) + ")",
          rect(-6, -19, 14, 75, sun) + rect(-38, -39, 77, 35, white),
        )
      );
    case 8:
      return (
        rect(-56, -68, 112, 137, "#ffffffaa", 12) +
        rect(-51, 62 - 124 * p, 102, 124 * p + 2, c) +
        path("M-51 -35h25M-51 0h25M-51 35h25") +
        face +
        el(29, 37 + x, 6, 6, white, 0)
      );
  }
}
export function icon(g) {
  return svg(
    shadow +
      group("translate(-98 -49) scale(.8)", star) +
      group("translate(91 20) scale(.65)", star) +
      (g === 1
        ? group("translate(-58) scale(.73)", piece(1, 0)) +
          group("translate(58) scale(-.73 .73)", piece(1, 1)) +
          path("M0 11V52L27 33Z", sun)
        : piece(g, g % 2)) +
      (g === 9
        ? group(
            "translate(84 -44)",
            rect(-17, -37, 34, 74, ink) +
              el(0, -14, 11, 11, "#ff513c") +
              el(0, 13, 11, 11, "#30ef87"),
          )
        : ""),
  );
}
