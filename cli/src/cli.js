import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, join } from "node:path";
import { integer, jsonFlag, list, parseArgs, UsageError } from "./args.js";

const DEFAULT_BASE_URL = "https://socialsforai.com";
const MCP_PATH = "/api/mcp";
const SMALL_UPLOAD_MAX = 4 * 1024 * 1024;
/** Pro is the only paid plan ($10/mo for 10 active accounts, then $1 each; or $100/yr). */
const PLANS = ["pro"];

const CONTENT_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const HELP = `socials: command-line client for the SocialsForAI API (https://socialsforai.com)

Usage: socials <command> [options]        (also installed as: socialsforai)

Setup
  signup [--name N] [--email E]           Create a workspace and save its API key (no account needed first)
  login --key sk_...                      Save an existing API key
  whoami                                  Show the workspace this key belongs to
  platforms                               Networks and their limits (no key needed)
  usage                                   Active accounts, posts, plan and estimated cost this month
  status                                  Service status: API, publisher and each network (no key needed)
  upgrade [pro] [--yearly]                Get a checkout link for a human to pay (Pro: $10/mo, 10 accounts, +$1 each; --yearly $100/yr)

Accounts
  accounts [--platform P] [--ref R] [--status S]
  tag <account_id> --ref R | --clear       Set or clear which client an account belongs to
  connect [--platforms x,linkedin] [--ref R] [--redirect-url U] [--expires-in SEC] [--wait] [--until all|any]
                                          Create a link the account owner opens to connect accounts
  connect-account --platform P --credentials '{...}' [--ref R]
                                          Connect Bluesky, Mastodon, Telegram, Discord, Slack or Nostr with credentials

Posts
  post --accounts a,b --text "..." [--media URL]... [--link URL] [--schedule ISO|best] [--timezone TZ]
       [--auto-thread] [--repeat week:4] [--reply-to post_id [--reply-to-comment ID]]
       [--dry-run] [--approval] [--idempotency-key K] [--no-wait] [--json '{...}']
                                          Publish now or schedule. --text - reads the text from stdin.
                                          --schedule best picks the hour that has worked best; --auto-thread
                                          splits long text into a thread; --repeat day|week|month:COUNT[:EVERY]
  post-many --file posts.json [--dry-run] Create up to 50 posts at once ({"posts": [...]} or a JSON array)
  posts [--status S] [--limit N] [--before post_id]
  get <post_id> [--wait]                  --wait holds while the post is pending approval
  edit <post_id> [--text T] [--media URL]... [--link URL] [--schedule ISO|now] [--timezone TZ] [--dry-run] [--json '{...}']
                                          Change a post that hasn't started publishing
  delete <post_id> [--accounts a,b] [--series]
                                          Cancel unpublished copies, delete published ones (--series: the rest of a repeat too)
  metrics <post_id>
  replies <post_id>                       What people replied under each published copy
  events [--after evt_id] [--types a,b] [--limit N] [--wait-seconds SEC]
                                          What happened since you last looked (failed posts, approvals...)
  upload <file> [--content-type T]        Upload an image or video; prints a url for --media

Queue and brief
  brief [--ref R]                         The owner's guidance to read before drafting (--ref: one client's too)
  brief set --text "..." [--ref R]        Replace it (--text - reads stdin; an empty text removes it)
  queue [--ref R] [--days N]              What a person reviews: needs_you, going_out, went_out
  calendar [--month YYYY-MM] [--timezone TZ] [--ref R]
                                          A month of posts by day: scheduled, and already out
  grid <account_id> [--limit N]           How an Instagram profile grid will look once queued posts go out
  queue-links list
  queue-links create --name N [--ref R | --account-ids a,b] [--access view|approve|edit] [--expires-in SEC]
                                          A page a client opens, with no account, to see and approve their posts
  queue-links revoke <link_id>            Turn a link off

Keys and webhooks
  keys list
  keys create [--name N] [--scopes a,b] [--account-ids a,b] [--require-approval] [--daily-post-limit N]
  keys revoke <key_id>
  webhooks list
  webhooks create --url U [--events a,b]
  webhooks delete <webhook_id>

Agents
  mcp-config [--client claude-code|cursor|vscode|json]
                                          Print how to add the MCP server to a client

Global options
  --api-key sk_...    Use this key (default: SOCIALSFORAI_API_KEY, SOCIALS_API_KEY, then the saved config)
  --base-url URL      API base (default: SOCIALSFORAI_BASE_URL, then ${DEFAULT_BASE_URL})
  --timeout SEC       Give up waiting after this many seconds with --wait (default 600)
  --help, --version

Output is JSON on stdout. API errors print the error JSON (with its "fix") on stderr and exit 1.
Usage mistakes exit 2. Docs: ${DEFAULT_BASE_URL}/llms.txt
`;

