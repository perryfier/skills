import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { symlinkSync } from "node:fs";
import { afterEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  AgAuthError,
  PROTOCOL,
  isMainModule,
  ProtocolDriftError,
  parseTicketBody,
  readFlow,
  requestTicket,
  respondFlow,
  runCli,
  startFlow,
  websocketUrl,
  writeFlow,
} from "./ag-auth.mjs";
import { loadT3Facts } from "./t3-facts.mjs";

const BASE = "http://127.0.0.1:3773";
const INSTANCE = "antigravity-test";
const TOKEN = "token-SECRET-4f2a";
const TICKET = "ticket-SECRET-9b1c";
const CODE = "code-SECRET-7d3e";
const AUTH_URL = "https://auth.example.invalid/authorize?state=SECRET-state-5e6f";
const FLOW_ID = "flow-test-1";
const INTERACTION_ID = "interaction-test-1";
const SECRETS = [TOKEN, TICKET, CODE, "SECRET-state-5e6f"];
const TICKET_BODY = { ticket: TICKET, expiresAt: "2026-12-09T00:01:00.000Z" };

const dirs = [];
function tempDir() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "ag-auth-test-"));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function assertNoSecrets(text) {
  for (const secret of SECRETS) assert.equal(text.includes(secret), false, "output leaked a secret");
}

class FakeSocket {
  constructor(url) {
    this.url = url;
    this.sent = [];
    this.closed = false;
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
  }
  send(data) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.closed = true;
  }
  open() {
    this.onopen?.({});
  }
  emit(frame) {
    this.onmessage?.({ data: typeof frame === "string" ? frame : JSON.stringify(frame) });
  }
  fail() {
    this.onerror?.({});
  }
  hangUp(code) {
    this.onclose?.({ code });
  }
}

function socketHarness() {
  const sockets = [];
  const createSocket = (url) => {
    const socket = new FakeSocket(url);
    sockets.push(socket);
    return socket;
  };
  return { sockets, createSocket };
}

async function nextSocket(harness) {
  for (let i = 0; i < 100 && harness.sockets.length === 0; i++) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.equal(harness.sockets.length, 1, "expected exactly one WebSocket");
  return harness.sockets[0];
}

function fakeFetch(outcome) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (outcome instanceof Error) throw outcome;
    return outcome;
  };
  return Object.assign(fetchImpl, { calls });
}

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

const chunk = (requestId, values) => ({ _tag: "Chunk", requestId, values });
const exitFrame = (requestId, tag, value = {}) =>
  tag === "Success"
    ? { _tag: "Exit", requestId, exit: { _tag: "Success", value } }
    : { _tag: "Exit", requestId, exit: { _tag: "Failure", cause: [{ _tag: "Fail" }] } };

function providerState(overrides = {}) {
  return {
    instanceId: INSTANCE,
    phase: "starting",
    flowId: null,
    authorizationUrl: null,
    expiresAt: null,
    message: null,
    interaction: null,
    ...overrides,
  };
}

function waitingState(overrides = {}) {
  return providerState({
    phase: "waiting",
    flowId: FLOW_ID,
    authorizationUrl: AUTH_URL,
    expiresAt: "2026-12-09T00:05:00.000Z",
    interaction: { type: "browser", id: INTERACTION_ID, url: AUTH_URL, requiresConsent: false },
    ...overrides,
  });
}

function startOn(harness, options = {}) {
  return startFlow({ base: BASE, ticket: TICKET, instanceId: INSTANCE, createSocket: harness.createSocket, timeoutMs: 2000, ...options });
}

function respondOn(harness, options = {}) {
  return respondFlow({
    base: BASE,
    ticket: TICKET,
    instanceId: INSTANCE,
    flow: { flowId: FLOW_ID, interactionId: INTERACTION_ID, authorizationUrl: AUTH_URL, expiresAt: null },
    code: CODE,
    createSocket: harness.createSocket,
    timeoutMs: 2000,
    ...options,
  });
}

test("websocketUrl puts the ticket and orchestration protocol version on /ws", () => {
  const url = websocketUrl(BASE, TICKET);
  assert.equal(url.protocol, "ws:");
  assert.equal(url.pathname, "/ws");
  assert.equal(url.searchParams.get("wsTicket"), TICKET);
  assert.equal(url.searchParams.get("orchestrationProtocol"), "2");
  assert.equal(websocketUrl("https://t3.example.invalid/", TICKET).protocol, "wss:");
});

