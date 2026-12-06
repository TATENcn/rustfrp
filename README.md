<div align="center">

# RustFRP

**Self-hosted web console for FRP: configure, run, and monitor frpc/frps reverse proxy tunnels from one place.**

No hand-written TOML files, no juggling frpc/frps processes.

[![License](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Rust](https://img.shields.io/badge/Rust-1.95%2B-orange.svg)](Cargo.toml)
[![CI](https://github.com/TATENcn/rustfrp/actions/workflows/webui-ci.yml/badge.svg)](https://github.com/TATENcn/rustfrp/actions/workflows/webui-ci.yml)

[Quick start](#quick-start) · [Features](#features) · [Architecture](#architecture) · [Deployment](deploy/compose/README.md) · [Development docs](AGENTS/README.md) · [Contributing](CONTRIBUTING.md)

</div>

RustFRP is an FRP management and operations tool for homelabs, small teams, and anyone running reverse proxy tunnels. It keeps servers, proxies, bindings, and visitors in SQLite, generates standard FRP TOML on demand, and handles installation, startup, hot reload, crash recovery, and observability for native frpc and frps.

RustFRP does not modify the FRP protocol and does not sit in the data path. Existing modern-format `frpc.toml` files import directly; the tunnel itself is still handled by upstream frpc/frps.

## Screenshots

![RustFRP dashboard: resource trends, running processes, and per-server traffic](docs/images/webui-dashboard.png)

<details>
<summary>Server configuration and proxy rules</summary>

Each server can pin its own frpc version or follow the system default.

![Server configuration](docs/images/webui-servers.png)

![Proxy rules](docs/images/webui-proxies.png)

</details>

<details>
<summary>Proxy assignments and instance management</summary>

Start, stop, restart, or hot-reload frpc per server.

![Proxy assignments](docs/images/webui-proxy-assignments.png)

</details>

<details>
<summary>frpc version downloads</summary>

Fetch the official release list, download multiple versions concurrently, and track progress per card. Installation and activation are separate steps; sources include GitHub, GHFast, GH-Proxy, and custom HTTPS mirrors.

![FRP version downloads](docs/images/webui-versions.png)

</details>

<details>
<summary>Log console</summary>

Switch instances, filter stdout/stderr, search, adjust line counts, copy, and download — with terminal colors preserved.

![Log console](docs/images/webui-logs.png)

</details>

## Why RustFRP

- **One place for configuration** — manage servers, proxies, bindings, and visitors in a bilingual web UI; SQLite is the single source of truth.
- **Run many frpc instances at once** — one process per server profile; a failed tunnel does not take down the others.
- **Stay compatible with upstream FRP** — standard TOML output, import support, no private tunnel protocol.
- **Install versions on demand** — the console starts without frpc; installs are verified against official SHA256 checksums, and each server can pin a version.
- **See where traffic goes** — per-second sampling with per-upstream, per-proxy, and per-interface views.
- **Built to stay up** — hot reload, graceful shutdown, crash recovery, exponential backoff, and structured failure diagnostics.
- **Optional central operations** — manage remote frps through Control/Agent and integrate Prometheus, Grafana, and Alertmanager.
- **Extend when needed** — REST API with token/scope auth and an optional sandboxed WASM plugin runtime (off by default).

## Features

| Area | Capabilities |
| --- | --- |
| Configuration | Profiles, proxies, bindings, visitors, multi-environment setup; batch TCP/UDP mappings; port conflict checks |
| FRP protocol | TCP, UDP, HTTP, HTTPS, STCP, XTCP, SUDP, TCPMUX; token, OIDC, `user`, `serverUser` |
| Process supervision | Start, stop, restart, hot reload, graceful shutdown, crash recovery, repeated-failure grouping |
| Version management | Linux, Windows, macOS on x86_64/arm64; release list and concurrent background downloads with progress; official, GHFast, GH-Proxy, or custom HTTPS sources; per-server version pinning; checksum verification |
| Migration and backup | Transactional import of modern `frpc.toml`; consistent SQLite backup export |
| Server management | Agent pulls configuration, ETag caching, `frps verify` validation, atomic switch with rollback |
| Observability | Resource trends and running-process sidebar; three traffic views; log filtering; optional Prometheus/Grafana |
| TLS certificates | Domain certificates for HTTPS proxies: PEM paste, local paths, webhook push, Certd/URL pull; encrypted storage, atomic writes, per-binding plugin paths |
| API and extensions | REST API, token/scope auth, per-token tenant isolation, optional WASM plugins |

## Architecture

The core loop is **SQLite holds desired state → TOML is generated and validated → native frpc/frps forwards traffic**. The web UI and REST API handle management; the daemon owns local process lifecycle. Control/Agent and monitoring components are optional and never block the existing FRP data plane.

![RustFRP architecture](docs/images/rustfrp-architecture.svg)

Design constraints and architecture decisions: [Architecture design](AGENTS/01-ARCHITECTURE.md).

## Quick start

### Docker (single container)

Image `v0.7.1` (Linux amd64/arm64):

```bash
export RUSTFRP_API_TOKEN="$(openssl rand -hex 32)"
# Keep this token; you will use it to sign in
printf '%s\n' "$RUSTFRP_API_TOKEN"

docker run -d --name rustfrp --restart unless-stopped \
  -p 127.0.0.1:7900:7900 \
  -v rustfrp-data:/data \
  -e RUSTFRP_API_TOKEN \
  ghcr.io/tatencn/rustfrp:0.7.1
```

Open <http://127.0.0.1:7900/> and enter the token. The container does not download frpc by default; the UI, configuration editor, and management API all work before frpc is installed. Data lives in the `rustfrp-data` volume.

1. Open **Operations → Version downloads**, pick a source, and download a version. Optionally set it as the system default.
2. Add an frps connection under **Server configuration**; pin an frpc version for that server if needed.
3. Create local service mappings under **Proxy rules**, then assign proxies to servers under **Proxy assignments**.
4. Start the instance, check logs and traffic, and verify the mapped address.

The published port binds to localhost only. For remote access, use an SSH tunnel or a TLS reverse proxy. Inside the container, `127.0.0.1` refers to the container itself; use a host address reachable from the container when exposing host services.

### Docker Compose (with monitoring)

For frps, Control, Prometheus, Grafana, and Alertmanager, run from the repository root:

```bash
mkdir -p deploy/compose/secrets
openssl rand -hex 32 > deploy/compose/secrets/rustfrp_api_token.txt
export GRAFANA_ADMIN_PASSWORD='replace-with-a-long-password'
docker compose up -d --build
```

| Service | Default address | Purpose |
| --- | --- | --- |
| RustFRP | <http://127.0.0.1:7900/> | Configure and manage FRP |
| Grafana | <http://127.0.0.1:3001/> | Central monitoring dashboards |
| Prometheus | <http://127.0.0.1:9090/> | Query metrics |
| Alertmanager | <http://127.0.0.1:9093/> | View and manage alerts |

Compose starts the daemon, frps, control, and monitoring components. Databases, runtime configuration, FRP binaries, and logs live in volumes. See [Compose deployment](deploy/compose/README.md) for adding nodes, changing ports, and production notes.

### From source

Requires Rust 1.95+, Bun, and Just. The management service starts without frpc or a download source; frpc is only needed to build tunnels, and you still need a reachable frps.

```bash
# Terminal 1: daemon with embedded web UI and HTTP API
just dev-daemon

# Terminal 2: frontend hot reload
just dev-webui
```

Or run the daemon directly:

```bash
cargo run -p rustfrp-daemon -- \
  --config-dir ~/.rustfrp/runtime \
  --db-path ~/.rustfrp/config.db \
  --api-listen 127.0.0.1:7900 \
  --api-token <token>
```

Then open <http://127.0.0.1:7900/> and follow the install → server → assignment flow above.

## Configuration import and backup

The system status page imports modern `frpc.toml` in one database transaction, covering profiles, proxies, bindings, and visitors. A failed import leaves no partial configuration. Duplicate profile names are renamed safely; proxy and visitor names stay unchanged.

The same page exports a consistent SQLite backup. Backups contain the API token and other secrets — treat them as key material.

```text
POST /api/v1/config/import
GET  /api/v1/config/export
```

## FRP binaries and version management

Download versions on demand under **Operations → Version downloads**. The release list comes from the official GitHub API with archive size, download count, and publish date. Multiple downloads run concurrently, each with its own progress bar and error message. Installing a version does not change the default or restart instances. Versions are stored under `versions/<version>/<platform>/`.

- **Download sources** — official GitHub, GHFast (`ghfast.top`), GH-Proxy, or a custom HTTPS URL. Mirrors only serve release archives; SHA256 still comes from the official source, and installs stop on fetch or checksum failure.
- **Per-server versions** — each server profile owns one frpc process, shared by its proxies. Use the version button in the server list to pin a version or follow the system default, then choose **Restart and apply version**.
- **System default** — switching the default restarts only instances that follow it; pinned instances are untouched. A failed switch restores the previous default and recovers affected processes.
- **Deletion protection** — versions referenced by configuration, set as default, or still running cannot be deleted.

The management service starts offline by default. The legacy `--no-auto-download` / `RUSTFRP_NO_AUTO_DOWNLOAD=true` flags remain accepted; only explicit `--auto-download` / `RUSTFRP_AUTO_DOWNLOAD=true` downloads at startup, optionally for `RUSTFRP_FRP_VERSION`, and startup may wait on the network.

See [frpc versions and install sources](docs/frpc-versions.md).

## Traffic and resource monitoring

The dashboard shows CPU and memory trends, with running instances and recent failures on the right. Network traffic is **sampled every second in the background and refreshed every five seconds in the UI**, with three independent views:

| View | What it shows |
| --- | --- |
| Upstream server | TCP send/receive rates and interval totals for all or one server in the current environment, including heartbeat and encryption overhead |
| Local proxy | Per-server and per-proxy totals, including aggregation of the same proxy across servers |
| System interface | Traffic in the daemon's network namespace, filterable by egress interface |

History is memory-only: up to the last hour, 36,000 samples per class shared across objects, cleared on restart. Interval totals include valid samples only.

Upstream sampling currently covers direct TCP, WebSocket, and WSS on Linux; short-lived connections may be missed, and UDP/QUIC are not covered. See [Traffic monitoring](docs/traffic-monitoring.md) for scope, direction, and troubleshooting.

## TLS certificates

HTTPS proxy certificates live on the frpc side: frps routes by SNI without terminating TLS, so the certificate must be present on that machine and readable by the `https2http` / `https2https` / `tls2raw` plugin's `crtPath` / `keyPath`.

Certificates are keyed by domain, and one domain can hold multiple material versions; the most recently imported one is active. Each certificate has a derived status: `active`, `expiring_soon` (within 30 days), `expired`, `not_yet_valid`, or `pending` (configured without material). Only the first two are written to disk; expired or missing certificates are rejected at apply time rather than overwriting working files.

Updates are attached to the certificate: push tokens or automatic pulls can be moved, replaced, or prioritized between certificates. The daemon checks automatic pulls daily, and after import writes the certificate to bound proxies' paths and restarts the corresponding frpc process (`frpc reload` does not re-read TLS certificates). A pulled certificate must cover the configured domain.

The push endpoint is a platform-level setting under **System status → Certificate channels**. It listens on `127.0.0.1:7901` by default, and the same routes are exposed on the control API. Every request requires `X-Cert-Ingest-Token`, and every SAN must fall within the token's allowed domains.

## Optional frps Agent

Control serves `<node-id>.toml` read-only from a template directory; the Agent pulls with a Bearer token. A candidate configuration is atomically swapped only after TOML checks and `frps verify` pass. If Control is unreachable, the Agent keeps the last valid cache. Agent exit does not stop frps, and a restart reattaches through the PID file.

```bash
export RUSTFRP_AGENT_TOKEN='replace-with-a-long-random-token'

# Control
cargo run -p rustfrp-control -- \
  --templates-dir ./deploy/agent/templates \
  --targets ./targets.json

# frps node; downloads and verifies official frps when --frps-path is omitted
cargo run -p rustfrp-agent -- \
  --node-id edge-1 \
  --control-url http://control.example.com:3000
```

The template pull API supports ETag/`If-None-Match`. Put a TLS reverse proxy in front of Control in production.

## Project layout

```text
crates/
├── client/           # SQLite CRUD, TOML generation, process supervision
├── rustfrp-bin/      # FRP download, verification, extraction, version management
├── rustfrp-daemon/   # HTTP API, embedded web UI, local management entry point
├── rustfrp-sdk/      # Plugin SDK
├── common/           # Logging, signals, errors, plugin runtime
└── server/
    ├── control/      # Metrics scraping and Agent template API
    └── agent/        # frps config pull, validation, cache, process supervision
plugins/
├── webui/            # React + Astryx + Vite management UI
└── official/         # Official reference WASM plugins
```

## Development and testing

On Linux, the Bun development manager builds the web UI and daemon and serves local and LAN HTTPS previews:

```bash
bun run mode:start    # build and start in the background
bun run mode:status   # show addresses, health, disk usage
bun run mode:reload   # rebuild and restart
bun run mode:clean    # preview reclaimable cache (--execute to delete)
bun run mode:stop     # stop, keep data
bun run mode:help     # grouped help
```

The first visit needs the local self-signed certificate trusted, plus the token from `.local/mode/api-token`. Developer settings live in the ignored `.local/mode.json`; the manager uses a separate development database. See the [Bun development guide](docs/development-mode.md) for commands, disk policy, isolation, and certificate trust.

```bash
just test-fast             # fast unit tests
just test-all              # full suite, including integration tests
just lint                  # rustfmt --check + clippy
just dev-webui             # frontend dev mode
just build-release         # release build
bash scripts/e2e-local.sh  # local end-to-end test with dual frps + dual frpc
```

The default development branch is `dev`. Branch from `dev` and open pull requests against `dev`; only release PRs merge into `main`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentation

- [frpc versions and install sources](docs/frpc-versions.md)
- [Hot reload and per-proxy state](docs/hot-reload.md)
- [Traffic monitoring](docs/traffic-monitoring.md)
- [Bun development guide](docs/development-mode.md)
- [Architecture and ADRs](AGENTS/01-ARCHITECTURE.md)
- [Hard constraints](AGENTS/02-CONSTRAINTS.md)
- [Development standards](AGENTS/03-DEVELOPMENT.md)
- [CI/CD and releases](AGENTS/05-CICD.md)
- [Deployment guide](AGENTS/06-DEPLOYMENT.md)
- [UI design](AGENTS/07-UI-DESIGN.md)
- [Security design](AGENTS/08-SECURITY.md)

## License

[AGPL-3.0-only](LICENSE) © RustFRP contributors
