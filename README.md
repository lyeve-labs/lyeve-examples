# LyEve examples

Runnable applications built on LyEve. Every one boots against a real engine,
provisions its own content types, seeds its own data, and serves pages you can
open.

Nothing here is a sketch. Every example runs against the published engine, the
recipe every app follows was verified by executing it, and the traps that recipe
warns about were each reproduced before they were written down.

## Start here

You need Docker, Node 26, pnpm 11 (the versions `mise.toml` pins) and curl.
Install with pnpm only. An install through any other package manager stops
before it writes anything.

1. Boot the stack:

       make up

   It pulls the published engine image, starts Postgres on port 4400, starts
   the engine, creates the first admin and writes `.env` for the apps. The
   image pulls without an account and runs at the free tier with no license.
   The engine runs on the host network, and the stack is checked on Linux
   only.
   It ends with `ok stack is up`, the admin API on `http://localhost:4401` and
   the public API on `http://localhost:4402`. When Docker or curl is missing,
   it stops and names what is missing. The image tag is pinned in
   `platform/scripts/lib.sh`, and `LYEVE_ENGINE_IMAGE` runs another one.

   `make up LYEVE_DB=mysql` runs the engine on MySQL 8.4 on port 4403, and
   `make up LYEVE_DB=mssql` on SQL Server 2022 on port 4404. Each database
   has its own container and its own first admin, so switching back keeps
   the data of the others. Run `make setup` again after a switch, with the
   same `LYEVE_DB` on every `make up` and `make fresh`. `make down` stops
   whichever database runs.