test("PROTOCOL constants match the contract recorded in t3-facts.json", () => {
  const facts = loadT3Facts().facts;
  const ticket = facts["t3.auth.websocketTicket"].value;
  assert.equal(ticket.path, PROTOCOL.ticketPath);
  assert.deepEqual(ticket.responseFields, ["ticket", "expiresAt"]);

  const orchestration = facts["t3.ws.orchestrationProtocol"].value;
  assert.equal(orchestration.path, PROTOCOL.wsPath);
  assert.equal(orchestration.ticketParam, PROTOCOL.ticketParam);
  assert.equal(orchestration.protocolParam, PROTOCOL.protocolParam);
  assert.equal(orchestration.protocolVersion, PROTOCOL.protocolVersion);

  const methods = facts["t3.ws.providerAuth.methods"].value;
  assert.deepEqual([methods.start, methods.subscribe, methods.respond], [PROTOCOL.startTag, PROTOCOL.subscribeTag, PROTOCOL.respondTag]);
  assert.equal(methods.credentialsType, PROTOCOL.credentialsType);
  assert.equal(facts["t3.ws.providerAuth.antigravity.codeField"].value.field, PROTOCOL.codeField);

  const states = facts["t3.ws.providerAuth.states"].value;
  assert.deepEqual(states.phases, [...PROTOCOL.phases]);
  assert.deepEqual(states.terminalPhases, [...PROTOCOL.terminalPhases]);

  const frames = facts["t3.ws.rpc.frames"].value;
  assert.deepEqual(frames.serverSends, [...PROTOCOL.serverFrameTags]);
  assert.deepEqual(frames.serverFaults, [...PROTOCOL.serverFaultTags]);
});

test("parseTicketBody accepts a ticket and rejects drifted bodies without echoing them", () => {
  assert.equal(parseTicketBody(JSON.stringify(TICKET_BODY)), TICKET);
  const drifted = [
    ["not JSON", `<html>${TOKEN}</html>`, /not JSON/],
    ["no ticket field", JSON.stringify({ token: TICKET }), /no non-empty "ticket" string/],
    ["blank ticket", JSON.stringify({ ticket: "   " }), /no non-empty "ticket" string/],
    ["array body", JSON.stringify([TICKET]), /no non-empty "ticket" string/],
  ];
  for (const [label, body, pattern] of drifted) {
    assert.throws(
      () => parseTicketBody(body),
      (error) => {
        assert.ok(error instanceof ProtocolDriftError, `${label} should be reported as drift`);
        assert.match(error.message, pattern);
        assert.match(error.message, /t3\.auth\.websocketTicket/);
        assertNoSecrets(error.message);
        return true;
      },
      label,
    );
  }
});

test("requestTicket posts the bearer token and returns the ticket", async () => {
  const fetchImpl = fakeFetch(response(200, TICKET_BODY));
  assert.equal(await requestTicket({ base: BASE, token: TOKEN, fetchImpl }), TICKET);
  const [call] = fetchImpl.calls;
  assert.equal(call.url, `${BASE}/api/auth/websocket-ticket`);
  assert.equal(call.init.method, "POST");
  assert.equal(call.init.headers.Authorization, `Bearer ${TOKEN}`);
});

test("requestTicket fails fast with drift when the ticket endpoint moves or its body loses the ticket", async () => {
  await assert.rejects(requestTicket({ base: BASE, token: TOKEN, fetchImpl: fakeFetch(response(404, "Not Found")) }), (error) => {
    assert.ok(error instanceof ProtocolDriftError);
    assert.match(error.message, /HTTP 404, expected 2xx/);
    assert.match(error.message, /t3\.auth\.websocketTicket/);
    assertNoSecrets(error.message);
    return true;
  });
  await assert.rejects(requestTicket({ base: BASE, token: TOKEN, fetchImpl: fakeFetch(response(200, { expiresAt: "x" })) }), (error) => {
    assert.ok(error instanceof ProtocolDriftError);
    assert.match(error.message, /no non-empty "ticket" string/);
    return true;
  });
});

test("requestTicket reports a rejected token and a server error as access problems, not drift", async () => {
  await assert.rejects(requestTicket({ base: BASE, token: TOKEN, fetchImpl: fakeFetch(response(401, "")) }), (error) => {
    assert.equal(error instanceof ProtocolDriftError, false);
    assert.ok(error instanceof AgAuthError);
    assert.match(error.message, /token was rejected.*HTTP 401/);
    assert.match(error.message, /providers:manage/);
    return true;
  });
  await assert.rejects(requestTicket({ base: BASE, token: TOKEN, fetchImpl: fakeFetch(response(500, "")) }), (error) => {
    assert.equal(error instanceof ProtocolDriftError, false);
    assert.match(error.message, /HTTP 500/);
    return true;
  });
});

test("requestTicket names only the server origin when the network fails, never the token", async () => {
  await assert.rejects(requestTicket({ base: BASE, token: TOKEN, fetchImpl: fakeFetch(new Error(`connect ECONNREFUSED ${TOKEN}`)) }), (error) => {
    assert.ok(error instanceof AgAuthError);
    assert.match(error.message, /could not reach T3 at http:\/\/127\.0\.0\.1:3773/);
    assertNoSecrets(error.message);
    return true;
  });
});

