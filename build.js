import { copyFileSync, writeFileSync } from "node:fs";
import QRCode from "qrcode";
for (const f of [
  "kanit-thai-600",
  "kanit-thai-400",
  "kanit-latin-600",
  "archivo-black-latin-400",
]) {
  copyFileSync(
    "node_modules/@fontsource/" +
      f.split(/-thai|-latin/)[0] +
      "/files/" +
      f +
      "-normal.woff2",
    "public/" + f + ".woff2",
  );
}
for (const color of ["red", "blue"])
  writeFileSync(
    "public/" + color + ".svg",
    await QRCode.toString(
      (process.env.PUBLIC_URL ||
        (process.env.VERCEL
          ? "https://sci-party-psru.vercel.app"
          : "http://localhost:3000")) +
        "/" +
        color,
      { type: "svg", margin: 4 },
    ),
  );
