// Jalankan pada komputer pengelola. Server ini hanya mendengar di loopback.
import http from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
import { OAuth2Client } from "google-auth-library";

const {
  AUTH_GOOGLE_ID: id,
  AUTH_GOOGLE_SECRET: secret,
  GOOGLE_PICKER_API_KEY: key,
  GOOGLE_CLOUD_PROJECT_NUMBER: project,
} = process.env;
if (!id || !secret || !key || !/^\d+$/.test(project ?? ""))
  throw new Error(
    "Isi kredensial OAuth, GOOGLE_PICKER_API_KEY, dan GOOGLE_CLOUD_PROJECT_NUMBER di .env.local.",
  );
const base = "http://127.0.0.1:3210";
const oauth = new OAuth2Client(id, secret, base + "/callback");
const scope = "https://www.googleapis.com/auth/drive.file";
const state = randomBytes(32).toString("hex"),
  verifier = randomBytes(48).toString("base64url"),
  nonce = randomBytes(32).toString("hex");
let ready = false,
  used = false;
const url = oauth.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope,
  state,
  code_challenge_method: "S256",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
});
function js(s) {
  return JSON.stringify(s).replaceAll("<", "\\u003c");
}
const server = http.createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
  if (req.headers.host !== "127.0.0.1:3210") {
    res.writeHead(403);
    return res.end();
  }
  const path = new URL(req.url, base);
  try {
    if (path.pathname === "/" && req.method === "GET") {
      res.writeHead(302, { Location: url });
      return res.end();
    }
    if (
      path.pathname === "/callback" &&
      req.method === "GET" &&
      !used &&
      path.searchParams.get("state") === state &&
      path.searchParams.get("code")
    ) {
      used = true;
      const { tokens } = await oauth.getToken({
        code: path.searchParams.get("code"),
        codeVerifier: verifier,
      });
      if (!tokens.refresh_token) throw new Error();
      oauth.setCredentials(tokens);
      ready = true;
      res.writeHead(303, { Location: "/folder" });
      return res.end();
    }
    if (path.pathname === "/folder" && ready && req.method === "GET") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.end(`<!doctype html><html lang="id"><meta charset="utf-8"><title>Hubungkan sheetsupload</title><h1>Pilih folder sheetsupload yang sudah ada</h1><button id="pick" disabled>Pilih folder Google Drive</button><p id="status"></p><script src="https://apis.google.com/js/api.js"></script><script>
 const button=document.querySelector('#pick'),statusText=document.querySelector('#status');
 gapi.load('picker',()=>{button.disabled=false});
 button.onclick=()=>{const view=new google.picker.DocsView(google.picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true);
 new google.picker.PickerBuilder().addView(view).setOrigin(location.origin).setAppId(${js(project)}).setDeveloperKey(${js(key)}).setOAuthToken(${js(oauth.credentials.access_token)}).setCallback(async(data)=>{
 if(data.action!=='picked')return;button.disabled=true;
 try{const r=await fetch('/save',{method:'POST',headers:{'X-Setup':${js(nonce)}},body:data.docs[0].id});statusText.textContent=await r.text();button.disabled=r.ok}catch{statusText.textContent='Gagal menyimpan. Ulangi setup.'}
 }).build().setVisible(true)};
 </script></html>`);
    }
    if (
      path.pathname === "/save" &&
      ready &&
      req.method === "POST" &&
      req.headers.origin === base &&
      req.headers["x-setup"] === nonce
    ) {
      let folder = "";
      for await (const chunk of req) {
        folder += chunk;
        if (folder.length > 200) throw new Error();
      }
      if (!/^[\w-]+$/.test(folder)) throw new Error();
      const { data } = await oauth.request({
        url: "https://www.googleapis.com/drive/v3/files/" + folder,
        params: {
          supportsAllDrives: true,
          fields: "id,name,mimeType,trashed,capabilities(canAddChildren)",
        },
      });
      if (
        data.name !== "sheetsupload" ||
        data.trashed ||
        data.mimeType !== "application/vnd.google-apps.folder" ||
        !data.capabilities?.canAddChildren
      ) {
        res.writeHead(400);
        return res.end("Pilih folder bernama sheetsupload yang bisa Anda isi.");
      }
      let contents = await readFile(".env.local", "utf8");
      for (const [name, value] of Object.entries({
        GOOGLE_DRIVE_REFRESH_TOKEN: oauth.credentials.refresh_token,
        GOOGLE_DRIVE_FOLDER_ID: folder,
      })) {
        const line = name + "=" + value;
        const re = new RegExp("^" + name + "=.*$", "m");
        contents = re.test(contents)
          ? contents.replace(re, () => line)
          : contents.trimEnd() + "\n" + line + "\n";
      }
      const tmp = ".env.local." + nonce + ".tmp";
      await writeFile(tmp, contents, { mode: 0o600, flag: "wx" });
      await rename(tmp, ".env.local");
      ready = false;
      res.end(
        "Folder terhubung. Kredensial tersimpan di .env.local. Anda dapat menutup halaman ini.",
      );
      server.close();
      return;
    }
    res.writeHead(403);
    res.end("Permintaan setup tidak valid.");
  } catch {
    res.writeHead(400);
    res.end(
      "Setup gagal. Periksa konfigurasi Google Cloud dan jalankan ulang npm run setup:drive.",
    );
  }
});
server.listen(3210, "127.0.0.1", () =>
  console.log(
    "Buka " + base + " di browser komputer ini untuk menghubungkan folder.",
  ),
);
server.on("error", () => {
  console.error("Port setup 3210 tidak tersedia.");
  process.exitCode = 1;
});