test("startFlow sends start then subscribe, acknowledges chunks, and returns the waiting flow", async () => {
  const harness = socketHarness();
  const pending = startOn(harness);
  const socket = harness.sockets[0];
  assert.equal(socket.url, `ws://127.0.0.1:3773/ws?wsTicket=${TICKET}&orchestrationProtocol=2`);

  socket.open();
  assert.deepEqual(socket.sent, [
    { _tag: "Request", id: "2", tag: "provider.auth.start", payload: { instanceId: INSTANCE }, headers: [] },
    { _tag: "Request", id: "3", tag: "provider.auth.subscribe", payload: { instanceId: INSTANCE }, headers: [] },
  ]);

  socket.emit(chunk("3", [waitingState({ instanceId: "some-other-instance" }), providerState()]));
  socket.emit({ _tag: "Pong" });
  socket.emit(chunk("3", [waitingState()]));

  assert.deepEqual(await pending, {
    flowId: FLOW_ID,
    interactionId: INTERACTION_ID,
    authorizationUrl: AUTH_URL,
    expiresAt: "2026-12-09T00:05:00.000Z",
  });
  assert.equal(socket.closed, true);
  assert.deepEqual(
    socket.sent.filter((frame) => frame._tag === "Ack").map((frame) => frame.requestId),
    ["3", "3"],
  );
});

test("startFlow and respondFlow default to the runtime WebSocket, and say so when there is none", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "WebSocket");
  const constructed = [];
  class RuntimeSocket extends FakeSocket {
    constructor(url) {
      super(url);
      constructed.push(this);
    }
  }
  try {
    Object.defineProperty(globalThis, "WebSocket", { value: RuntimeSocket, configurable: true, writable: true });
    const pending = startFlow({ base: BASE, ticket: TICKET, instanceId: INSTANCE, timeoutMs: 5000 });
    assert.equal(constructed.length, 1, "startFlow should open the runtime WebSocket");
    constructed[0].open();
    constructed[0].emit(chunk("3", [waitingState()]));
    assert.equal((await pending).flowId, FLOW_ID);

    const responding = respondFlow({
      base: BASE,
      ticket: TICKET,
      instanceId: INSTANCE,
      flow: { flowId: FLOW_ID },
      code: CODE,
      timeoutMs: 5000,
    });
    assert.equal(constructed.length, 2, "respondFlow should open the runtime WebSocket");
    constructed[1].open();
    constructed[1].emit(chunk("2", [providerState({ phase: "succeeded" })]));
    assert.equal(await responding, "succeeded");

    Object.defineProperty(globalThis, "WebSocket", { value: undefined, configurable: true, writable: true });
    await assert.rejects(
      startFlow({ base: BASE, ticket: TICKET, instanceId: INSTANCE, timeoutMs: 5000 }),
      /WebSocket is not available in this Node\.js runtime; use Node 22 or newer/,
    );
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "WebSocket", descriptor);
    else delete globalThis.WebSocket;
  }
});

test("startFlow uses the flow ID as the interaction ID when the interaction carries none", async () => {
  const harness = socketHarness();
  const pending = startOn(harness);
  harness.sockets[0].open();
  harness.sockets[0].emit(chunk("3", [waitingState({ interaction: null })]));
  assert.equal((await pending).interactionId, FLOW_ID);
});

test("startFlow fails at once when T3 rejects provider.auth.start", async () => {
  const harness = socketHarness();
  const started = Date.now();
  const pending = startOn(harness, { timeoutMs: 5000 });
  const socket = harness.sockets[0];
  socket.open();
  socket.emit(exitFrame("2", "Failure"));
  await assert.rejects(pending, (error) => {
    assert.ok(error instanceof AgAuthError);
    assert.equal(error instanceof ProtocolDriftError, false);
    assert.match(error.message, /T3 rejected provider\.auth\.start/);
    return true;
  });
  assert.ok(Date.now() - started < 2000, "should not wait for the flow timeout");
  assert.equal(socket.closed, true);
});

test("startFlow fails at once when T3 rejects provider.auth.subscribe", async () => {
  const harness = socketHarness();
  const pending = startOn(harness, { timeoutMs: 5000 });
  harness.sockets[0].open();
  harness.sockets[0].emit(exitFrame("3", "Failure"));
  await assert.rejects(pending, /T3 rejected provider\.auth\.subscribe/);
});

test("startFlow reports drift at once for an unexpected frame tag, with the tag name and the fact to re-verify", async () => {
  const harness = socketHarness();
  const started = Date.now();
  const pending = startOn(harness, { timeoutMs: 5000 });
  harness.sockets[0].open();
  harness.sockets[0].emit({ _tag: "Frobnicate", requestId: "3" });
  await assert.rejects(pending, (error) => {
    assert.ok(error instanceof ProtocolDriftError);
    assert.match(error.message, /unexpected WebSocket frame _tag Frobnicate/);
    assert.match(error.message, /t3\.ws\.rpc\.frames/);
    return true;
  });
  assert.ok(Date.now() - started < 2000, "drift should fail fast, not wait out the timeout");
});

