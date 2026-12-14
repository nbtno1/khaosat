
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const mode = process.argv[2] ?? "dev";
if (!["dev", "seed", "build", "start"].includes(mode)) {
  throw new Error("Chọn chế độ demo: seed, build, start hoặc dev.");
}
if (mode === "seed" && process.env.NODE_ENV === "production") {
  throw new Error("Seed demo chỉ dành cho môi trường phát triển.");
}

const runtime = path.join(root, "output", "admin-demo");
fs.mkdirSync(runtime, { recursive: true });
const secretFile = path.join(runtime, "auth-secret");
try {
  fs.writeFileSync(secretFile, crypto.randomBytes(48).toString("hex"), { mode: 0o600, flag: "wx" });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}

if (mode === "start") require("./build-report.cjs");
const productionBuild = mode === "build" || mode === "start";
const mailKeyFile = secretFile + ".smtp";
if (!fs.existsSync(mailKeyFile)) fs.writeFileSync(mailKeyFile, require("node:crypto").randomBytes(32).toString("hex"), { mode: 0o600 });
const env = {
  ...process.env,
  SMTP_USER: "", SMTP_PASS: "", SMTP_ENCRYPTION_KEY: fs.readFileSync(mailKeyFile, "utf8"),
  NODE_ENV: productionBuild ? "production" : "development",
  ADMIN_DEMO_LOCAL: "true",
  MONGODB_URI: "mongodb://127.0.0.1:27017/khaosat_admin_demo_20261123",
  AUTH_SECRET: fs.readFileSync(secretFile, "utf8"),
  AUTH_COOKIE_NAME: "khaosat_admin_demo_session",
  NEXT_PUBLIC_DEMO_MODE: "true",
  APP_PUBLIC_URL: "http://localhost:3001",
  NEXT_PUBLIC_APP_URL: "http://localhost:3001",
};
if (mode === "build") {
  env.NODE_OPTIONS = [env.NODE_OPTIONS, "--max-old-space-size=3072"].filter(Boolean).join(" ");
}

let args;
if (mode === "seed") {
  args = [require.resolve("tsx/cli"), "scripts/seed-admin-demo.ts"];
  console.log("Chuẩn bị dữ liệu minh họa trong DB riêng.");
} else {
  const next = require.resolve("next/dist/bin/next");
  args = mode === "build" ? [next, "build"] : [next, mode, "-H", "127.0.0.1", "-p", "3001"];
  console.log("Demo: http://localhost:3001/login · Dữ liệu minh họa, database riêng.");
}

const child = spawn(process.execPath, args, { cwd: root, env, stdio: "inherit", windowsHide: true });
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
if (mode === "dev" || mode === "start") {
  fs.writeFileSync(path.join(runtime, "process.json"), JSON.stringify({
    mode, pid: process.pid, childPid: child.pid, port: 3001,
  }));
}
child.on("error", () => {
  console.error("Không khởi chạy được tiến trình demo.");
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
