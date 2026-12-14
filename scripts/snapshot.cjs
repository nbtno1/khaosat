// Node 22 + MongoDB Database Tools. No credentials in command-line arguments.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { pipeline } = require("node:stream/promises");
const { MongoClient } = require("mongoose").mongo;
const env = process.env;
const check = (ok, message) => { if (!ok) throw new Error(message); };
const hex = s => Buffer.from(s, "hex");
const key = hex(env.BACKUP_KEY || "");
const dir = path.resolve(env.BACKUP_DIR || "backups");
const restore = process.argv[2] === "restore";
const uri = restore ? env.RESTORE_URI : env.MONGODB_URI;

function database(value) {
  const name = new URL(value).pathname.slice(1);
  check(/^[a-zA-Z0-9_-]+$/.test(name) && !["admin","config","local"].includes(name), "Tên DB không hợp lệ");
  return name;
}

async function run() {
  check(["backup","restore"].includes(process.argv[2]) && uri && env.BACKUP_DIR, "Thiếu chế độ hoặc cấu hình");
  check(/^[0-9a-f]{64}$/i.test(env.BACKUP_KEY || "") && ![env.AUTH_SECRET, env.SMTP_ENCRYPTION_KEY].includes(env.BACKUP_KEY), "Thiếu khóa backup riêng");
  const dbName = database(uri);
  if (restore) check(/^khaosat_restore_[a-z0-9_-]+$/i.test(dbName) && (!env.MONGODB_URI || dbName !== database(env.MONGODB_URI)), "Chỉ khôi phục sang DB riêng");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "khaosat-"));
  const cfg = path.join(tmp, "tools.yml");
  const plain = path.join(tmp, "snapshot.gz");
  try {
    await client.connect();
    const db = client.db(dbName);
    const collections = await db.listCollections({}, { nameOnly: true }).toArray();
    if (restore) check(!collections.length, "DB đích phải trống");
    else check(collections.some(c => c.name === "users") && collections.some(c => c.name === "surveylinks"), "Sai DB khảo sát");
    const toolUri = new URL(uri);
    if (restore) {
      if (toolUri.username && !toolUri.searchParams.has("authSource")) toolUri.searchParams.set("authSource", dbName);
      toolUri.pathname = "/";
    }
    fs.writeFileSync(cfg, "uri: " + JSON.stringify(toolUri.href) + "\n", { mode: 0o600, flag: "wx" });
    async function tool(name, args) {
      const bin = env.MONGO_TOOLS_DIR ? path.join(env.MONGO_TOOLS_DIR, name + (process.platform === "win32" ? ".exe" : "")) : name;
      await new Promise((resolve, reject) => {
        const child = spawn(bin, ["--config=" + cfg, "--gzip", "--archive=" + plain, ...args], { windowsHide: true, stdio: "ignore" });
        child.on("error", reject);
        child.on("exit", code => code === 0 ? resolve() : reject(new Error(name + " failed " + code)));
      });
    }
    if (restore) {
      const file = process.argv[3];
      check(file && /^khaosat-[0-9T.Z-]+-[a-f0-9]{8}\.json$/.test(file), "Chọn manifest hợp lệ");
      const meta = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      check(/^[a-zA-Z0-9_-]+$/.test(meta.source) && meta.source !== dbName, "DB đích trùng nguồn");
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, hex(meta.iv));
      decipher.setAAD(Buffer.from(meta.source));
      decipher.setAuthTag(hex(meta.tag));
      await pipeline(fs.createReadStream(path.join(dir,file.replace(".json",".enc"))), decipher,
        fs.createWriteStream(plain, { mode: 0o600, flags: "wx" }));
      await tool("mongorestore", ["--stopOnError", "--nsInclude=" + meta.source + ".*",
        "--nsFrom=" + meta.source + ".*", "--nsTo=" + dbName + ".*"]);
      console.log(JSON.stringify({event:"restore.ok", target:dbName, collections:(await db.listCollections().toArray()).length}));
    } else {
      fs.mkdirSync(dir, { recursive:true, mode:0o700 });
      const name = "khaosat-" + new Date().toISOString().replaceAll(":","-") + "-" + crypto.randomBytes(4).toString("hex");
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv("aes-256-gcm",key,iv);
      cipher.setAAD(Buffer.from(dbName));
      await tool("mongodump", []);
      await pipeline(fs.createReadStream(plain), cipher, fs.createWriteStream(path.join(dir,name+".enc"), { mode:0o600, flags:"wx" }));
      const meta = { source:dbName, iv:iv.toString("hex"), tag:cipher.getAuthTag().toString("hex") };
      fs.writeFileSync(path.join(dir,name+".json"),JSON.stringify(meta),{ mode:0o600, flag:"wx" });
      console.log(JSON.stringify({event:"backup.ok",manifest:name+".json"}));
    }
  } finally {
    for (const f of [cfg,plain]) if (fs.existsSync(f)) fs.unlinkSync(f);
    fs.rmdirSync(tmp);
    await client.close();
  }
}
process.umask(0o077);
run().catch(error => {
  console.error(JSON.stringify({event:restore?"restore.failed":"backup.failed", code:error.code || "CHECK_CONFIGURATION_OR_TOOLS"}));
  process.exitCode = 1;
});