test("startFlow reports drift for a non-JSON frame or a frame without a _tag, without echoing its text", async () => {
  const cases = [
    [`not json ${TOKEN}`, /a WebSocket frame is not JSON/],
    [{ requestId: "3", values: [{ leaked: TICKET }] }, /a WebSocket frame has no string _tag/],
  ];
  for (const [frame, pattern] of cases) {
    const harness = socketHarness();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    harness.sockets[0].emit(frame);
    await assert.rejects(pending, (error) => {
      assert.ok(error instanceof ProtocolDriftError);
      assert.match(error.message, pattern);
      assert.match(error.message, /t3\.ws\.rpc\.frames/);
      assertNoSecrets(error.message);
      return true;
    });
  }
});

test("startFlow reports drift for a Chunk without values, for a Chunk on the wrong request, and for a non-object value", async () => {
  const cases = [
    [{ _tag: "Chunk", requestId: "3" }, /no requestId or values array/],
    [chunk("2", [waitingState()]), /only provider\.auth\.subscribe \(requestId 3\) streams state/],
    [chunk("3", ["not-an-object"]), /Chunk value is not an object/],
  ];
  for (const [frame, pattern] of cases) {
    const harness = socketHarness();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    harness.sockets[0].emit(frame);
    await assert.rejects(pending, (error) => {
      assert.ok(error instanceof ProtocolDriftError, `expected drift for ${JSON.stringify(frame)}`);
      assert.match(error.message, pattern);
      return true;
    });
  }
});

test("startFlow reports drift when a waiting state lacks an authorizationUrl, a flowId, or an http(s) URL", async () => {
  const cases = [
    [waitingState({ authorizationUrl: null }), /without an http\(s\) authorizationUrl/],
    [waitingState({ flowId: null }), /without a flowId/],
    [waitingState({ authorizationUrl: "javascript:void(0)" }), /without an http\(s\) authorizationUrl/],
  ];
  for (const [state, pattern] of cases) {
    const harness = socketHarness();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    harness.sockets[0].emit(chunk("3", [state]));
    await assert.rejects(pending, (error) => {
      assert.ok(error instanceof ProtocolDriftError);
      assert.match(error.message, pattern);
      assert.match(error.message, /t3\.ws\.providerAuth\.states/);
      assert.equal(error.message.includes("javascript:"), false);
      return true;
    });
  }
});

test("startFlow reports drift for a missing or unknown phase on this instance", async () => {
  const cases = [
    [providerState({ phase: undefined }), /no phase/],
    [providerState({ phase: "paused" }), /unknown phase paused/],
  ];
  for (const [state, pattern] of cases) {
    const harness = socketHarness();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    harness.sockets[0].emit(chunk("3", [state]));
    await assert.rejects(pending, (error) => {
      assert.ok(error instanceof ProtocolDriftError);
      assert.match(error.message, pattern);
      return true;
    });
  }
});

test("startFlow explains failed, cancelled, and already-succeeded flows instead of waiting", async () => {
  const cases = [
    ["failed", /authorization flow failed; start a fresh flow/],
    ["cancelled", /authorization flow was cancelled/],
    ["succeeded", /reported "succeeded" before any sign-in step/],
  ];
  for (const [phase, pattern] of cases) {
    const harness = socketHarness();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    harness.sockets[0].emit(chunk("3", [providerState({ phase: "starting" }), providerState({ phase })]));
    await assert.rejects(pending, (error) => {
      assert.ok(error instanceof AgAuthError);
      assert.equal(error instanceof ProtocolDriftError, false);
      assert.match(error.message, pattern);
      return true;
    });
  }
});

test("startFlow reports a closed or failed socket with its close code", async () => {
  const closed = socketHarness();
  const closedPending = startOn(closed);
  closed.sockets[0].open();
  closed.sockets[0].hangUp(1011);
  await assert.rejects(closedPending, /T3 WebSocket closed \(code 1011\) before the authorization flow finished/);

  const unknownClose = socketHarness();
  const unknownPending = startOn(unknownClose);
  unknownClose.sockets[0].open();
  unknownClose.sockets[0].hangUp(undefined);
  await assert.rejects(unknownPending, /closed \(code unknown\)/);

  const errored = socketHarness();
  const erroredPending = startOn(errored);
  errored.sockets[0].open();
  errored.sockets[0].fail();
  await assert.rejects(erroredPending, (error) => {
    assert.match(error.message, /T3 WebSocket failed before the authorization flow finished/);
    assert.match(error.message, /orchestration protocol 2/);
    return true;
  });
});

test("startFlow times out with the last phase seen, or says that no state arrived", async () => {
  const silent = socketHarness();
  await assert.rejects(startOn(silent, { timeoutMs: 30 }), (error) => {
    assert.match(error.message, /authorization flow timed out after 30ms; no provider\.auth state arrived/);
    assert.match(error.message, /t3\.ws\.providerAuth\.methods/);
    return true;
  });

  const partial = socketHarness();
  const pending = startOn(partial, { timeoutMs: 30 });
  partial.sockets[0].open();
  partial.sockets[0].emit(chunk("3", [providerState({ phase: "starting" })]));
  await assert.rejects(pending, /last phase for this instance was "starting"/);
});

