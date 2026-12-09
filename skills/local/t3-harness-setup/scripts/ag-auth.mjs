#!/usr/bin/env node
// Antigravity sign-in helper for T3 Code's private WebSocket protocol.
//
// Each ticket response and socket frame is checked against the contract that t3-facts.json
// records (the fact name appears in every drift message). A mismatch fails at once with a
// drift diagnostic instead of waiting out the flow timeout. Diagnostics never include the
// bearer token, the WebSocket ticket, the sign-in code, or the authorization URL.
import { chmodSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PROTOCOL = Object.freeze({
  ticketPath: "/api/auth/websocket-ticket",
  wsPath: "/ws",
  ticketParam: "wsTicket",
  protocolParam: "orchestrationProtocol",
  protocolVersion: 2,
  startTag: "provider.auth.start",
  subscribeTag: "provider.auth.subscribe",
  respondTag: "provider.auth.respond",
  credentialsType: "credentials",
  codeField: "code",
  phases: Object.freeze(["idle", "starting", "waiting", "verifying", "succeeded", "failed", "cancelled"]),
  terminalPhases: Object.freeze(["succeeded", "failed", "cancelled"]),
  serverFrameTags: Object.freeze(["Chunk", "Exit", "Pong"]),
  serverFaultTags: Object.freeze(["Defect", "ClientProtocolError"]),
});

export const START_TIMEOUT_MS = 30000;
export const RESPOND_TIMEOUT_MS = 90000;

const FACT = Object.freeze({
  ticket: "t3.auth.websocketTicket",
  orchestration: "t3.ws.orchestrationProtocol",
  frames: "t3.ws.rpc.frames",
  methods: "t3.ws.providerAuth.methods",
  states: "t3.ws.providerAuth.states",
});

const DEFAULT_BASE = "http://127.0.0.1:3773";
const SAFE_LABEL = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/;
const HTTP_URL = /^https?:\/\//i;

export class AgAuthError extends Error {
  constructor(message) {
    super(message);
    this.name = "AgAuthError";
  }
}

export class ProtocolDriftError extends AgAuthError {
  constructor(detail, fact) {
    super(`protocol drift: ${detail}; re-verify ${fact} in t3-facts.json against the installed T3 build`);
    this.name = "ProtocolDriftError";
  }
}

function drift(detail, fact) {
  return new ProtocolDriftError(detail, fact);
}

// Tags and ids come from the wire. Print them only when they look like identifiers, so a
// malformed frame cannot echo arbitrary text (or a secret) into the terminal.
function safeLabel(value) {
  return typeof value === "string" && SAFE_LABEL.test(value) ? value : "<unprintable>";
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasId(frame) {
  return frame.requestId !== undefined && frame.requestId !== null;
}

function formatDuration(ms) {
  return ms >= 1000 ? `${ms / 1000}s` : `${ms}ms`;
}

function originOf(base) {
  try {
    return new URL(base).origin;
  } catch {
    return "the configured T3 URL";
  }
}

export function websocketUrl(base, ticket) {
  const url = new URL(base);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = PROTOCOL.wsPath;
  url.searchParams.set(PROTOCOL.ticketParam, ticket);
  url.searchParams.set(PROTOCOL.protocolParam, String(PROTOCOL.protocolVersion));
  return url;
}

export function parseTicketBody(text) {
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw drift("the ticket response is not JSON", FACT.ticket);
  }
  if (!isPlainObject(body) || typeof body.ticket !== "string" || !body.ticket.trim()) {
    throw drift('the ticket response has no non-empty "ticket" string', FACT.ticket);
  }
  return body.ticket;
}

export async function requestTicket({ base = DEFAULT_BASE, token, fetchImpl = globalThis.fetch }) {
  let response;
  try {
    response = await fetchImpl(`${base.replace(/\/+$/, "")}${PROTOCOL.ticketPath}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new AgAuthError(`could not reach T3 at ${originOf(base)}; check that the server is running and T3CODE_URL is right`);
  }
  if (response.status === 401 || response.status === 403) {
    throw new AgAuthError(
      `the token was rejected by ${PROTOCOL.ticketPath} (HTTP ${response.status}); issue a fresh session token with providers:manage and orchestration:read`,
    );
  }
  if (!response.ok) {
    if (response.status >= 500) {
      throw new AgAuthError(`${PROTOCOL.ticketPath} returned HTTP ${response.status}; the T3 server may be unhealthy, so retry`);
    }
    throw drift(`POST ${PROTOCOL.ticketPath} returned HTTP ${response.status}, expected 2xx`, FACT.ticket);
  }
  return parseTicketBody(await response.text());
}

function parseFrame(data) {
  let frame;
  try {
    frame = JSON.parse(String(data));
  } catch {
    throw drift("a WebSocket frame is not JSON", FACT.frames);
  }
  if (!isPlainObject(frame) || typeof frame._tag !== "string") {
    throw drift("a WebSocket frame has no string _tag", FACT.frames);
  }
  return frame;
}

function closeCode(event) {
  return Number.isInteger(event?.code) ? event.code : "unknown";
}

function timeoutMessage(label, timeoutMs, seen) {
  const waited = `${label} timed out after ${formatDuration(timeoutMs)}`;
  return seen.lastPhase
    ? `${waited}; the last phase for this instance was "${seen.lastPhase}"`
    : `${waited}; no provider.auth state arrived for this instance. Check the instance ID, or T3 may have changed the subscribe contract (${FACT.methods})`;
}

// Runs one WebSocket exchange: sends the requests, acknowledges Chunks, and settles on the
// first outcome that onValue returns (as { value }). Any protocol mismatch rejects at once.
function runFlowSocket({ url, createSocket, timeoutMs, label, instanceId, subscribeId, requests, onValue }) {
  return new Promise((resolve, reject) => {
    const seen = { lastPhase: null };
    let socket;
    let timer;
    let settled = false;

    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket?.close();
      } catch {}
      if (error) reject(error);
      else resolve(value);
    };

    const handleChunk = (frame) => {
      if (!hasId(frame) || !Array.isArray(frame.values)) {
        throw drift("a Chunk frame has no requestId or values array", FACT.frames);
      }
      const id = String(frame.requestId);
      if (id !== subscribeId) {
        throw drift(
          `a Chunk frame answered requestId ${safeLabel(id)}, but only ${PROTOCOL.subscribeTag} (requestId ${subscribeId}) streams state`,
          FACT.frames,
        );
      }
      socket.send(JSON.stringify({ _tag: "Ack", requestId: frame.requestId }));
      for (const value of frame.values) {
        if (!isPlainObject(value)) throw drift("a Chunk value is not an object", FACT.states);
        if (typeof value.instanceId !== "string" || !value.instanceId) {
          throw drift("a provider.auth state has no instanceId", FACT.states);
        }
        if (value.instanceId !== instanceId) continue;
        const outcome = onValue(value, seen);
        if (outcome) return outcome;
      }
      return undefined;
    };

    const handleExit = (frame) => {
      if (!hasId(frame) || !isPlainObject(frame.exit)) {
        throw drift("an Exit frame has no requestId or exit object", FACT.frames);
      }
      const id = String(frame.requestId);
      const request = requests.find((candidate) => candidate.id === id);
      if (!request) throw drift(`an Exit frame answered unexpected requestId ${safeLabel(id)}`, FACT.frames);
      if (frame.exit._tag === "Failure") throw new AgAuthError(request.failure);
      if (frame.exit._tag !== "Success") {
        throw drift(`an Exit frame has exit tag ${safeLabel(frame.exit._tag)}, expected Success or Failure`, FACT.frames);
      }
      if (id === subscribeId) throw new AgAuthError(`${PROTOCOL.subscribeTag} ended before the ${label} finished`);
      // A request that completed has moved the instance on, so later terminal states are this flow's.
      seen.flowActive = true;
      return undefined;
    };

    const handleFrame = (frame) => {
      switch (frame._tag) {
        case "Chunk":
          return handleChunk(frame);
        case "Exit":
          return handleExit(frame);
        case "Pong":
          // Unsolicited server heartbeat; the RPC client counts it as liveness only.
          return undefined;
        case "Defect":
          throw new AgAuthError("T3 reported a defect on the sign-in socket; check the T3 server log");
        case "ClientProtocolError":
          throw drift("T3 rejected a client frame as a protocol error", FACT.frames);
        default:
          throw drift(
            `unexpected WebSocket frame _tag ${safeLabel(frame._tag)}, expected Chunk, Exit, or Pong`,
            FACT.frames,
          );
      }
    };

    try {
      socket = createSocket(url.toString());
    } catch (error) {
      finish(error instanceof AgAuthError ? error : new AgAuthError(`could not open the T3 WebSocket for the ${label}`));
      return;
    }

    timer = setTimeout(() => finish(new AgAuthError(timeoutMessage(label, timeoutMs, seen))), timeoutMs);

    socket.onopen = () => {
      try {
        for (const request of requests) {
          socket.send(JSON.stringify({ _tag: "Request", id: request.id, tag: request.tag, payload: request.payload, headers: [] }));
        }
      } catch {
        finish(new AgAuthError(`could not send the ${label} requests over the T3 WebSocket`));
      }
    };

    socket.onmessage = (event) => {
      if (settled) return;
      let outcome;
      try {
        outcome = handleFrame(parseFrame(event.data));
      } catch (error) {
        finish(error);
        return;
      }
      if (outcome) finish(undefined, outcome.value);
    };

    socket.onerror = () =>
      finish(
        new AgAuthError(
          `T3 WebSocket failed before the ${label} finished; the upgrade may have been refused (expired ticket, or T3 not on orchestration protocol ${PROTOCOL.protocolVersion}: re-verify ${FACT.orchestration} in t3-facts.json)`,
        ),
      );

    socket.onclose = (event) =>
      finish(new AgAuthError(`T3 WebSocket closed (code ${closeCode(event)}) before the ${label} finished`));
  });
}

function knownPhase(value, seen) {
  if (typeof value.phase !== "string") throw drift("a provider.auth state has no phase", FACT.states);
  if (!PROTOCOL.phases.includes(value.phase)) {
    throw drift(`a provider.auth state reported unknown phase ${safeLabel(value.phase)}`, FACT.states);
  }
  seen.lastPhase = value.phase;
  return value.phase;
}

export function startFlow({ base = DEFAULT_BASE, ticket, instanceId, createSocket = defaultSocket, timeoutMs = START_TIMEOUT_MS }) {
  return runFlowSocket({
    url: websocketUrl(base, ticket),
    createSocket,
    timeoutMs,
    label: "authorization flow",
    instanceId,
    subscribeId: "3",
    requests: [
      {
        id: "2",
        tag: PROTOCOL.startTag,
        payload: { instanceId },
        failure: `T3 rejected ${PROTOCOL.startTag} (Exit failure). Check the instance ID and that the token has providers:manage`,
      },
      {
        id: "3",
        tag: PROTOCOL.subscribeTag,
        payload: { instanceId },
        failure: `T3 rejected ${PROTOCOL.subscribeTag} (Exit failure)`,
      },
    ],
    onValue(value, seen) {
      const phase = knownPhase(value, seen);
      // subscribe can replay the previous flow's terminal state before start moves the
      // instance on, so a terminal phase only counts once a non-terminal state or start's
      // successful Exit shows the instance has moved on.
      if (!PROTOCOL.terminalPhases.includes(phase)) seen.flowActive = true;
      if (PROTOCOL.terminalPhases.includes(phase) && !seen.flowActive) return undefined;
      if (phase === "waiting") {
        const { flowId, authorizationUrl, interaction } = value;
        if (typeof flowId !== "string" || !flowId) {
          throw drift(`${PROTOCOL.subscribeTag} reported phase "waiting" without a flowId`, FACT.states);
        }
        if (typeof authorizationUrl !== "string" || !HTTP_URL.test(authorizationUrl)) {
          throw drift(`${PROTOCOL.subscribeTag} reported phase "waiting" without an http(s) authorizationUrl`, FACT.states);
        }
        const interactionId = typeof interaction?.id === "string" && interaction.id ? interaction.id : flowId;
        return { value: { flowId, interactionId, authorizationUrl, expiresAt: value.expiresAt ?? null } };
      }
      if (phase === "failed") throw new AgAuthError("authorization flow failed; start a fresh flow");
      if (phase === "cancelled") throw new AgAuthError("authorization flow was cancelled; start a fresh flow");
      if (phase === "succeeded") {
        throw new AgAuthError(`${PROTOCOL.startTag} reported "succeeded" before any sign-in step, so there is no code to respond to`);
      }
      return undefined;
    },
  });
}

export function respondFlow({ base = DEFAULT_BASE, ticket, instanceId, flow, code, createSocket = defaultSocket, timeoutMs = RESPOND_TIMEOUT_MS }) {
  return runFlowSocket({
    url: websocketUrl(base, ticket),
    createSocket,
    timeoutMs,
    label: "sign-in response",
    instanceId,
    subscribeId: "2",
    requests: [
      {
        id: "1",
        tag: PROTOCOL.respondTag,
        payload: {
          instanceId,
          flowId: flow.flowId,
          interactionId: flow.interactionId ?? flow.flowId,
          response: { type: PROTOCOL.credentialsType, values: { [PROTOCOL.codeField]: code } },
        },
        failure: `T3 rejected the sign-in response (Exit failure). The code may be wrong or expired; start a fresh flow`,
      },
      {
        id: "2",
        tag: PROTOCOL.subscribeTag,
        payload: { instanceId },
        failure: `T3 rejected ${PROTOCOL.subscribeTag} (Exit failure)`,
      },
    ],
    onValue(value, seen) {
      const phase = knownPhase(value, seen);
      return PROTOCOL.terminalPhases.includes(phase) ? { value: phase } : undefined;
    },
  });
}

export function readFlow(text) {
  let flow;
  try {
    flow = JSON.parse(text);
  } catch {
    throw new AgAuthError("the flow file is not valid JSON; run start again");
  }
  if (!isPlainObject(flow) || typeof flow.flowId !== "string" || !flow.flowId) {
    throw new AgAuthError("the flow file has no flowId; run start again");
  }
  return flow;
}

export function writeFlow(file, flow) {
  try {
    writeFileSync(file, JSON.stringify(flow, null, 2), { mode: 0o600 });
    chmodSync(file, 0o600);
  } catch {
    throw new AgAuthError("the flow file could not be written; check the directory and its permissions");
  }
}

function readText(file, what) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    throw new AgAuthError(`the ${what} could not be read`);
  }
}

function defaultSocket(url) {
  if (typeof globalThis.WebSocket !== "function") {
    throw new AgAuthError("WebSocket is not available in this Node.js runtime; use Node 22 or newer");
  }
  return new globalThis.WebSocket(url);
}

function describeFailure(failure) {
  if (failure instanceof AgAuthError) return failure.message;
  return `unexpected ${safeLabel(failure?.name)} while talking to T3; run it again, and report it if it repeats`;
}

const USAGE = [
  "Usage:",
  "  node ag-auth.mjs start <token-file> <instance-id> <flow-file>",
  "  node ag-auth.mjs respond <token-file> <instance-id> <flow-file> <code-file>",
].join("\n");

// Returns the process exit code. Dependencies are injectable so tests can drive the whole flow.
export async function runCli(argv, {
  env = process.env,
  fetchImpl = globalThis.fetch,
  createSocket = defaultSocket,
  timeouts = {},
  log = console.log,
  error = console.error,
} = {}) {
  const [command, tokenFile, instanceId, flowFile, codeFile] = argv;
  if (!["start", "respond"].includes(command) || !tokenFile || !instanceId || !flowFile || (command === "respond" && !codeFile)) {
    error(USAGE);
    return 2;
  }
  const base = (env.T3CODE_URL ?? DEFAULT_BASE).replace(/\/$/, "");

  try {
    if (typeof fetchImpl !== "function") {
      throw new AgAuthError("fetch is not available in this Node.js runtime; use Node 22 or newer");
    }
    if (command === "start") {
      const token = readText(tokenFile, "token file").trim();
      if (!token) throw new AgAuthError("the token file is empty");
      const ticket = await requestTicket({ base, token, fetchImpl });
      const flow = await startFlow({ base, ticket, instanceId, createSocket, timeoutMs: timeouts.start });
      writeFlow(flowFile, flow);
      log("Authorization flow saved. Use its URL with request_secret, without printing it.");
      return 0;
    }

    const flow = readFlow(readText(flowFile, "flow file"));
    const token = readText(tokenFile, "token file").trim();
    if (!token) throw new AgAuthError("the token file is empty");
    const ticket = await requestTicket({ base, token, fetchImpl });
    const code = readText(codeFile, "code file");
    try {
      unlinkSync(codeFile);
    } catch {
      throw new AgAuthError("the code file could not be removed; delete it by hand, then start a fresh flow");
    }
    if (!code.trim()) throw new AgAuthError("the code file is empty; request the code again");
    const phase = await respondFlow({
      base,
      ticket,
      instanceId,
      flow,
      code: code.trim(),
      createSocket,
      timeoutMs: timeouts.respond,
    });
    log(`Sign-in ${phase}.`);
    return phase === "succeeded" ? 0 : 1;
  } catch (failure) {
    error(`T3 provider authentication failed: ${describeFailure(failure)}`);
    return 1;
  }
}

export function isMainModule(argv1, moduleUrl = import.meta.url) {
  if (!argv1) return false;
  // Node resolves symlinks in import.meta.url but not in argv[1], and link-skills.sh installs
  // this skill through a symlink, so compare real paths.
  try {
    return realpathSync(path.resolve(argv1)) === realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}

if (isMainModule(process.argv[1])) {
  process.exitCode = await runCli(process.argv.slice(2));
}
