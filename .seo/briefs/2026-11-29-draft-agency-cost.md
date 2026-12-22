# Draft page: social media posting API cost for an agency (2026-11-29)

Not published. The website repo is not visible to this worker, so this is a ready-to-paste draft. Proposed owner URL: `/pricing/agencies`. It must be linked from `/pricing`, `/vs/upload-post` and `/vs/ayrshare` (the page needs two inbound links, one from a hub).

**Demand evidence (dated):** distribution eval handoff 2026-11-26. Agent query 3, "cheapest social media posting API for agencies multi-profile pricing", retrieved none of our pages in 24 runs. Agents read the Upload-Post agencies page and Planable, and we lost the shortlist 0 of 2 to Upload-Post's flat pricing.

**Information gain (one sentence):** the page gives the monthly cost of the same agency (N clients on M networks) at six services, with the exact client count at which Upload-Post becomes cheaper than us, instead of a pricing grid with no crossover.

**Title:** Social media posting API cost for agencies: 12 clients on 3 networks
**Meta description:** What 12 clients on 3 networks costs per month on SocialsForAI, Upload-Post, Postiz, Post Bridge, Blotato, Zernio and Ayrshare. Where we are cheaper and where we are not.

## Short answer (top of page, extractable)
An agency with 12 clients on 3 networks each has 36 active accounts. On SocialsForAI that is $36 a month (Pro: $10 for 10 active accounts, then $1 per extra active account, or $100/yr; pricing v7, 2026-12-21. Break-even vs Upload-Post must be recomputed before publishing: the "about 16 clients x 3 networks" figure was derived at the old $10 price). Upload-Post quotes $49 for the same agency (12 profiles: Basic plus a 10-profile pack). Postiz $99, Post Bridge $99, Blotato $97, Zernio $126, Ayrshare $599. We bill only accounts that posted in the month; most others bill every connected account or profile.

Source for all rows: `GET https://socialsforai.com/v1/pricing?clients=12&networks=3` (live 2026-11-29), competitor prices read from each company's pricing page on 2026-11-19. RE-READ every competitor page before publishing; the snapshot is 10 days old.

## Table (values from the live endpoint, 2026-11-29)
| Setup | SocialsForAI | Upload-Post | Postiz | Post Bridge | Blotato | Zernio | Ayrshare | Cheapest |
|---|---|---|---|---|---|---|---|---|
| 12 clients x 3 networks (36 accounts) | $36 | $49 | $99 | $99 | $97 | $126 | $599 | SocialsForAI |
| 20 clients x 3 networks (60 accounts) | $60 | $50 | $99 | $99 | $499 | $198 | $599 | Upload-Post |
| 40 clients x 4 networks (160 accounts) | $160 | $85 | custom | $160 | custom | $378 | $688.90 | Upload-Post |

With 40 X posts a month at 12 clients the quote is unchanged for us ($36): Pro's included X credit ($2) covers the $0.60 of X fees.

## Where Upload-Post wins (required, three honest tradeoffs)
1. **Past about 16 clients on 3 networks, Upload-Post is cheaper.** It prices per client profile (one profile holds an account on every network), so its price barely moves as networks per client grow; ours is $1 per extra account. From the quotes: Upload-Post is $50 for up to 25 profiles, and we cross $50 at 48 accounts, which is 16 clients x 3 networks. VERIFY the crossover by calling the endpoint with `clients=16`, `17` before publishing.
2. **Networks in review with us.** Threads, Instagram, Facebook, TikTok and YouTube are in review (confirm at `/v1/platforms`). An agency that must post client content to Instagram or TikTok today needs a service where those are live.
3. **Young product.** Upload-Post and Ayrshare have longer track records and larger customer lists; we are API- and agent-first with an approval gate, not a client-reporting suite. (Do not claim anything about their feature sets without a dated source.)

## Sections
1. Short answer (above).
2. The 12-client table, then "Price your own agency": embed `GET /v1/pricing?clients=N&networks=M` and the MCP tool `estimate_cost`.
3. How we count: an active account is a connected account that published at least one post that month; connected-but-idle accounts are free. Per-client profile pricing versus per-account pricing, in two sentences.
4. Who should pick which: pick us under about 16 clients x 3 networks, or if client accounts post irregularly, or if an agent must post with human approval and scoped per-client keys. Pick Upload-Post above that.
5. Agency workflow facts (all in truth.md): clients' accounts connect through a connect link a person approves, so the agent never sees a password; scoped sub-agent keys per account with a daily post limit; dry run before publishing; idempotency key on retries.
6. FAQ: "Can my agent connect the client accounts itself?" (no, a person approves each); "Can the agent pay?" (no, it requests an upgrade link, a person pays through Stripe Checkout); "Is there a free plan?" (yes, 3 active accounts and 100 posts a month).

## Rules for the editor
- Never quote the retired Hobby, Growth or Scale tiers or the old $29 Pro price. They are retired.
- Do not add AggregateRating or review schema.
- If Upload-Post's prices changed, rewrite the crossover sentence; the endpoint's `competitor_prices_checked` field says which date the snapshot is.

last_verified 2026-12-02: Ayrshare (Premium $149, Business from $599) and Upload-Post (Basic $24 + 10-profile pack $25 = $49; Professional $50 + 15-pack $35 = $85; Business $438) re-read from their own pricing pages; unchanged since the 2026-11-19 snapshot. Postiz, Zernio, Post Bridge and Blotato not re-read. Upload-Post's page also shows annual-billing headline figures ($16/$33/$118/$350) next to the monthly ones used here.