test("startFlow reports a server defect as a failure and a ClientProtocolError as drift", async () => {
  const defect = socketHarness();
  const defectPending = startOn(defect, { timeoutMs: 5000 });
  defect.sockets[0].open();
  defect.sockets[0].emit({ _tag: "Defect", defect: "boom" });
  await assert.rejects(defectPending, (error) => {
    assert.ok(error instanceof AgAuthError);
    assert.equal(error instanceof ProtocolDriftError, false);
    assert.match(error.message, /defect/);
    assert.equal(error.message.includes("boom"), false);
    return true;
  });

  const clientError = socketHarness();
  const clientPending = startOn(clientError, { timeoutMs: 5000 });
  clientError.sockets[0].open();
  clientError.sockets[0].emit({ _tag: "ClientProtocolError", reason: "bad frame" });
  await assert.rejects(clientPending, (error) => {
    assert.ok(error instanceof ProtocolDriftError);
    assert.match(error.message, /protocol error/);
    return true;
  });
});

test("startFlow reports subscribe ending before the flow finished", async () => {
  const harness = socketHarness();
  const pending = startOn(harness, { timeoutMs: 5000 });
  harness.sockets[0].open();
  harness.sockets[0].emit(exitFrame("3", "Success"));
  await assert.rejects(pending, /provider\.auth\.subscribe ended before the authorization flow finished/);
});

test("respondFlow sends the code as a credentials response and resolves on the terminal phase", async () => {
  const harness = socketHarness();
  const pending = respondOn(harness);
  const socket = harness.sockets[0];
  socket.open();
  assert.deepEqual(socket.sent, [
    {
      _tag: "Request",
      id: "1",
      tag: "provider.auth.respond",
      payload: {
        instanceId: INSTANCE,
        flowId: FLOW_ID,
        interactionId: INTERACTION_ID,
        response: { type: "credentials", values: { code: CODE } },
      },
      headers: [],
    },
    { _tag: "Request", id: "2", tag: "provider.auth.subscribe", payload: { instanceId: INSTANCE }, headers: [] },
  ]);

  socket.emit(exitFrame("1", "Success", providerState({ phase: "verifying" })));
  socket.emit(chunk("2", [providerState({ phase: "verifying" }), providerState({ instanceId: "other", phase: "failed" })]));
  socket.emit(chunk("2", [providerState({ phase: "succeeded" })]));

  assert.equal(await pending, "succeeded");
  assert.equal(socket.closed, true);
});

test("respondFlow resolves with failed and cancelled phases so the caller can report them", async () => {
  for (const phase of ["failed", "cancelled"]) {
    const harness = socketHarness();
    const pending = respondOn(harness);
    harness.sockets[0].open();
    harness.sockets[0].emit(chunk("2", [providerState({ phase })]));
    assert.equal(await pending, phase);
  }
});

test("respondFlow fails at once when T3 rejects the response, without echoing the code", async () => {
  const harness = socketHarness();
  const started = Date.now();
  const pending = respondOn(harness, { timeoutMs: 5000 });
  harness.sockets[0].open();
  harness.sockets[0].emit(exitFrame("1", "Failure"));
  await assert.rejects(pending, (error) => {
    assert.ok(error instanceof AgAuthError);
    assert.match(error.message, /code may be wrong or expired; start a fresh flow/);
    assertNoSecrets(error.message);
    return true;
  });
  assert.ok(Date.now() - started < 2000, "should not wait for the sign-in timeout");
});

test("respondFlow reports subscribe ending, an unknown exit tag, and an unknown phase as failures or drift", async () => {
  const ended = socketHarness();
  const endedPending = respondOn(ended, { timeoutMs: 5000 });
  ended.sockets[0].open();
  ended.sockets[0].emit(exitFrame("2", "Success"));
  await assert.rejects(endedPending, /provider\.auth\.subscribe ended before the sign-in response finished/);

  const oddExit = socketHarness();
  const oddPending = respondOn(oddExit, { timeoutMs: 5000 });
  oddExit.sockets[0].open();
  oddExit.sockets[0].emit({ _tag: "Exit", requestId: "1", exit: { _tag: "Interrupted" } });
  await assert.rejects(oddPending, (error) => {
    assert.ok(error instanceof ProtocolDriftError);
    assert.match(error.message, /exit tag Interrupted/);
    return true;
  });

  const unknownPhase = socketHarness();
  const unknownPending = respondOn(unknownPhase, { timeoutMs: 5000 });
  unknownPhase.sockets[0].open();
  unknownPhase.sockets[0].emit(chunk("2", [providerState({ phase: "retrying" })]));
  await assert.rejects(unknownPending, (error) => {
    assert.ok(error instanceof ProtocolDriftError);
    assert.match(error.message, /unknown phase retrying/);
    return true;
  });
});

test("respondFlow times out with its own label", async () => {
  await assert.rejects(respondOn(socketHarness(), { timeoutMs: 30 }), /sign-in response timed out after 30ms/);
});

