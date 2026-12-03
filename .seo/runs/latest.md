# SEO run: 2026-12-03

## What this run did
Nothing beat the bar today, so this was a measure-only run. The website code is in another repo, and every candidate that could change a page needs that repo. The useful result is the first real Google data for the site: Search Console is now connected (earlier run records said it wasn't). Over the last three months the site has 3 clicks on 1,541 impressions. The `/linkedin-api` page holds 830 of those impressions at an average position near 73, for broad queries like "linkedin api", "linkedin api php" and "linkedin api documentation" that LinkedIn's own docs dominate. Rewriting that page would not move it. I saved the baseline so later runs can see trends.

## Verified
- Truth check: 10 rules, 0 contradictions.
- Live `/v1/platforms` matches README and SKILL.md. Threads, Facebook, Instagram, YouTube, TikTok and Pinterest are in review.
- Pricing in README and SKILL.md matches the live pricing.md (Free 3 accounts and 100 posts; Pro $10 for 10 accounts, then $1 each).
- Health diff over 48 pages: 0 broken or redirecting links. Two known issues remain: 47 of 48 sitemap lastmod dates share 2026-11-01, and `/`, `/privacy` and `/terms` share one meta description.
- Not checked: Bing, GA4, URL inspection, answer-engine panel, SERP and backlink panels (on cadence, $0 spent), and the fetch of main for a newer run record (blocked in this sandbox). The saved Search Console query file is partial (200 of more than 200 rows). No build applies because no code changed.

## Left for the next run
- A full Search Console query pull and URL inspection of `/linkedin-api`, `/instagram-api` and `/mcp`.
- Re-running the census once the data has a prior 28-day window to compare against.
- Re-reading the Postiz, Zernio, Post Bridge and Blotato prices, which are dated 2026-11-19.
- All website-repo work below.

## Decisions waiting on you
- **Website-repo work is stuck without repo access (NY-18, NY-19, NY-20, NY-21).** It covers the MCP comparison page, the agency-cost page, an Ayrshare alternative page, and the price fix on `/vs/ayrshare`, which still says "Pro is $29 for 25". Options: (a) give the worker the website repo; (b) keep it writing markdown briefs only. Recommend (a), since the briefs are drafted and waiting. Reply with a letter. (NY-18)
- **The sitemap and `/privacy` and `/terms` meta descriptions need a fix in the website repo.** The sitemap build stamps one date on every URL, and three pages share one description. Options: (a) apply the fix there; (b) ignore. Recommend (a). (NY-3)
- **The `/instagram-api` meta description should say Instagram is in review on SocialsForAI.** Optional; the page body is correct. (NY-8)
- **Open owner tasks only a person can do:** confirm the positioning sentence and any proprietary data (NY-2, NY-9), and send the Product Hunt, AlternativeTo, SaaSHub, directory and roundup-outreach briefs (NY-4 through NY-7, NY-10 through NY-17). Reply "sent" with the brief id as each goes out.

## How it ended
Committed on `seo/daily`, not pushed. Spend: $0 of $2.00. The run record is at `.seo/runs/2026-12-03-0000.md`.
