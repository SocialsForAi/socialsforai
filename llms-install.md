# Install SocialsForAI (for Cline and other coding agents)

SocialsForAI is a hosted MCP server and HTTP API for publishing and scheduling social posts. There is nothing to build or run locally.

## 1. Add the MCP server

Remote server, Streamable HTTP, OAuth sign-in:

```json
{
  "mcpServers": {
    "socialsforai": {
      "type": "streamableHttp",
      "url": "https://socialsforai.com/api/mcp"
    }
  }
}
```

On first use the client opens a browser window so the user can sign in or create a workspace. No API key is pasted into the config.

## 2. Connect a social account

A person has to approve each social account through a connect link. Ask the agent to list connected accounts and to create a connect link for the network the user wants. Networks currently supported: https://socialsforai.com/v1/platforms

## 3. Use it

1. Do a dry run first and show the user the exact text.
2. Publish only text the user has seen, unless they asked for unattended posting.
3. When retrying, reuse the same idempotency key so a post is never sent twice.

The full workflow (keys, approvals, metrics, errors) is in `skills/socialsforai/SKILL.md`. Plans and prices: https://socialsforai.com/pricing.md

## Without MCP

```
npx @socialsforai/cli --help
```

HTTP reference: https://socialsforai.com/llms.txt and https://socialsforai.com/openapi.json
