/**
 * The agent tools shared by the framework packages (Python: LangChain, CrewAI, OpenAI Agents;
 * JavaScript: Vercel AI SDK). One definition per tool: what the model reads, the JSON Schema of its
 * input, and the API request it makes. Run `node tools/build-tools.mjs` after editing to write
 * tools.json and copy it into each package.
 */
import { mkdirSync, writeFileSync } from "node:fs";

const str = (description, extra = {}) => ({ type: "string", description, ...extra });
const ids = (description) => ({ type: "array", items: { type: "string" }, description });
const media = {
  type: "array",
  description: "Images, videos or a document, by public URL. The URL must be the file itself, not a share page.",
  items: {
    type: "object",
    properties: { url: str("Public URL of the file."), type: { type: "string", enum: ["image", "video", "document"] }, alt: str("Alt text.") },
    required: ["url"],
  },
};

const postFields = {
  accounts: ids('Account ids (acc_...) from list_accounts, or a network name like "linkedin" when there is exactly one account on it.'),
  text: str("The post's text."),
  media,
  link: { type: "object", description: "Share a URL as a preview card.", properties: { url: str("The page to link to.") }, required: ["url"] },
  thread: { type: "array", description: "Follow-up posts, each a reply to the one before (X, Bluesky, Mastodon, Telegram, Nostr, Threads, Google Chat).", items: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
  auto_thread: { type: "boolean", description: "Split text that is over a network's limit into a thread there instead of failing." },
  scheduled_at: str('When to publish: ISO-8601 with an offset, a local time together with timezone, or "best" for the hour that has worked best. Omit to publish now.'),
  timezone: str('IANA time zone for a local scheduled_at, e.g. "America/New_York".'),
  repeat: { type: "object", description: "Repeat the post: count posts, every day, week or month, at the same local time.", properties: { every: { type: "string", enum: ["day", "week", "month"] }, count: { type: "integer", minimum: 2, maximum: 52 }, interval: { type: "integer", minimum: 1 } }, required: ["every", "count"] },
  reply_to: str("A post id (post_...) to reply to, on the same accounts."),
  reply_to_comment: str("With reply_to: the id of someone's reply under that post (from list_replies), to answer them. One account only."),
  first_comment: str("Posted as a comment right after the post (LinkedIn), e.g. to hold a link."),
  platform_options: { type: "object", description: 'Per-network settings, e.g. {"x": {"text": "shorter version"}, "reddit": {"subreddit": "test"}}. See https://socialsforai.com/llms.txt.' },
  approval: { type: "string", enum: ["required"], description: "Hold the post until a person approves it at approval.url." },
  dry_run: { type: "boolean", description: "Check everything without publishing. Returns ok, issues (each with a fix) and the exact text per network." },
  idempotency_key: str("Send the same key when retrying the same post, so it is never published twice."),
};

export const TOOLS = [
  {
    name: "list_accounts",
    description: "List the social accounts connected to this workspace. Use their ids in create_post. If the one you need is missing, call create_connect_link.",
    request: { method: "GET", path: "/v1/accounts", query: ["platform"] },
    input: { type: "object", properties: { platform: str('Only accounts on this network, e.g. "x".') } },
    readOnly: true,
  },
  {
    name: "list_platforms",
    description: "Which networks are available and what each supports: character and media limits, threads, polls, delete, metrics.",
    request: { method: "GET", path: "/v1/platforms" },
    input: { type: "object", properties: {} },
    readOnly: true,
  },
  {
    name: "create_connect_link",
    description: "Create a link the account owner opens to connect social accounts (they approve on the network's own page). Give them the url, then check list_accounts.",
    request: { method: "POST", path: "/v1/connect-links", body: ["platforms", "external_ref"] },
    input: { type: "object", properties: { platforms: ids('Networks to offer, e.g. ["x", "linkedin"]. Omit for all.'), external_ref: str("Your label for whose accounts these are.") } },
  },
  {
    name: "create_post",
    description:
      "Publish or schedule a post to one or more accounts and get one result per account. Run it with dry_run: true first and show the person the text per network. Every error includes a fix: act on it. Reuse idempotency_key when retrying.",
    request: { method: "POST", path: "/v1/posts", body: "*", defaults: { wait: true }, idempotency: true },
    input: { type: "object", properties: postFields, required: ["accounts"] },
  },
  {
    name: "create_posts",
    description: "Create up to 50 posts in one call, such as a week or month of scheduled content. Each is checked and created by itself; results come back per item.",
    request: { method: "POST", path: "/v1/posts/batch", body: "*", idempotency: true },
    input: { type: "object", properties: { posts: { type: "array", items: { type: "object", properties: postFields, required: ["accounts"] }, minItems: 1, maxItems: 50 }, dry_run: postFields.dry_run }, required: ["posts"] },
  },
  {
    name: "get_post",
    description: "A post's status and, per account, its link or error with a fix.",
    request: { method: "GET", path: "/v1/posts/{id}" },
    input: { type: "object", properties: { id: str("The post id (post_...).") }, required: ["id"] },
    readOnly: true,
  },
  {
    name: "list_posts",
    description: "Recent posts, newest first. Filter by status, e.g. scheduled or failed.",
    request: { method: "GET", path: "/v1/posts", query: ["status", "limit"] },
    input: { type: "object", properties: { status: { type: "string", enum: ["pending_approval", "scheduled", "publishing", "published", "partially_published", "failed", "canceled", "deleted"] }, limit: { type: "integer", minimum: 1, maximum: 100 } } },
    readOnly: true,
  },
  {
    name: "delete_post",
    description: "Delete a post everywhere it went out, or cancel it if it hasn't. Permanent: confirm with the person first. series: true also cancels the rest of a repeat series.",
    request: { method: "DELETE", path: "/v1/posts/{id}", query: ["accounts", "series"] },
    input: { type: "object", properties: { id: str("The post id."), accounts: ids("Only delete it from these accounts."), series: { type: "boolean" } }, required: ["id"] },
    destructive: true,
  },
  {
    name: "get_post_metrics",
    description: "Likes, reposts, replies, views and more for each published copy of a post, plus totals. Cached 15 minutes; X bills per read, so don't poll it in a loop.",
    request: { method: "GET", path: "/v1/posts/{id}/metrics" },
    input: { type: "object", properties: { id: str("The post id.") }, required: ["id"] },
    readOnly: true,
  },
  {
    name: "list_replies",
    description: "What people replied under each published copy of a post. Answer one with create_post (one account, reply_to, reply_to_comment). Show the person your answer first.",
    request: { method: "GET", path: "/v1/posts/{id}/replies" },
    input: { type: "object", properties: { id: str("The post id.") }, required: ["id"] },
    readOnly: true,
  },
  {
    name: "list_events",
    description: "What happened since you last looked: posts that failed, approvals, accounts needing reconnection. Pass the last_id from the previous call as after.",
    request: { method: "GET", path: "/v1/events", query: ["after", "types", "limit"] },
    input: { type: "object", properties: { after: str("An event id (evt_...)."), types: ids("Only these event types."), limit: { type: "integer", minimum: 1, maximum: 200 } } },
    readOnly: true,
  },
  {
    name: "list_reviews",
    description: "Google reviews of a Google Business Profile account (platform google_business): rating, text, author and the owner's reply, plus the average, total and how many are unanswered. Answer one with reply_to_review.",
    request: { method: "GET", path: "/v1/accounts/{account_id}/reviews" },
    input: { type: "object", properties: { account_id: str("A google_business account id (acc_...).") }, required: ["account_id"] },
    readOnly: true,
  },
  {
    name: "reply_to_review",
    description: "Post or replace the business's public reply to one Google review. Show the person the reply first. For health, legal or financial businesses never confirm the reviewer was a client.",
    request: { method: "POST", path: "/v1/accounts/{account_id}/reviews/{review_id}/reply", body: ["text"] },
    input: { type: "object", properties: { account_id: str("A google_business account id."), review_id: str("The review id from list_reviews."), text: str("The reply, up to 4,096 characters.") }, required: ["account_id", "review_id", "text"] },
  },
  {
    name: "delete_review_reply",
    description: "Remove the business's reply from one Google review. The review stays.",
    request: { method: "DELETE", path: "/v1/accounts/{account_id}/reviews/{review_id}/reply" },
    input: { type: "object", properties: { account_id: str("A google_business account id."), review_id: str("The review id.") }, required: ["account_id", "review_id"] },
    destructive: true,
  },
  {
    name: "get_business_profile",
    description: "A Google Business Profile's fields as Google has them: name, description, website, phone, address, categories, hours, special hours, Maps link, and edits waiting for approval.",
    request: { method: "GET", path: "/v1/accounts/{account_id}/profile" },
    input: { type: "object", properties: { account_id: str("A google_business account id.") }, required: ["account_id"] },
    readOnly: true,
  },
  {
    name: "update_business_profile",
    description:
      'Propose a change to a Google Business Profile\'s description, website, opening hours, special hours or additional categories (not name, address, phone or primary category). By default it waits for a person: give them approval_url, then check get_profile_edit. approval: "none" applies it now, only when the person asked. dry_run: true has Google check it without saving.',
    request: { method: "PATCH", path: "/v1/accounts/{account_id}/profile", body: "*" },
    input: {
      type: "object",
      properties: {
        account_id: str("A google_business account id."),
        description: str("The description, up to 750 characters, no links or phone numbers."),
        website: str("The website link."),
        regular_hours: { type: "array", description: 'Open hours per day; days left out are closed. Replaces all regular hours.', items: { type: "object", properties: { day: { type: "string", enum: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] }, open: str('"HH:MM", 24-hour.'), close: str('"HH:MM", 24-hour.') }, required: ["day", "open", "close"] } },
        special_hours: { type: "array", description: 'Holiday or one-off hours, e.g. [{"date": "2026-12-25", "closed": true}]. Replaces all special hours.', items: { type: "object", properties: { date: str("YYYY-MM-DD."), closed: { type: "boolean" }, open: str('"HH:MM".'), close: str('"HH:MM".') }, required: ["date"] } },
        additional_categories: ids('Additional categories by their name on Google, e.g. ["Family counselor"] (up to 9). Replaces the current list.'),
        approval: { type: "string", enum: ["required", "none"], description: '"required" (default) or "none".' },
        dry_run: { type: "boolean", description: "Have Google check the change without saving it." },
      },
      required: ["account_id"],
    },
  },
  {
    name: "get_profile_edit",
    description: "Where a proposed Google Business Profile change stands: pending_approval (with approval_url), applied (google_review_pending while Google checks it), rejected (with the person's note) or failed.",
    request: { method: "GET", path: "/v1/profile-edits/{id}" },
    input: { type: "object", properties: { id: str("The profile edit id (pe_...).") }, required: ["id"] },
    readOnly: true,
  },
  {
    name: "update_account",
    description:
      "Set or clear an account's external_ref: your label for which client or end user it belongs to. Accounts that share one are a client: queue links, the calendar, briefs and list_accounts group by it. Use it to group accounts that were connected without a label, or to move one to another client. null removes the label.",
    request: { method: "PATCH", path: "/v1/accounts/{id}", body: ["external_ref"] },
    input: { type: "object", properties: { id: str("The account id (acc_...)."), external_ref: { type: ["string", "null"], description: "The client label, or null to clear it." } }, required: ["id", "external_ref"] },
  },
  {
    name: "get_brief",
    description:
      "Read this before you draft posts: the owner's standing guidance (the voice, what to avoid, hashtags, when to ask for approval) for the workspace and, with external_ref, for one client. text joins the two in the order to apply them; null means none was written, so ask the person how they want to sound.",
    request: { method: "GET", path: "/v1/brief", query: ["external_ref"] },
    input: { type: "object", properties: { external_ref: str("Also return this client's brief (the accounts' external_ref).") } },
    readOnly: true,
  },
  {
    name: "set_brief",
    description:
      "Replace the workspace's brief, or one client's with external_ref. Use it when the person states a lasting preference (for example an approval note that says no exclamation marks), so later posts and other agents follow it. It replaces the whole text: call get_brief first and keep what still holds, then tell the person what you saved. An empty text removes the brief.",
    request: { method: "PATCH", path: "/v1/brief", body: ["text", "external_ref"] },
    input: { type: "object", properties: { text: str("The whole brief, up to 8,000 characters. Plain text or Markdown."), external_ref: str("The client this brief is for. Omit for the workspace's own brief.") }, required: ["text"] },
  },
  {
    name: "get_queue",
    description:
      'What a person reviews, in review order: needs_you (posts waiting for approval), going_out (scheduled, soonest first) and went_out (published or failed lately), plus needs_reconnect (accounts whose sign-in lapsed). Each post names who drafted, edited and approved it, so a client\'s change shows in last_edit. Use it to answer "what\'s going out this week?".',
    request: { method: "GET", path: "/v1/queue", query: ["external_ref", "days"] },
    input: { type: "object", properties: { external_ref: str("Only posts whose accounts all carry this external_ref (one client)."), days: { type: "integer", minimum: 1, maximum: 30, description: "How far back went_out reaches. Default 7." } } },
    readOnly: true,
  },
  {
    name: "get_calendar",
    description:
      "A month of posts by day: everything scheduled (waiting for approval or not) and everything that was published or failed. days maps each date in timezone to that day's post ids; posts has the details; unscheduled lists posts waiting for approval with no time yet. Use it to plan a month, to find days with nothing going out, or when the person asks what the month looks like. get_queue is better for what needs attention now.",
    request: { method: "GET", path: "/v1/calendar", query: ["month", "timezone", "external_ref"] },
    input: {
      type: "object",
      properties: {
        month: str('The month, "YYYY-MM". Default: the current month.'),
        timezone: str('IANA zone that decides where days begin, e.g. "America/Chicago". Default UTC. Ask the person for theirs.'),
        external_ref: str("Only posts whose accounts all carry this external_ref (one client)."),
      },
    },
    readOnly: true,
  },
  {
    name: "get_grid",
    description:
      "How an Instagram account's profile grid will look once queued posts go out. tiles run as the profile does, newest first: upcoming posts (state scheduled or needs_approval), then what is already on the profile. Check it before scheduling so neighbors look right together. To move an upcoming post, trade its scheduled_at with the neighbor named in swap_later or swap_earlier (update both posts). Three columns of 3:4 tiles, cropped from the center; stories and Reels kept out of the feed are not in the grid. Other networks answer grid_not_supported.",
    request: { method: "GET", path: "/v1/accounts/{account_id}/grid", query: ["limit"] },
    input: { type: "object", properties: { account_id: str("An Instagram account id (acc_...)."), limit: { type: "integer", minimum: 0, maximum: 30, description: "How many of the profile's existing posts to include. Default 12." } }, required: ["account_id"] },
    readOnly: true,
  },
  {
    name: "create_queue_link",
    description:
      "Make a page a client opens, with no account, to see what is going out on their accounts (with pictures and video) and approve, edit or cancel it. Give the url to the person who asked for it; anyone who has it can use it. Scope it with external_ref or account_ids so they see only their own accounts. What they do arrives in list_events as post.updated, post.approved and post.rejected.",
    request: { method: "POST", path: "/v1/queue-links", body: ["name", "external_ref", "account_ids", "access", "expires_in"] },
    input: {
      type: "object",
      properties: {
        name: str('Who the link is for, shown on the page and next to their edits, e.g. "Harbor Coffee".'),
        external_ref: str("Show only posts to accounts with this external_ref."),
        account_ids: ids("Show only posts to these accounts. Use this or external_ref; with neither, the link covers every account."),
        access: { type: "string", enum: ["view", "approve", "edit"], description: "view: read only. approve: approve or reject. edit (default): also change text and time, cancel, and edit the client's brief." },
        expires_in: { type: "integer", minimum: 3600, description: "Seconds until the link stops working. Omit for a link that works until it is revoked." },
      },
      required: ["name"],
    },
  },
  {
    name: "list_queue_links",
    description: "Queue links that are still on: who each is for, what it covers, its access, and when it was last opened.",
    request: { method: "GET", path: "/v1/queue-links" },
    input: { type: "object", properties: {} },
    readOnly: true,
  },
  {
    name: "revoke_queue_link",
    description: "Turn a queue link off: its URL stops working at once. Posts are not affected.",
    request: { method: "DELETE", path: "/v1/queue-links/{id}" },
    input: { type: "object", properties: { id: str("The queue link id (ql_...).") }, required: ["id"] },
    destructive: true,
  },
];

const json = JSON.stringify({ version: 1, tools: TOOLS }, null, 2) + "\n";
const here = new URL(".", import.meta.url).pathname;
for (const dest of ["tools.json", "../python/src/socialsforai/tools.json", "../ai-sdk/src/tools.json"]) {
  const path = here + dest;
  mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true });
  writeFileSync(path, json);
}
console.log(`[tools] ${TOOLS.length} tools written`);