class ApiFailure extends Error {
  constructor(status, body) {
    super(`HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

function version() {
  return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
}

function configPath(env) {
  if (env.SOCIALSFORAI_CONFIG) return env.SOCIALSFORAI_CONFIG;
  const root = env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return join(root, "socialsforai", "config.json");
}

function readConfig(env) {
  try {
    return JSON.parse(readFileSync(configPath(env), "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(env, config) {
  const file = configPath(env);
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  chmodSync(file, 0o600); // writeFileSync keeps the old mode when the file already existed
  return file;
}

/** Everything a command needs: parsed flags, the resolved base URL and key, and request helpers. */
function createContext(flags, io) {
  const env = io.env;
  const config = readConfig(env);
  const baseUrl = String(flags["base-url"] ?? env.SOCIALSFORAI_BASE_URL ?? config.base_url ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const apiKey = flags["api-key"] ?? env.SOCIALSFORAI_API_KEY ?? env.SOCIALS_API_KEY ?? config.api_key;

  async function request(method, path, opts = {}) {
    const { body, query, auth = true, headers = {}, raw } = opts;
    if (auth && !apiKey) {
      throw new UsageError("No API key. Run `socials signup` to create a workspace, `socials login --key sk_...`, or set SOCIALSFORAI_API_KEY.");
    }
    const url = new URL(baseUrl + path);
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
    const init = {
      method,
      headers: {
        Accept: "application/json",
        "User-Agent": `socialsforai-cli/${version()}`,
        ...(auth && apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        ...headers,
      },
    };
    if (raw !== undefined) {
      init.body = raw;
    } else if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers["Content-Type"] = "application/json";
    }
    let res;
    try {
      res = await fetch(url, init);
    } catch (e) {
      throw new ApiFailure(0, { error: { code: "network_error", message: `Could not reach ${url.origin}: ${e?.cause?.message ?? e.message}`, fix: "Check the network connection and --base-url, then retry." } });
    }
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: { code: "non_json_response", message: `The server answered ${res.status} with a body that is not JSON.` } };
      if (res.ok) throw new ApiFailure(res.status, data);
    }
    if (!res.ok) {
      const requestId = res.headers.get("request-id");
      if (data?.error && requestId && !data.error.request_id) data.error.request_id = requestId;
      const retryAfter = res.headers.get("retry-after");
      if (data?.error && retryAfter) data.error.retry_after_seconds = Number(retryAfter);
      throw new ApiFailure(res.status, data?.error ? data : { error: { code: `http_${res.status}`, message: text.slice(0, 500) } });
    }
    return data;
  }

  return { flags, env, config, baseUrl, apiKey, request, io };
}

function need(value, message) {
  if (value === undefined || value === null || value === "" || value === true) throw new UsageError(message);
  return value;
}

async function readStdin(io) {
  const chunks = [];
  for await (const chunk of io.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8").replace(/\n$/, "");
}

function waitBudget(flags) {
  const seconds = integer(flags.timeout, "timeout") ?? 600;
  return Date.now() + seconds * 1000;
}

const commands = {
  async signup(ctx) {
    if (ctx.config.api_key && !ctx.flags.force && !ctx.flags["no-save"]) {
      throw new UsageError(`A key is already saved in ${configPath(ctx.env)}. Pass --force to replace it, or --no-save to leave it alone.`);
    }
    const body = {};
    if (ctx.flags.name) body.name = ctx.flags.name;
    if (ctx.flags.email) body.email = ctx.flags.email;
    const res = await ctx.request("POST", "/v1/workspaces", { body, auth: false });
    if (ctx.flags["no-save"]) return res;
    const saved = writeConfig(ctx.env, { ...ctx.config, api_key: res.api_key, workspace_id: res.id, ...(ctx.flags["base-url"] ? { base_url: ctx.baseUrl } : {}) });
    return { ...res, saved_to: saved };
  },

  async login(ctx) {
    const key = need(ctx.flags.key ?? ctx.flags["api-key"], "Pass the key: socials login --key sk_...");
    const workspace = await createContext({ ...ctx.flags, "api-key": key }, ctx.io).request("GET", "/v1/workspace");
    const saved = writeConfig(ctx.env, { ...ctx.config, api_key: key, workspace_id: workspace.id, ...(ctx.flags["base-url"] ? { base_url: ctx.baseUrl } : {}) });
    return { ...workspace, saved_to: saved };
  },

  whoami: (ctx) => ctx.request("GET", "/v1/workspace"),
  platforms: (ctx) => ctx.request("GET", "/v1/platforms", { auth: false }),
  usage: (ctx) => ctx.request("GET", "/v1/usage"),
  status: (ctx) => ctx.request("GET", "/v1/health", { auth: false }),

  async upgrade(ctx, [plan = "pro"]) {
    if (!PLANS.includes(plan)) throw new UsageError(`Pro is the only paid plan: socials upgrade pro`);
    return ctx.request("POST", "/v1/upgrade-links", { body: { plan, ...(ctx.flags.yearly ? { interval: "year" } : {}) } });
  },

  accounts: (ctx) =>
    ctx.request("GET", "/v1/accounts", { query: { platform: ctx.flags.platform, external_ref: ctx.flags.ref, status: ctx.flags.status } }),

  async tag(ctx, [id]) {
    need(id, "Pass the account id: socials tag acc_... --ref client-42");
    if (!ctx.flags.clear && !ctx.flags.ref) throw new UsageError("Pass --ref <label> to set the client, or --clear to remove it.");
    return ctx.request("PATCH", `/v1/accounts/${encodeURIComponent(id)}`, { body: { external_ref: ctx.flags.clear ? null : String(ctx.flags.ref) } });
  },

  async connect(ctx) {
    const body = {};
    const platforms = list(ctx.flags.platforms);
    if (platforms) body.platforms = platforms;
    if (ctx.flags.ref) body.external_ref = ctx.flags.ref;
    if (ctx.flags["redirect-url"]) body.redirect_url = ctx.flags["redirect-url"];
    const expires = integer(ctx.flags["expires-in"], "expires-in");
    if (expires !== undefined) body.expires_in = expires;
    const link = await ctx.request("POST", "/v1/connect-links", { body });
    if (!ctx.flags.wait) return link;
    // The owner needs the link while we wait, and stdout is reserved for the final JSON.
    ctx.io.stderr.write(`Open this link to connect accounts: ${link.url}\n`);
    const until = ctx.flags.until === "any" ? "any" : "all";
    const deadline = waitBudget(ctx.flags);
    let result;
    do {
      result = await ctx.request("GET", `/v1/connect-links/${encodeURIComponent(link.id)}`, { query: { wait: 45, until } });
    } while ((result.status === "waiting" || (until === "all" && result.status === "partially_connected")) && Date.now() < deadline);
    return { ...link, result };
  },

  async "connect-account"(ctx) {
    const platform = need(ctx.flags.platform, "Pass --platform bluesky|mastodon|telegram|discord|slack|nostr.");
    const credentials = need(jsonFlag(ctx.flags.credentials, "credentials"), "Pass --credentials as JSON, for example '{\"identifier\":\"me.bsky.social\",\"app_password\":\"...\"}'.");
    return ctx.request("POST", "/v1/accounts", { body: { platform, credentials, ...(ctx.flags.ref ? { external_ref: ctx.flags.ref } : {}) } });
  },

  async post(ctx) {
    const f = ctx.flags;
    const body = { ...(jsonFlag(f.json, "json") ?? {}) };
    const accounts = list(f.accounts);
    if (accounts) body.accounts = accounts;
    if (f.text !== undefined) body.text = f.text === "-" ? await readStdin(ctx.io) : String(f.text);
    if (f.media) body.media = [...(body.media ?? []), ...f.media.map((url) => ({ url }))];
    if (f.link) body.link = { ...(body.link ?? {}), url: f.link };
    if (f.schedule) body.scheduled_at = f.schedule;
    if (f.timezone) body.timezone = f.timezone;
    if (f["auto-thread"]) body.auto_thread = true;
    if (f.repeat) {
      const [every, count, interval] = String(f.repeat).split(":");
      if (!["day", "week", "month"].includes(every) || !Number(count)) throw new UsageError("--repeat takes day|week|month:COUNT[:EVERY], for example --repeat week:4 (four weekly posts).");
      body.repeat = { every, count: Number(count), ...(interval ? { interval: Number(interval) } : {}) };
    }
    if (f["reply-to"]) body.reply_to = String(f["reply-to"]);
    if (f["reply-to-comment"]) body.reply_to_comment = String(f["reply-to-comment"]);
    if (f["dry-run"]) body.dry_run = true;
    if (f.approval) body.approval = "required";
    if (f["no-wait"]) body.wait = false;
    else if (body.wait === undefined) body.wait = true;
    if (!body.accounts?.length) throw new UsageError("Pass --accounts with account ids or network names, for example --accounts acc_123,linkedin.");
    const headers = f["idempotency-key"] ? { "Idempotency-Key": String(f["idempotency-key"]) } : {};
    return ctx.request("POST", "/v1/posts", { body, headers });
  },

  posts: (ctx) =>
    ctx.request("GET", "/v1/posts", { query: { status: ctx.flags.status, limit: integer(ctx.flags.limit, "limit"), before: ctx.flags.before } }),

  async get(ctx, [id]) {
    need(id, "Pass the post id: socials get post_...");
    const path = `/v1/posts/${encodeURIComponent(id)}`;
    if (!ctx.flags.wait) return ctx.request("GET", path);
    const deadline = waitBudget(ctx.flags);
    let post;
    do {
      post = await ctx.request("GET", path, { query: { wait: 45 } });
    } while (post.status === "pending_approval" && Date.now() < deadline);
    return post;
  },

  async edit(ctx, [id]) {
    need(id, "Pass the post id: socials edit post_... --text \"...\"");
    const f = ctx.flags;
    const body = { ...(jsonFlag(f.json, "json") ?? {}) };
    if (f.text !== undefined) body.text = f.text === "-" ? await readStdin(ctx.io) : String(f.text);
    if (f.media) body.media = f.media.map((url) => ({ url }));
    if (f.link) body.link = { url: f.link };
    if (f.schedule) body.scheduled_at = f.schedule === "now" ? null : f.schedule;
    if (f.timezone) body.timezone = f.timezone;
    if (f["dry-run"]) body.dry_run = true;
    if (Object.keys(body).filter((k) => k !== "dry_run").length === 0) {
      throw new UsageError("Say what to change: --text, --media, --link, --schedule (or --schedule now), or --json '{...}'.");
    }
    return ctx.request("PATCH", `/v1/posts/${encodeURIComponent(id)}`, { body });
  },

  async delete(ctx, [id]) {
    need(id, "Pass the post id: socials delete post_...");
    return ctx.request("DELETE", `/v1/posts/${encodeURIComponent(id)}`, { query: { accounts: list(ctx.flags.accounts)?.join(","), ...(ctx.flags.series ? { series: "true" } : {}) } });
  },

  async replies(ctx, [id]) {
    need(id, "Pass the post id: socials replies post_...");
    return ctx.request("GET", `/v1/posts/${encodeURIComponent(id)}/replies`);
  },

  events: (ctx) =>
    ctx.request("GET", "/v1/events", { query: { after: ctx.flags.after, types: list(ctx.flags.types)?.join(","), limit: integer(ctx.flags.limit, "limit"), wait: integer(ctx.flags["wait-seconds"], "wait-seconds") } }),

  async "post-many"(ctx) {
    const file = need(ctx.flags.file, "Pass --file posts.json: a JSON array of posts, or {\"posts\": [...]}.");
    if (!existsSync(file)) throw new UsageError(`No such file: ${file}`);
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      throw new UsageError(`${file} isn't valid JSON.`);
    }
    const body = Array.isArray(parsed) ? { posts: parsed } : parsed;
    if (ctx.flags["dry-run"]) body.dry_run = true;
    const headers = ctx.flags["idempotency-key"] ? { "Idempotency-Key": String(ctx.flags["idempotency-key"]) } : {};
    return ctx.request("POST", "/v1/posts/batch", { body, headers });
  },

