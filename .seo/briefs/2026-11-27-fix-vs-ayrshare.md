# Fix brief: /vs/ayrshare carries a retired price and a contradictory network count (2026-11-27)

Page: https://socialsforai.com/vs/ayrshare (website repo, not this repo). Targets agent query "Ayrshare pricing Business plan profiles X LinkedIn Bluesky API".

1. The short-answer paragraph quotes the retired $29 tier for 25 accounts ("Free covers 3 active accounts and Pro ... for 25"). Live pricing (pricing.md, 2026-11-27): Pro is now (pricing v6, 2026-12-04) $20 for 20 active accounts, then $1 each, so 25 accounts = $25. Replace with "Pro is $20 for 20 accounts, then $1 each."
2. Network count (corrected 2026-11-30): the page lists nine names in the short answer, a later caveat says "eight live", and the feature table says "5 live". As of 2026-11-30 the homepage, llms.txt and GET /v1/platforms all list nine live networks: X, Bluesky, LinkedIn, Mastodon, Telegram, Discord, Slack, Nostr and DEV (dev.to). Use nine everywhere, or point to /v1/platforms. (The earlier version of this item said to drop dev.to; that was right on 2026-11-27 and is stale now.)
3. Ayrshare side re-verified 2026-11-27 against ayrshare.com/pricing.md: Premium $149 (up to 14 accounts), Launch $299 (up to 140 accounts = 10 profiles), Business from $599, Max Pack $300/mo, Enterprise custom. Matches the page. The "read 2026-11-01" stamps can move to 2026-11-27.
4. Demand: the query names "Business plan". The page states Business only as "from $599 for 30"; add one sentence that says "Business plan" with the per-profile overage already in the table.
