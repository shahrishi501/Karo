# Karo pre-deployment security review

Local review on 29 December 2026. No deployment, remote account changes or live provider writes were performed. The results apply to this working tree and local production preview.

## Results

| Check | Result |
| --- | --- |
| Next.js production build and TypeScript | Passed |
| npm audit and pip-audit | No known advisories reported for the npm tree or exported Python runtime dependencies |
| Python application security lint | Ruff S checks passed |
| Backend suite | 115 passed, including service authentication, voice ticket consumption and expiration |
| Browser and server policy unit tests | 14 passed, including all nine allowed MCP operations |
| Local production preview | Five signed-out redirects, eight protected API responses, private empty chat state and response headers passed |
| Temporary PostgreSQL | 16 checks passed for owner and non-owner access using eight SQL statements from the application |
| Git and browser artifact checks | No matches for the configured secret patterns or known local secret values across three reachable commits, working files and generated static browser assets |

The Git check is a text and byte pattern screen. It cannot identify every credential, review screenshot contents or attest to remote forks, logs, caches or deleted Git refs. Local environment files are ignored. The development skills and existing Hallmark artifacts remain tracked. Review them before making a repository public. The Vercel exclusion file is for deployment packaging only.

## Changes

- Added stricter Git exclusions and a Vercel exclusion list. Kept both environment example files visible.
- Added same-origin checks for agenda writes and assistant calls, with an optional fixed public origin for reverse proxies.
- Restricted Google MCP arguments to the operations and ranges used by the app. Added a 256 KiB request limit and the same per-user burst guard used by chat. This in-memory guard is per instance.
- Limited service worker storage to immutable Next static assets and evicted the previous cache on activation.
- Added framing, MIME type, referrer, browser permissions and baseline content security headers. The policy does not restrict scripts with nonces.

## Repeat locally

Run from the repository root with Node 22.23 or newer, Python, uv and PostgreSQL command-line tools installed. Use only disposable fixtures for security checks.

```sh
npm audit
uv export --directory backend --locked --no-dev --no-hashes --no-emit-project --format requirements-txt | uvx pip-audit --no-deps --disable-pip -r -
npm run test:backend
backend/.venv/bin/ruff check backend/app --select S
backend/.venv/bin/python scripts/check-isolation.py
node --experimental-strip-types --test scripts/security.test.mjs
npm run build
python3 scripts/check-secrets.py
npm run preview
```

With the preview running, use a second terminal for `node scripts/check-preview.mjs`. The preview script targets loopback port 3138. The isolation script starts a temporary PostgreSQL cluster on a private Unix socket with TCP disabled. Its test schema uses a synthetic user table. It does not verify Neon Auth or database role permissions.

## Release checks on the intended hosts

1. Configure the frontend with the exact HTTPS origin in APP_ORIGIN, an HTTPS INTELLIGENCE_URL and a WSS NEXT_PUBLIC_VOICE_SOCKET ending in /live-voice. Put fresh, matching INTELLIGENCE_TOKEN values only in server environments. Set an independent NEON_AUTH_COOKIE_SECRET. Keep the Sarvam key only on the Python service. Use a dedicated backend database role limited to the quota table.
2. Set the Google agent client's authorized JavaScript origins and Neon trusted domains to the intended app origin. Verify sign-in, logout, session expiry and account switching with two disposable accounts. Confirm Google consent and read-only Gmail access separately. Check data isolation across all features using those accounts.
3. Confirm TLS, HSTS, cookie flags, private response caching and origin enforcement on the actual hosts. Run with one Python worker while voice tickets live in process. Test WebSocket connectivity, reconnection and voice quota handling.
4. Check provider quotas and log redaction. Configure shared rate limits before scaling beyond one instance. Validate the deployment artifact excludes local environment files, development tools, browser recordings and credentials. Test service worker updates and logout on a previously used browser.
5. Recheck dependencies on release day. This review does not certify the hosted environment or constitute an independent penetration test.
