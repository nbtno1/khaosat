import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { verifyPassword, signSessionToken } from "@/lib/auth";
import { throttle } from "@/lib/rate-limit";
import { SurveyResponse } from "@/models/SurveyResponse";
import { User } from "@/models/User";
import { UserAdminService } from "@/services/user-admin.service";
import { EmailService, decryptSecret, encryptSecret } from "@/services/email.service";
import { deliverBatch, consumeLink, requestReset } from "@/services/account-mail.service";
import { POST as forgot } from "@/app/api/auth/forgot-password/route";
import { POST as finish } from "@/app/api/auth/reset-password/route";
import { POST as resend } from "@/app/api/admin/users/[id]/reset-password/route";
import { GET as ready } from "@/app/api/health/route";
import { GET as live } from "@/app/api/health/live/route";

test("Vận hành tài khoản và thư trên DB kiểm thử", async t => {
  assert.match(process.env.MONGODB_URI || "", /^mongodb:\/\/127\.0\.0\.1:27018\/khaosat_admin_demo_20261123_tests$/);
  process.env.APP_PUBLIC_URL = "https://demo.example.invalid";
  process.env.AUTH_SECRET ||= randomBytes(32).toString("hex");
  process.env.SMTP_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  process.env.SMTP_HOST = "mail.example.invalid";
  process.env.SMTP_USER = "sender@example.invalid";
  process.env.SMTP_PASS = "placeholder";
  const username = "qa_" + randomBytes(6).toString("hex");
  const email = username + "@example.invalid";
  const password = randomBytes(14).toString("hex");
  let html = "", failures = 1;
  t.mock.method(EmailService, "sendRawSmtpMail", async (msg: { to: string; html: string }) => {
    if (msg.to !== email) return;
    if (failures-- > 0) throw new Error("SMTP test failure");
    html = msg.html;
  });
  // Exercise delayed startup after models have begun creating their collections.
  await new Promise(resolve => setTimeout(resolve, 50));
  await connectToDatabase();
  try {
    await Promise.all([User.init(), SurveyResponse.init()]);
    assert.deepEqual(await live().json(), { status: "UP" });
    assert.deepEqual(await (await ready()).json(), { status: "HEALTHY" });
    const ciphertext = encryptSecret(password);
    assert.notEqual(ciphertext, password);
    assert.equal(decryptSecret(ciphertext), password);
    const created = await UserAdminService.createUser({ username, email, fullName: "Thử nghiệm",
      organization: "Đơn vị", role: "LOCAL_COORDINATOR", assignedProvinceCodes: ["24"] });
    const id = String(created._id);
    assert.ok(created.pendingActivation && !created.accountAction && !("passwordHash" in created));
    const state = () => User.findById(id).select("+accountAction").orFail();
    const link = () => {
      assert.ok(html.includes("https://demo.example.invalid/dat-mat-khau#") && !html.includes(password));
      return html.match(/#([a-f0-9]{64})/)![1];
    };
    const request = (path: string, body: object, token?: string) => new NextRequest("https://demo.example.invalid" + path, {
      method: "POST", body: JSON.stringify(body), headers: token ? { authorization: "Bearer " + token } : {}
    });
    const adminRequest = async (name: string) => {
      const u = await User.findOne({ username: name }).orFail();
      const token = signSessionToken({ userId: String(u._id), role: u.role, fullName: u.fullName, email: u.email,
        organization: u.organization, username: u.username, assignedProvinceCodes: u.assignedProvinceCodes, sessionVersion: u.sessionVersion });
      return resend(request("/api/admin/users/" + id + "/reset-password", {}, token), { params: Promise.resolve({ id }) });
    };
    assert.equal((await adminRequest("demo_truong")).status, 403);
    assert.equal((await adminRequest("demo_cuc")).status, 200);
    await deliverBatch();
    const first = (await state()).accountAction!;
    assert.equal(first.attempts, 1);
    assert.ok(first.expires.getTime() - Date.now() > 23.9 * 3600000);
    assert.ok(!first.digest && first.next);
    await User.updateOne({ _id: id }, { $set: { "accountAction.next": new Date(0) } });
    await deliverBatch();
    const token = link();
    assert.notEqual((await state()).accountAction!.digest, token);
    assert.equal((await state()).emailDeliveryStatus, "SENT");
    const submit = () => finish(request("/api/auth/reset-password", { token, newPassword: password }));
    const results = await Promise.all([submit(), submit()]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
    const active = await state();
    assert.equal(active.pendingActivation, false);
    assert.equal(active.sessionVersion, 1);
    assert.ok(await verifyPassword(password, active.passwordHash));
    const ask = async (email: string) => (await forgot(request("/api/auth/forgot-password", { email }))).json();
    assert.deepEqual(await ask(email), await ask("unknown@example.invalid"));
    await deliverBatch();
    const reset = link();
    assert.ok(reset !== token);
    const ms = (await state()).accountAction!.expires.getTime() - Date.now();
    assert.ok(ms <= 900000 && ms > 840000);
    await requestReset(email);
    assert.equal(await consumeLink(reset, password), null);
    await deliverBatch();
    await User.updateOne({ _id: id }, { $set: { "accountAction.expires": new Date(0) } });
    assert.equal(await consumeLink(link(), password), null);
    await requestReset(email);
    await deliverBatch();
    assert.ok(await consumeLink(link(), password));
    assert.equal((await state()).sessionVersion, 2);
    assert.equal(await throttle("survey", username, 1, 900), null);
    assert.equal((await throttle("survey", username, 1, 900))?.status, 429);
    assert.equal(await throttle("login", username, 1, 900), null);
    assert.equal((await throttle("login", username, 1, 900))?.status, 429);
  } finally { await mongoose.disconnect(); }
});