2. Read which examples run free. The [table below](#the-examples) marks the
   ones that need a paid capability. Their setup or their pages refuse, and
   the others are not affected.

3. Install the dependencies of every example at once:

       make install

4. Provision and seed every example, one at a time:

       make setup

   An example that fails does not stop the others. The failures are listed
   at the end, and the target then fails. At the free tier the engine allows
   five sign-ins per address every fifteen minutes, and every example signs
   in, so a full run waits for the limit and takes about an hour.

5. Run one app:

       make dev-blog

   The blog answers on `http://localhost:5173`. Each app has its own port,
   and `make bench-list` prints them all.

6. Serve every app at once:

       make build
       make preview

   Each built app gets a port from 4700 up. `make preview-stop` stops them,
   and `make down` stops the engine and the database. Each app signs in on
   its first request, so at the free tier the first page of an app opened
   after the first five can wait a few minutes for the sign-in limit.

### Building the engine with a license

The examples that need a paid capability run on an engine built from source
with a development license:

    export LYEVE_LICENSE_KEY=<your-license>
    export LICENSE_PUBLIC_KEY_HEX=<its-public-key>
    make up LYEVE_ENGINE=source

This needs Go 1.27 and a `lyeve-core` checkout beside this repo (or set
`LYEVE_CORE_SRC` to one), with the plugin modules its build needs. It builds
the engine and its 53 plugins, links the license key into the build and stops
when the engine boots without the license. The first build takes a few
minutes. Later ones come from the Go build cache. `LYEVE_ENGINE_BIN` runs a
binary built elsewhere instead, linked with the same key. This repository
issues no licenses.

A feature the license lacks does not stop the stack. A plugin outside the
free set, such as search, graphql, audit or pii-mask, does not start, so its
routes answer 404. A plugin that does start refuses only its paid routes, with
a 402 that names the capability.

Measuring is a choice rather than a sweep:

    make bench-list             # every target, and what each one measures
    make bench APP=blog         # the pages a visitor waits for
    make bench ENGINE=blog      # the engine behind those pages
    make bench PROFILE=courses  # a full benchmark workload, seeded and driven

A profile comes from a checkout of the `benchmarks` repository beside this one,
or from the one `LYEVE_BENCHMARKS` names.

## The examples

| Example | What it proves | Free tier |
|---|---|---|
| [blog](apps/blog/) | Relations, `populate`, full-text search, media. The reference implementation. | needs `search` |
| [docs-portal](apps/docs-portal/) | Hierarchical content and a page tree the app builds itself. | needs `search` |
| [company-ops](apps/company-ops/) | A help desk a model triages in flows, with tours of AI, debugging and an agent over MCP. | runs |
| [company-site](apps/company-site/) | A contact form on the schema plugin's forms preset, and a generated sitemap. | runs |
| [marketplace](apps/marketplace/) | Multi-relation catalog, filtering, and what the engine cannot filter. | runs |
| [booking](apps/booking/) | Scheduling modeled entirely in the application, and why it is not race-free. | runs |
| [subscription-gating](apps/subscription-gating/) | Gating content on entitlements and receiving provider webhooks. | runs |
| [saas-multitenant](apps/saas-multitenant/) | Tenant provisioning, scoped API keys, usage metering. | needs `multitenant-provisioning` |
| [helpdesk](apps/helpdesk/) | Ticket status workflow and threaded replies. | runs |
| [events-ticketing](apps/events-ticketing/) | Capacity as application state. | runs |
| [lms-courses](apps/lms-courses/) | Three levels of nesting and walking relations upward. | runs |
| [jobs-board](apps/jobs-board/) | Public submissions with a file upload. | needs `search` for its search box |
| [community-forum](apps/community-forum/) | Threaded discussion and a moderation queue on the schema plugin's comments preset. | runs |
| [multi-language-site](apps/multi-language-site/) | Per-entry translations, locale fallback and translation status. | needs more than two locales |
| [realtime-feed](apps/realtime-feed/) | A live status board pushed over the events stream, with no credential in the browser. | runs |
| [webhook-integrations](apps/webhook-integrations/) | Deliveries out with the signature verified, and signed requests in. | needs `webhook-pro` |
| [privacy-compliance](apps/privacy-compliance/) | Data-subject export and erasure, masking rules, an audit trail. | needs `audit`, `pii-mask` |
| [mobile-api-backend](apps/mobile-api-backend/) | Scoped API keys, quota and metering, with a non-browser client. | needs `apikey-pro` |
| [newsroom](apps/newsroom/) | Drafts, publishing, revisions with restore, and a staged approval on the review plugin. | runs |
| [cms-migration](apps/cms-migration/) | Migrating in from a CSV export using the real command-line tool. | needs `search` |
| [search-console](apps/search-console/) | The rest of the search plugin: synonyms, ranking, instant search, reindexing and caller-reported analytics. | needs `search` |
| [headless-node](apps/headless-node/) | The published SDKs used directly, with no framework. | needs `search` for step 05 |
| [graphql-storefront](apps/graphql-storefront/) | The GraphQL transport end to end, and where it is thinner than REST. | needs `graphql` |
| [media-library](apps/media-library/) | The media pipeline itself: uploads, folders, variants and storage keys. | runs |
| [analytics-dashboard](apps/analytics-dashboard/) | A console over the engine's own telemetry, each panel naming its route. | needs `apianalytics` |

The last column says what the free tier lacks. "runs" means the example works
on the image `make up` starts. "needs" names the capability a license has to
carry, and that example's setup or page refuses without it, naming the
capability where the engine does. The examples marked for `search` use the
search plugin, which does not start at the free tier, so its routes answer 404.

Each example with pages shows a picture of every page in its README. The
[gallery](docs/PREVIEWS.md) gathers them and says how they are taken and how to
use them.

## Every example is its own package

An example you cannot take away is not much of an example. Each app depends on
nothing in this repository:

    cp -r apps/blog ~/somewhere      # or download just that directory
    cd ~/somewhere/blog
    cp .env.example .env             # point it at your engine
    pnpm install                     # published packages, nothing else
    pnpm run setup && pnpm dev

Its only LyEve dependencies are the product's own published packages: the SDK,
`@lyeve-labs/client` and `@lyeve-labs/client-rest`, and in every app with pages,
`@lyeve-labs/ui-kit`. That is deliberate: an example should use the packages a
customer would use. The engine behavior the SDK does not encode lives in a small
module vendored into each app. It sits under `src/lib/lyeve/`, or `src/lyeve/`
in headless-node. It is built on top of the SDK rather than replacing it, so
`client.api` and `client.admin` are ordinary SDK clients and any client-rest
function works with them.

The copy under `packages/lyeve` is the one to edit. `make vendor` pushes it out
to every app, and `make check-vendor` fails when one has drifted. That is the
price of apps that stand alone, paid somewhere it can be checked.

The vendored module writes content through the admin content route. The SDK's
own `createContent` posts to the public one.

## How every app is shaped

**They are all backends-for-frontends.** Every route the examples call needs a
credential: content reads and writes, search and media. Without one, the engine
answers its sign-in routes and health probes, and a few public routes that a
tenant opens one item at a time. Those serve the published entries of the
content types it marks for delivery, search over the schemas it lists as
public (with a license that carries search), and media files it publishes. The examples use none of them. So the
SvelteKit server holds the credential, and the browser only ever talks to
SvelteKit.

    browser  ->  SvelteKit server  ->  LyEve engine
                 (holds the token)     (never public)

Shared code lives in [packages/lyeve](packages/lyeve/): one small client that
encodes the engine's behavior so the apps do not each rediscover it.

## Read this before writing your own

[docs/VERIFIED-RECIPE.md](docs/VERIFIED-RECIPE.md) records the engine behavior
the examples were built around, each statement executed against a live engine.
Two of them cost an afternoon when missed:

- An `<img>` pointed at the engine's media download gets a 401, because that
  route needs a credential. Serve images through the app.
- Sign-in allows five attempts per client IP address every fifteen minutes.
  `make up LYEVE_ENGINE=source` raises that limit on the local stack, because
  changing it needs a license with the paid rate limit capability. At the free
  tier the limit stays, so `make setup` waits between examples.

[docs/APP-TEMPLATE.md](docs/APP-TEMPLATE.md) is the checklist for adding one.

## Layout

    apps/           one directory per example
    packages/lyeve  the shared server-side client
    platform/       scripts that boot, seed, serve, check and capture the local stack
    perf/           measure any example at the page and the engine
    docs/           the verified recipe, the template guide and the previews
    .stack/         local engine binary, logs and license (never committed)

## Contributing

`main` holds releases and `dev` collects the work between them. Cut your branch
from `dev` and open the pull request against `dev`. Both branches take merge
commits only. `make verify` is the check a change has to pass, and it needs the
stack from `make up LYEVE_ENGINE=source`, because its smoke check searches.

## Honesty

Some of these examples model domains the product has no primitives for. There is
no booking, ticketing, ordering or inventory concept in LyEve, and there is no
payment integration. The subscription-gating example verifies a provider's
webhook signature itself and records what it is told. Nothing in the engine
charges a card.

Where an example models such a domain, its README says so at the top and points
at exactly which guarantees are the application's problem. An example that
implied otherwise would be worse than no example.
