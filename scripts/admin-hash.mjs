// Makes the ADMIN_PASSWORD_HASH value for Vercel. Run it on your own computer and never share the password:
//   node scripts/admin-hash.mjs
import { createInterface } from "node:readline";
import { webcrypto as crypto } from "node:crypto";

const b64u = (bytes) => Buffer.from(bytes).toString("base64url");
const rl = createInterface({ input: process.stdin, output: process.stdout });
rl.stdoutMuted = false;
rl._writeToOutput = (text) => { if (!rl.stdoutMuted || text.includes("\n")) rl.output.write(text); };
rl.question("Admin password (typing is hidden): ", async (password) => {
  rl.close();
  if (password.length < 10) { console.error("\nUse at least 10 characters."); process.exit(1); }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256));
  console.log(`\nADMIN_PASSWORD_HASH=pbkdf2$100000$${b64u(salt)}$${b64u(bits)}`);
  console.log(`ADMIN_SESSION_SECRET=${b64u(crypto.getRandomValues(new Uint8Array(32)))}`);
});
rl.stdoutMuted = true;