test("readFlow accepts a flow file and rejects malformed ones", () => {
  const flow = readFlow(JSON.stringify({ flowId: FLOW_ID, interactionId: INTERACTION_ID, authorizationUrl: AUTH_URL }));
  assert.equal(flow.flowId, FLOW_ID);
  assert.throws(() => readFlow("{not json"), /not valid JSON; run start again/);
  assert.throws(() => readFlow(JSON.stringify({ interactionId: INTERACTION_ID })), /has no flowId/);
});

test("writeFlow saves the flow file with mode 0600, including over an existing looser file", () => {
  const dir = tempDir();
  const existing = path.join(dir, "existing.json");
  writeFileSync(existing, "{}");
  chmodSync(existing, 0o644);
  writeFlow(existing, { flowId: FLOW_ID, interactionId: INTERACTION_ID, authorizationUrl: AUTH_URL, expiresAt: null });
  assert.equal(statSync(existing).mode & 0o777, 0o600);
  assert.equal(JSON.parse(readFileSync(existing, "utf8")).flowId, FLOW_ID);

  const fresh = path.join(dir, "fresh.json");
  writeFlow(fresh, { flowId: FLOW_ID });
  assert.equal(statSync(fresh).mode & 0o777, 0o600);
});

test("writeFlow reports an unwritable location as an actionable error", () => {
  assert.throws(
    () => writeFlow(path.join(tempDir(), "missing-dir", "flow.json"), { flowId: FLOW_ID }),
    /could not be written; check the directory/,
  );
});

function cliHarness({ fetchOutcome } = {}) {
  const harness = socketHarness();
  const fetchImpl = fakeFetch(fetchOutcome ?? response(200, TICKET_BODY));
  const out = [];
  const err = [];
  return {
    ...harness,
    fetchImpl,
    out,
    err,
    options: {
      env: { T3CODE_URL: BASE },
      fetchImpl,
      createSocket: harness.createSocket,
      timeouts: { start: 2000, respond: 2000 },
      log: (line) => out.push(line),
      error: (line) => err.push(line),
    },
  };
}

function writeToken(dir) {
  const tokenFile = path.join(dir, "token");
  writeFileSync(tokenFile, `${TOKEN}\n`);
  chmodSync(tokenFile, 0o600);
  return tokenFile;
}

function writeFlowFile(dir, flow = { flowId: FLOW_ID, interactionId: INTERACTION_ID, authorizationUrl: AUTH_URL, expiresAt: null }) {
  const flowFile = path.join(dir, "flow.json");
  writeFlow(flowFile, flow);
  return flowFile;
}

test("start saves the waiting flow with mode 0600 and prints neither the URL, token, nor ticket", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const flowFile = path.join(dir, "flow.json");
  writeFileSync(flowFile, "{}");
  chmodSync(flowFile, 0o644);

  const harness = cliHarness();
  const run = runCli(["start", tokenFile, INSTANCE, flowFile], harness.options);
  const socket = await nextSocket(harness);
  socket.open();
  socket.emit(chunk("3", [waitingState()]));

  assert.equal(await run, 0);
  assert.equal(statSync(flowFile).mode & 0o777, 0o600);
  assert.equal(JSON.parse(readFileSync(flowFile, "utf8")).authorizationUrl, AUTH_URL);
  assert.deepEqual(harness.out, ["Authorization flow saved. Use its URL with request_secret, without printing it."]);
  assert.deepEqual(harness.err, []);
  assertNoSecrets([...harness.out, ...harness.err].join("\n"));
  assert.equal(harness.fetchImpl.calls[0].init.headers.Authorization, `Bearer ${TOKEN}`);
});

test("respond sends the code, removes the code file, and exits 0 on success", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const flowFile = writeFlowFile(dir);
  const codeFile = path.join(dir, "code");
  writeFileSync(codeFile, `${CODE}\n`);
  chmodSync(codeFile, 0o600);

  const harness = cliHarness();
  const run = runCli(["respond", tokenFile, INSTANCE, flowFile, codeFile], harness.options);
  const socket = await nextSocket(harness);
  socket.open();
  socket.emit(exitFrame("1", "Success", providerState({ phase: "verifying" })));
  socket.emit(chunk("2", [providerState({ phase: "succeeded" })]));

  assert.equal(await run, 0);
  assert.equal(existsSync(codeFile), false, "code file must be removed after reading");
  assert.deepEqual(harness.out, ["Sign-in succeeded."]);
  assert.equal(socket.sent[0].payload.response.values.code, CODE);
  assertNoSecrets([...harness.out, ...harness.err].join("\n"));
});

test("respond exits 1 and reports the phase when sign-in ends in failed or cancelled", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const flowFile = writeFlowFile(dir);
  const codeFile = path.join(dir, "code");
  writeFileSync(codeFile, CODE);

  const harness = cliHarness();
  const run = runCli(["respond", tokenFile, INSTANCE, flowFile, codeFile], harness.options);
  const socket = await nextSocket(harness);
  socket.open();
  socket.emit(chunk("2", [providerState({ phase: "failed" })]));

  assert.equal(await run, 1);
  assert.deepEqual(harness.out, ["Sign-in failed."]);
  assert.deepEqual(harness.err, []);
});