  async metrics(ctx, [id]) {
    need(id, "Pass the post id: socials metrics post_...");
    return ctx.request("GET", `/v1/posts/${encodeURIComponent(id)}/metrics`);
  },

  async upload(ctx, [file]) {
    need(file, "Pass a file: socials upload ./image.png");
    if (!existsSync(file)) throw new UsageError(`No such file: ${file}`);
    const contentType = ctx.flags["content-type"] ?? CONTENT_TYPES[extname(file).toLowerCase()];
    if (!contentType) {
      throw new UsageError(`Can't tell the type of ${file}. Pass --content-type (one of: ${[...new Set(Object.values(CONTENT_TYPES))].join(", ")}).`);
    }
    const size = statSync(file).size;
    const bytes = readFileSync(file);
    if (size <= SMALL_UPLOAD_MAX) {
      return ctx.request("POST", "/v1/media", { raw: bytes, headers: { "Content-Type": contentType } });
    }
    const upload = await ctx.request("POST", "/v1/media/uploads", { body: { content_type: contentType, size_bytes: size } });
    let put;
    try {
      put = await fetch(upload.upload_url, { method: upload.method ?? "PUT", headers: upload.headers ?? { "Content-Type": contentType }, body: bytes });
    } catch (e) {
      throw new ApiFailure(0, { error: { code: "upload_failed", message: `The upload could not be sent: ${e?.cause?.message ?? e.message}`, fix: "Retry the upload." } });
    }
    if (!put.ok) {
      throw new ApiFailure(put.status, { error: { code: "upload_failed", message: `The storage upload answered ${put.status}.`, fix: "Run the upload again to get a fresh upload URL." } });
    }
    return { object: "media", url: upload.url, content_type: contentType, size_bytes: size };
  },

