// Adds web push keys to backend/.env. Run it once: new keys would end every existing subscription.
import { generateKeyPairSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const file = new URL("../.env", import.meta.url);
const text = existsSync(file) ? readFileSync(file, "utf8") : "";
if (/^VAPID_PRIVATE_KEY=\S/m.test(text)) {
  console.log("backend/.env already has web push keys, nothing changed.");
  process.exit();
}
const { x, y, d } = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });
const point = Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]);
// Empty lines copied from .env.example would override the new ones.
const kept = text.replace(/^VAPID_(PUBLIC|PRIVATE)_KEY=.*(\r?\n|$)/gm, "").trimEnd();
writeFileSync(
  file,
  `${kept ? `${kept}\n` : ""}VAPID_PUBLIC_KEY=${point.toString("base64url")}\nVAPID_PRIVATE_KEY=${d}\n`
);
console.log("Web push keys added to backend/.env. Restart the backend.");