test("respond removes the code file even when T3 rejects the code, and says why", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const flowFile = writeFlowFile(dir);
  const codeFile = path.join(dir, "code");
  writeFileSync(codeFile, CODE);

  const harness = cliHarness();
  const run = runCli(["respond", tokenFile, INSTANCE, flowFile, codeFile], harness.options);
  const socket = await nextSocket(harness);
  socket.open();
  socket.emit(exitFrame("1", "Failure"));

  assert.equal(await run, 1);
  assert.equal(existsSync(codeFile), false);
  assert.equal(harness.err.length, 1);
  assert.match(harness.err[0], /^T3 provider authentication failed: T3 rejected the sign-in response/);
  assertNoSecrets(harness.err.join("\n"));
});

test("respond rejects a flow file with no flowId before touching the network or the code file", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const flowFile = path.join(dir, "flow.json");
  writeFileSync(flowFile, JSON.stringify({ interactionId: INTERACTION_ID }));
  const codeFile = path.join(dir, "code");
  writeFileSync(codeFile, CODE);

  const harness = cliHarness();
  assert.equal(await runCli(["respond", tokenFile, INSTANCE, flowFile, codeFile], harness.options), 1);
  assert.match(harness.err[0], /the flow file has no flowId; run start again/);
  assert.equal(harness.fetchImpl.calls.length, 0);
  assert.equal(existsSync(codeFile), true);
});

test("respond refuses an empty code file and still removes it", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const flowFile = writeFlowFile(dir);
  const codeFile = path.join(dir, "code");
  writeFileSync(codeFile, "  \n");

  const harness = cliHarness();
  assert.equal(await runCli(["respond", tokenFile, INSTANCE, flowFile, codeFile], harness.options), 1);
  assert.match(harness.err[0], /the code file is empty; request the code again/);
  assert.equal(existsSync(codeFile), false);
});

test("the CLI reports ticket endpoint drift with the status and the fact to re-verify, and opens no socket", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const harness = cliHarness({ fetchOutcome: response(404, "") });
  assert.equal(await runCli(["start", tokenFile, INSTANCE, path.join(dir, "flow.json")], harness.options), 1);
  assert.equal(harness.sockets.length, 0);
  assert.match(harness.err[0], /^T3 provider authentication failed: protocol drift: POST \/api\/auth\/websocket-ticket returned HTTP 404/);
  assert.match(harness.err[0], /t3\.auth\.websocketTicket/);
  assertNoSecrets(harness.err.join("\n"));
});

test("the CLI reports a rejected token and an unreadable token file without printing either", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const rejected = cliHarness({ fetchOutcome: response(401, "") });
  assert.equal(await runCli(["start", tokenFile, INSTANCE, path.join(dir, "flow.json")], rejected.options), 1);
  assert.match(rejected.err[0], /the token was rejected by \/api\/auth\/websocket-ticket \(HTTP 401\)/);
  assertNoSecrets(rejected.err.join("\n"));

  const missing = cliHarness();
  const missingToken = path.join(dir, "no-such-token");
  assert.equal(await runCli(["start", missingToken, INSTANCE, path.join(dir, "flow.json")], missing.options), 1);
  assert.deepEqual(missing.err, ["T3 provider authentication failed: the token file could not be read"]);
  assert.equal(missing.fetchImpl.calls.length, 0);
});

test("the CLI treats an empty token file as a usage problem, not a network call", async () => {
  const dir = tempDir();
  const tokenFile = path.join(dir, "empty-token");
  writeFileSync(tokenFile, "\n");
  const harness = cliHarness();
  assert.equal(await runCli(["start", tokenFile, INSTANCE, path.join(dir, "flow.json")], harness.options), 1);
  assert.match(harness.err[0], /the token file is empty/);
  assert.equal(harness.fetchImpl.calls.length, 0);
});

test("the CLI exits 2 with usage for missing arguments or an unknown command, without any network call", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const flowFile = path.join(dir, "flow.json");
  const cases = [
    [[]],
    [["start", tokenFile, INSTANCE]],
    [["respond", tokenFile, INSTANCE, flowFile]],
    [["stop", tokenFile, INSTANCE, flowFile]],
  ];
  for (const [argv] of cases) {
    const harness = cliHarness();
    assert.equal(await runCli(argv, harness.options), 2, JSON.stringify(argv));
    assert.match(harness.err[0], /^Usage:\n {2}node ag-auth\.mjs start/);
    assert.equal(harness.fetchImpl.calls.length, 0);
  }
});

