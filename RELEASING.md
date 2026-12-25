# Releasing the packages

The CLI (`@socialsforai/cli`), SDK (`@socialsforai/sdk`), AI SDK (`@socialsforai/ai-sdk`) and Python package (`socialsforai`) are published by the **Publish packages** GitHub Action, with no tokens or one-time codes.

1. Bump `version` in the package's `package.json` (or `python/pyproject.toml`), and in `server.json` if the MCP Registry listing should change. Merge to `main`.
2. Run the action: Actions → Publish packages → Run workflow, or `gh workflow run publish-packages.yml -f packages=all`.
   It publishes each package whose version isn't on npm or PyPI yet, after its tests pass, and skips the rest.
3. For the MCP Registry listing, run **Publish to MCP Registry** the same way (`gh workflow run publish-mcp.yml`).

## How it signs in

Trusted publishing: npm and PyPI accept the workflow itself through GitHub's OIDC token. It is registered once on each site with owner `SocialsForAi`, repository `socialsforai`, workflow `publish-packages.yml`, environment `release`:

- PyPI: pypi.org → `socialsforai` → Manage → Publishing → add a GitHub publisher.
- npm: npmjs.com → each of the three packages → Settings → Trusted publisher → GitHub Actions, and under Allowed actions tick **npm publish** (new entries allow only staged publishing, which makes this workflow fail with "403 OIDC permission denied").

The `release` environment (repository Settings → Environments) can require a reviewer, so a run waits for a person to approve it before anything is published.

`repository.url` in each `package.json` must name `github.com/SocialsForAi/socialsforai` exactly as GitHub spells it; npm compares it with the workflow's repository.