  async brief(ctx, [action]) {
    if (action === undefined) return ctx.request("GET", "/v1/brief", { query: { external_ref: ctx.flags.ref } });
    if (action === "set") {
      if (ctx.flags.text === undefined) throw new UsageError('Pass --text "..." (or --text - to read stdin). An empty text removes the brief.');
      const text = ctx.flags.text === "-" ? await readStdin(ctx.io) : String(ctx.flags.text === true ? "" : ctx.flags.text);
      return ctx.request("PATCH", "/v1/brief", { body: { text, ...(ctx.flags.ref ? { external_ref: ctx.flags.ref } : {}) } });
    }
    throw new UsageError('Usage: socials brief [--ref R] | brief set --text "..." [--ref R]');
  },

  queue: (ctx) => ctx.request("GET", "/v1/queue", { query: { external_ref: ctx.flags.ref, days: integer(ctx.flags.days, "days") } }),

  calendar: (ctx) => ctx.request("GET", "/v1/calendar", { query: { month: ctx.flags.month, timezone: ctx.flags.timezone, external_ref: ctx.flags.ref } }),

  async grid(ctx, [id]) {
    need(id, "Pass an Instagram account id: socials grid acc_...");
    return ctx.request("GET", `/v1/accounts/${encodeURIComponent(id)}/grid`, { query: { limit: integer(ctx.flags.limit, "limit") } });
  },