test("the CLI reports a rejected subscribe or start with the request name, and no secret", async () => {
  const dir = tempDir();
  const tokenFile = writeToken(dir);
  const harness = cliHarness();
  const run = runCli(["start", tokenFile, INSTANCE, path.join(dir, "flow.json")], harness.options);
  const socket = await nextSocket(harness);
  socket.open();
  socket.emit(exitFrame("2", "Failure"));
  assert.equal(await run, 1);
  assert.match(harness.err[0], /T3 rejected provider\.auth\.start \(Exit failure\)\. Check the instance ID/);
  assertNoSecrets(harness.err.join("\n"));
});

test("no failure path prints the token, the ticket, the code, or the authorization URL", async () => {
  const scenarios = [
    { label: "ticket drift", fetchOutcome: response(200, { ticket: 42, leaked: TOKEN }), frames: [] },
    { label: "non-JSON frame", fetchOutcome: response(200, TICKET_BODY), frames: [`garbled ${CODE} ${AUTH_URL}`] },
    { label: "tagless frame", fetchOutcome: response(200, TICKET_BODY), frames: [{ leaked: TICKET }] },
    { label: "unknown tag", fetchOutcome: response(200, TICKET_BODY), frames: [{ _tag: `${TOKEN} with spaces` }] },
    { label: "unknown phase", fetchOutcome: response(200, TICKET_BODY), frames: [chunk("3", [providerState({ phase: AUTH_URL })])] },
    { label: "waiting without URL", fetchOutcome: response(200, TICKET_BODY), frames: [chunk("3", [providerState({ phase: "waiting", flowId: FLOW_ID, authorizationUrl: null, message: TOKEN })])] },
    { label: "start rejected", fetchOutcome: response(200, TICKET_BODY), frames: [exitFrame("2", "Failure")] },
  ];
  for (const scenario of scenarios) {
    const dir = tempDir();
    const tokenFile = writeToken(dir);
    const harness = cliHarness({ fetchOutcome: scenario.fetchOutcome });
    const run = runCli(["start", tokenFile, INSTANCE, path.join(dir, "flow.json")], harness.options);
    if (scenario.frames.length) {
      const socket = await nextSocket(harness);
      socket.open();
      for (const frame of scenario.frames) socket.emit(frame);
    }
    assert.equal(await run, 1, scenario.label);
    assert.equal(harness.err.length, 1, scenario.label);
    assert.match(harness.err[0], /^T3 provider authentication failed: /, scenario.label);
    assertNoSecrets([...harness.out, ...harness.err].join("\n"));
  }
});

test("startFlow ignores a terminal state replayed from the previous flow before this flow starts", async () => {
  for (const phase of PROTOCOL.terminalPhases) {
    const harness = socketHarness();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    harness.sockets[0].emit(chunk("3", [providerState({ phase })]));
    harness.sockets[0].emit(chunk("3", [providerState({ phase: "starting" }), waitingState()]));
    const flow = await pending;
    assert.equal(flow.flowId, FLOW_ID);
  }
});

test("startFlow reports drift at once for a state without an instanceId instead of waiting out the timeout", async () => {
  for (const instanceId of [undefined, "", 7]) {
    const harness = socketHarness();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    harness.sockets[0].emit(chunk("3", [providerState({ instanceId })]));
    await assert.rejects(pending, (error) => {
      assert.ok(error instanceof ProtocolDriftError);
      assert.match(error.message, /no instanceId/);
      return true;
    });
  }
});

test("requestTicket ignores a trailing slash on the T3 URL", async () => {
  const fetchImpl = fakeFetch(response(200, TICKET_BODY));
  await requestTicket({ base: `${BASE}//`, token: TOKEN, fetchImpl });
  assert.equal(fetchImpl.calls[0].url, `${BASE}${PROTOCOL.ticketPath}`);
});

test("the CLI runs when invoked through a symlinked skill directory, as link-skills.sh installs it", () => {
  const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
  const link = path.join(tempDir(), "linked-scripts");
  symlinkSync(scriptsDir, link, "dir");
  const linkedScript = path.join(link, "ag-auth.mjs");
  assert.equal(isMainModule(linkedScript, pathToFileURL(path.join(scriptsDir, "ag-auth.mjs")).href), true);
  assert.equal(isMainModule(undefined), false);
  const result = spawnSync(process.execPath, [linkedScript], { encoding: "utf8" });
  assert.equal(result.status, 2, `expected the usage exit code, got ${result.status}: ${result.stderr}`);
});

test("startFlow fails fast on a terminal state after start succeeds or after an idle state", async () => {
  const sequences = [
    [exitFrame("2", "Success"), chunk("3", [providerState({ phase: "failed" })])],
    [chunk("3", [providerState({ phase: "idle" })]), chunk("3", [providerState({ phase: "failed" })])],
  ];
  for (const frames of sequences) {
    const harness = socketHarness();
    const started = Date.now();
    const pending = startOn(harness, { timeoutMs: 5000 });
    harness.sockets[0].open();
    for (const frame of frames) harness.sockets[0].emit(frame);
    await assert.rejects(pending, /authorization flow failed; start a fresh flow/);
    assert.ok(Date.now() - started < 1000, "expected an immediate failure, not a timeout");
  }
});
