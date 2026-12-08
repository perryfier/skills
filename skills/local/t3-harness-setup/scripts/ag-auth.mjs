#!/usr/bin/env node
import { chmodSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";

const base = (process.env.T3CODE_URL ?? "http://127.0.0.1:3773").replace(/\/$/, "");
const [, , command, tokenFile, instanceId, flowFile, codeFile] = process.argv;

function usage() {
  console.error("Usage:");
  console.error("  node ag-auth.mjs start <token-file> <instance-id> <flow-file>");
  console.error("  node ag-auth.mjs respond <token-file> <instance-id> <flow-file> <code-file>");
  process.exitCode = 2;
}

async function getTicket(token) {
  const response = await fetch(`${base}/api/auth/websocket-ticket`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("ticket request failed");
  const body = await response.json();
  return body.ticket;
}

function connect(ticket) {
  const url = new URL(base);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  url.searchParams.set("wsTicket", ticket);
  url.searchParams.set("orchestrationProtocol", "2");
  return new WebSocket(url);
}

function request(id, tag, payload) {
  return { _tag: "Request", id, tag, payload, headers: [] };
}

function writeFlow(file, flow) {
  writeFileSync(file, JSON.stringify(flow, null, 2), { mode: 0o600 });
  chmodSync(file, 0o600);
}

async function start(ticket) {
  const ws = connect(ticket);
  return new Promise((resolve, reject) => {
    let finished = false;
    const timer = setTimeout(() => finish(new Error("authorization flow timed out")), 30000);
    const finish = (error, flow) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (error) reject(error); else resolve(flow);
    };
    ws.onopen = () => {
      ws.send(JSON.stringify(request("2", "provider.auth.start", { instanceId })));
      ws.send(JSON.stringify(request("3", "provider.auth.subscribe", { instanceId })));
    };
    ws.onmessage = (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (message._tag !== "Chunk") return;
      ws.send(JSON.stringify({ _tag: "Ack", requestId: message.requestId }));
      for (const value of message.values ?? []) {
        if (value?.instanceId !== instanceId) continue;
        if (value.phase === "waiting" && value.authorizationUrl) {
          finish(undefined, { flowId: value.flowId, interactionId: value.interaction?.id ?? value.flowId, authorizationUrl: value.authorizationUrl, expiresAt: value.expiresAt });
          return;
        }
        if (value.phase === "failed") { finish(new Error("authorization flow failed")); return; }
      }
    };
    ws.onerror = () => finish(new Error("T3 websocket failed"));
    ws.onclose = () => { if (!finished) finish(new Error("T3 websocket closed")); };
  });
}

async function respond(ticket, flow, code) {
  const ws = connect(ticket);
  return new Promise((resolve, reject) => {
    let finished = false;
    const timer = setTimeout(() => finish(new Error("sign-in response timed out")), 90000);
    const finish = (error, phase) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (error) reject(error); else resolve(phase);
    };
    ws.onopen = () => {
      ws.send(JSON.stringify(request("1", "provider.auth.respond", { instanceId, flowId: flow.flowId, interactionId: flow.interactionId ?? flow.flowId, response: { type: "credentials", values: { code } } })));
      ws.send(JSON.stringify(request("2", "provider.auth.subscribe", { instanceId })));
    };
    ws.onmessage = (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (message._tag === "Chunk") {
        ws.send(JSON.stringify({ _tag: "Ack", requestId: message.requestId }));
        for (const value of message.values ?? []) {
          if (value?.instanceId !== instanceId) continue;
          if (["succeeded", "failed", "cancelled"].includes(value.phase)) { finish(undefined, value.phase); return; }
        }
      }
      if (message._tag === "Exit" && message.requestId === "1" && message.exit?._tag === "Failure") finish(new Error("credential response failed"));
    };
    ws.onerror = () => finish(new Error("T3 websocket failed"));
    ws.onclose = () => { if (!finished) finish(new Error("T3 websocket closed")); };
  });
}

if (!command || !tokenFile || !instanceId || !flowFile || (command === "respond" && !codeFile)) {
  usage();
} else {
  try {
    const token = readFileSync(tokenFile, "utf8").trim();
    const ticket = await getTicket(token);
    if (command === "start") {
      const flow = await start(ticket);
      writeFlow(flowFile, flow);
      console.log("Authorization flow saved. Use its URL with request_secret, without printing it.");
    } else if (command === "respond") {
      const flow = JSON.parse(readFileSync(flowFile, "utf8"));
      const code = readFileSync(codeFile, "utf8").trim();
      unlinkSync(codeFile);
      const phase = await respond(ticket, flow, code);
      console.log(`Sign-in ${phase}.`);
      if (phase !== "succeeded") process.exitCode = 1;
    } else {
      usage();
    }
  } catch {
    console.error("T3 provider authentication failed.");
    process.exitCode = 1;
  }
}