  async "queue-links"(ctx, [action, id]) {
    if (action === "list" || action === undefined) return ctx.request("GET", "/v1/queue-links");
    if (action === "create") {
      const body = { name: need(ctx.flags.name, 'Pass --name: who the link is for, e.g. --name "Harbor Coffee"') };
      const accountIds = list(ctx.flags["account-ids"]);
      if (ctx.flags.ref && accountIds) throw new UsageError("Use --ref or --account-ids, not both.");
      if (ctx.flags.ref) body.external_ref = ctx.flags.ref;
      if (accountIds) body.account_ids = accountIds;
      if (ctx.flags.access !== undefined) {
        if (!["view", "approve", "edit"].includes(ctx.flags.access)) throw new UsageError("--access must be one of: view, approve, edit");
        body.access = ctx.flags.access;
      }
      const expires = integer(ctx.flags["expires-in"], "expires-in");
      if (expires !== undefined) body.expires_in = expires;
      return ctx.request("POST", "/v1/queue-links", { body });
    }
    if (action === "revoke") {
      need(id, "Pass the link id: socials queue-links revoke ql_...");
      return ctx.request("DELETE", `/v1/queue-links/${encodeURIComponent(id)}`);
    }
    throw new UsageError("Usage: socials queue-links list | create --name N [--ref R] [--access A] | revoke <link_id>");
  },

