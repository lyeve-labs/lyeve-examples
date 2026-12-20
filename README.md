# LyEve examples

Runnable applications built on LyEve. Every one boots against a real engine,
provisions its own content types, seeds its own data, and serves pages you can
open.

Nothing here is a sketch. The engine is built from source, the recipe every app
follows was verified by executing it, and the traps that recipe warns about were
each reproduced before they were written down.

## Start here

You need Docker, Go 1.27, Node 26, pnpm 11 (the versions `mise.toml` pins),
curl, and a checkout of `lyeve-core` beside this repo (or set `LYEVE_CORE_SRC`
to one). You also need a development license: this repository issues none.
Install with pnpm only. An install through any other package manager stops
before it writes anything.

1. Export the license and its public key:

       export LYEVE_LICENSE_KEY=<your-license>
       export LICENSE_PUBLIC_KEY_HEX=<its-public-key>

2. Boot the stack:

       make up

   It builds the engine and its 53 plugins, starts Postgres on port 4400,
   starts the engine, creates the first admin and writes `.env` for the apps.
   The first build takes a few minutes. Later ones come from the Go build
   cache. It ends with `ok stack is up`, the admin API on
   `http://localhost:4401` and the public API on `http://localhost:4402`.
   When Docker, Go, curl, the engine checkout or the license is missing, it
   stops and names what is missing. It also stops when the engine boots
   without the license.

3. Install the dependencies of every example at once:

       make install

4. Provision and seed every example, one at a time:

       make setup

   An example that fails does not stop the others. The failures are listed
   at the end, and the target then fails.

5. Run one app:

       make dev-blog

   The blog answers on `http://localhost:5173`. Each app has its own port,
   and `make bench-list` prints them all.

6. Serve every app at once:

       make build
       make preview

   Each built app gets a port from 4700 up. `make preview-stop` stops them,
   and `make down` stops the engine and the database.

A feature the license lacks does not stop the stack. Its plugin starts without
it, and only that example's paid routes refuse.

Measuring is a choice rather than a sweep:

    make bench-list             # every target, and what each one measures
    make bench APP=blog         # the pages a visitor waits for
    make bench ENGINE=blog      # the engine behind those pages
    make bench PROFILE=courses  # a full benchmark workload, seeded and driven

A profile comes from a checkout of the `benchmarks` repository beside this one,
or from the one `LYEVE_BENCHMARKS` names.

## The examples

| Example | What it proves |
|---|---|
| [blog](apps/blog/) | Relations, `populate`, full-text search, media. The reference implementation. |
| [docs-portal](apps/docs-portal/) | Hierarchical content and a page tree the app builds itself. |
| [company-site](apps/company-site/) | A contact form on the schema plugin's forms preset, and a generated sitemap. |
| [marketplace](apps/marketplace/) | Multi-relation catalog, filtering, and what the engine cannot filter. |
| [booking](apps/booking/) | Scheduling modeled entirely in the application, and why it is not race-free. |
| [subscription-gating](apps/subscription-gating/) | Gating content on entitlements and receiving provider webhooks. |
| [saas-multitenant](apps/saas-multitenant/) | Tenant provisioning, scoped API keys, usage metering. |
| [helpdesk](apps/helpdesk/) | Ticket status workflow and threaded replies. |
| [events-ticketing](apps/events-ticketing/) | Capacity as application state. |
| [lms-courses](apps/lms-courses/) | Three levels of nesting and walking relations upward. |
| [jobs-board](apps/jobs-board/) | Public submissions with a file upload. |
| [community-forum](apps/community-forum/) | Threaded discussion and a moderation queue on the schema plugin's comments preset. |
| [multi-language-site](apps/multi-language-site/) | Per-entry translations, locale fallback and translation status. |
| [realtime-feed](apps/realtime-feed/) | A live status board pushed over the events stream, with no credential in the browser. |
| [webhook-integrations](apps/webhook-integrations/) | Deliveries out with the signature verified, and signed requests in. |
| [privacy-compliance](apps/privacy-compliance/) | Data-subject export and erasure, masking rules, an audit trail. |
| [mobile-api-backend](apps/mobile-api-backend/) | Scoped API keys, quota and metering, with a non-browser client. |
| [newsroom](apps/newsroom/) | Drafts, publishing, revisions with restore, and a staged approval on the review plugin. |
| [cms-migration](apps/cms-migration/) | Migrating in from a CSV export using the real command-line tool. |
| [search-console](apps/search-console/) | The rest of the search plugin: synonyms, ranking, instant search, reindexing and caller-reported analytics. |
| [headless-node](apps/headless-node/) | The published SDKs used directly, with no framework. |
| [graphql-storefront](apps/graphql-storefront/) | The GraphQL transport end to end, and where it is thinner than REST. |
| [media-library](apps/media-library/) | The media pipeline itself: uploads, folders, variants and storage keys. |
| [analytics-dashboard](apps/analytics-dashboard/) | A console over the engine's own telemetry, each panel naming its route. |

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
public, and media files it publishes. The examples use none of them. So the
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
  `make up` raises that limit on the local stack.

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
stack from `make up`.

## Honesty

Some of these examples model domains the product has no primitives for. There is
no booking, ticketing, ordering or inventory concept in LyEve, and there is no
payment integration. The subscription-gating example verifies a provider's
webhook signature itself and records what it is told. Nothing in the engine
charges a card.

Where an example models such a domain, its README says so at the top and points
at exactly which guarantees are the application's problem. An example that
implied otherwise would be worse than no example.