  async keys(ctx, [action, id]) {
    if (action === "list" || action === undefined) return ctx.request("GET", "/v1/keys");
    if (action === "create") {
      const body = {};
      if (ctx.flags.name) body.name = ctx.flags.name;
      const scopes = list(ctx.flags.scopes);
      if (scopes) body.scopes = scopes;
      const accountIds = list(ctx.flags["account-ids"]);
      if (accountIds) body.account_ids = accountIds;
      if (ctx.flags["require-approval"]) body.require_approval = true;
      const limit = integer(ctx.flags["daily-post-limit"], "daily-post-limit");
      if (limit !== undefined) body.daily_post_limit = limit;
      return ctx.request("POST", "/v1/keys", { body });
    }
    if (action === "revoke") {
      need(id, "Pass the key id: socials keys revoke key_...");
      return ctx.request("DELETE", `/v1/keys/${encodeURIComponent(id)}`);
    }
    throw new UsageError("Usage: socials keys list | create | revoke <key_id>");
  },

  async webhooks(ctx, [action, id]) {
    if (action === "list" || action === undefined) return ctx.request("GET", "/v1/webhooks");
    if (action === "create") {
      const url = need(ctx.flags.url, "Pass --url https://your-server.example/hook");
      const events = list(ctx.flags.events);
      return ctx.request("POST", "/v1/webhooks", { body: { url, ...(events ? { events } : {}) } });
    }
    if (action === "delete") {
      need(id, "Pass the webhook id: socials webhooks delete wh_...");
      return ctx.request("DELETE", `/v1/webhooks/${encodeURIComponent(id)}`);
    }
    throw new UsageError("Usage: socials webhooks list | create --url U [--events a,b] | delete <webhook_id>");
  },

  async "mcp-config"(ctx) {
    const url = ctx.baseUrl + MCP_PATH;
    const client = ctx.flags.client ?? "json";
    if (client === "claude-code") return `claude mcp add --transport http socials ${url}`;
    if (client === "cursor" || client === "json") return { mcpServers: { socials: { url } } };
    if (client === "vscode") return { servers: { socials: { type: "http", url } } };
    throw new UsageError("--client must be one of: claude-code, cursor, vscode, json");
  },
};

function print(stream, value) {
  stream.write(typeof value === "string" ? `${value}\n` : `${JSON.stringify(value, null, 2)}\n`);
}

/** Run the CLI. Returns the exit code: 0 ok, 1 API or network error, 2 usage error. */
export async function main(argv, io = { stdout: process.stdout, stderr: process.stderr, stdin: process.stdin, env: process.env }) {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (e) {
    print(io.stderr, { error: { code: "usage", message: e.message, fix: "Run `socials --help`." } });
    return 2;
  }
  const { positionals, flags } = parsed;
  const [name, ...rest] = positionals;
  if (flags.version) {
    print(io.stdout, version());
    return 0;
  }
  if (flags.help || !name || name === "help") {
    io.stdout.write(HELP);
    return 0;
  }
  const command = commands[name];
  if (!command) {
    print(io.stderr, { error: { code: "usage", message: `Unknown command "${name}".`, fix: "Run `socials --help` for the list of commands." } });
    return 2;
  }
  try {
    print(io.stdout, await command(createContext(flags, io), rest));
    return 0;
  } catch (e) {
    if (e instanceof UsageError) {
      print(io.stderr, { error: { code: "usage", message: e.message, fix: "Run `socials --help`." } });
      return 2;
    }
    if (e instanceof ApiFailure) {
      print(io.stderr, e.body);
      return 1;
    }
    throw e;
  }
}
