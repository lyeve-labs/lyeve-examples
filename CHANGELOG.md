# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- Measured every example at the page and the engine on v0.69.2.
- `make up` runs the published engine image at the free tier, pinned to 0.70.0, so the stack boots with no license and no engine checkout. `make up LYEVE_ENGINE=source` builds the engine from a checkout with a development license, as `make up` did before.
- The README and every example's README say whether the example runs at the free tier or which capability it needs. A refusal for a missing capability or a reached ceiling names it.
- Every example declares `@lyeve-labs/client` ^0.9.0, `@lyeve-labs/client-rest` ^0.3.2 and `@lyeve-labs/ui-kit` ^0.74.1, and no app needed a code change.
- The shared client and the READMEs describe the engine as it is: list filters take operators, `sort=` orders by date and number fields, the delivery routes read published content anonymously, and search needs the search capability.
- `make setup` runs through every example at the free tier in under a minute, where it took over an hour, and the ones whose setup needs a license still refuse. Engine 0.70.0 counts only failed sign-ins toward the limit of five per address every fifteen minutes, so the examples no longer wait for each other.
- `make bench PROFILE=<id>` no longer warns that it could not relax the login limit. The engine refuses the request behind the warning, and correct sign-ins do not count toward the limit.
- `pnpm tour` in the headless-node example runs its search step. It stopped there, license or not, because pnpm 11 has a `search` command of its own that ran in place of the script. Run the step alone with `pnpm run search`.
- An app served by `make preview` accepts the forms on its own pages, where it answered every one with 403 "Cross-site POST form submissions are forbidden". `make check-pages` posts a form to each app and fails on that answer.
- The lms-courses example shows every enrollment of a course, where the figure stopped at 200. It counts with `GET /api/v1/content/{schema}/aggregate`, which engine 0.70.0 added, and so do the page counts in docs-portal and the pending replies in community-forum. The other examples no longer say that the engine cannot count or group, and say why they count the rows they read.
- The examples no longer say that search and the admin UI never show an entry written through `POST /api/v1/content/{schema}` or a GraphQL mutation. The engine has copied those entries since 0.54.0, a moment after the write. Step 5 of the headless-node tour and the report page of cms-migration show the entry being found, and the READMEs name what still differs from the admin route: the public route leaves the entry's `created_by` empty, and it accepts a slug that is taken.
- In the newsroom example, setup turns version history on for stories before it seeds them, so the revisions panel, the comparison and the restore have something to show. The engine keeps no history until a tenant asks for it, and every story had none. On a stack seeded earlier, `make fresh` and setup give the stories their first revisions. A desk save that edits nothing files no revision, where the line ends a browser sends counted as a change.
- The newsroom example writes a story's status once, through the admin route. It wrote a second, public status after it, and the desk had a column and a reconcile action for stories where the two disagreed. The engine has moved both together since 0.55.0, for an embargo that fires and a review that publishes too, so those are gone. The README says which writes file a revision, and that a draft read by id answers 404 to a caller who may not read drafts.
- The graphql-storefront README says that a GraphQL list serves published rows only and takes a `_status` filter. It said GraphQL returns drafts.
- The headless-node example says that the admin route accepts a field the content type does not declare: the entry keeps it and the public routes leave it out. It said the engine refuses the field.

## [0.3.5] - 2026-12-20

### Changed

- Every example declares `@lyeve-labs/ui-kit` ^0.45.0 instead of ^0.42.2. The examples load only the kit's stylesheet and its compiled components for class scanning. Between those releases the stylesheet did not change and no export was removed or renamed.
- Every example declares `@lyeve-labs/ui-kit` ^0.60.1 instead of ^0.45.0, and a focused text field shows focus by its border alone. The fields in the newsroom desk, the privacy request page, the search console and the webhook forms drew an outline on focus and now darken their border like the rest.
- Every example declares `@lyeve-labs/ui-kit` ^0.61.0 instead of ^0.60.1. No example draws the kit's navigation rail or application shell, so the redrawn rail changes nothing on any page.
- Every SvelteKit example runs on SvelteKit 3.2.0, Vite 8 and TypeScript 6, because SvelteKit 2 carries a security advisory. Each app's SvelteKit config moved from `svelte.config.js` into `vite.config.ts`, its imports read `#lib/` with file extensions, and a new `src/env.ts` declares the environment variables it reads. The cookie override SvelteKit 2 needed is gone.
- Every example declares `@lyeve-labs/ui-kit` ^0.70.0 instead of ^0.61.0, by way of ^0.66.0. The examples load only the kit's stylesheet and its compiled components for class scanning, and no app needed a code change.
- The examples run on Node 26.15.1 instead of 26.12.1. The December security release closes a critical memory corruption in `JSON.parse` and sixteen more vulnerabilities.
- The cms-migration example runs a `lyevectl` binary from your `PATH`, or the one `LYEVECTL` names, instead of building the command-line client from a source checkout beside this repository, so the migration no longer needs Go. Without the binary, setup still creates the schemas and skips the migration with a warning that says what to install.
- The README lists the start as numbered steps with what each one prints, and says `make up` needs a development license. It drops the engine traps that no longer hold and says that a contribution branches from `dev` and opens its pull request against `dev`.
- The analytics-dashboard and webhook-integrations pages call the server the engine, where they said instance or install.

### Fixed

- In the newsroom example, setup creates the editor account `desk.editor@newsroom.example` and assigns the seeded review to it, and the desk's start review action assigns to it too. Both assigned the review to the first admin, a super admin who belongs to no tenant, so the engine refused it with a 422. When the account is missing, the desk asks you to run `pnpm run setup`.
- Every multi-language-site detail page answered 404, because the engine's public resolve route serves only a content type visitors may read. Setup now grants visitors read access on both content types, and running it again on an existing stack writes the same rule. The README says that resolve skips a draft translation, so it answers the French draft of `getting-here` with the English page.
- The analytics-dashboard health panel draws the tenant's real schema count from the readiness route, where it drew a zero marked as always zero. A missing count reads "Not reported", and the panel says whether the engine has no schema engine or the count failed on that request.
- The analytics-dashboard overview shows the API call total as "not collected" instead of 0, because the analytics plugin counts no API calls. The page and the README say that the plugin rolls up the previous UTC day on its own every 15 minutes, so an empty table no longer asks for a scheduled job.
- The privacy-compliance request page reads the engine's 207 answer to a partial erasure. It names the parts that did not go and says the account is signed out and locked, not erased, until you run the erasure again. An engine that sends no completion flag is still judged by its errors.
- `make up` with `LYEVE_ENGINE_BIN` copies the prebuilt engine only once the running engine has exited, and stops before booting when the copy fails. Before, the copy failed with "Text file busy" and the old binary booted under the new name. The start line prints the sha256 of the binary it boots.
- The search console shows an ampersand or a stored tag in a highlight snippet as written, where it showed `&amp;` or `&lt;b&gt;`. It decodes numeric entities and the five names an HTML escaper writes, and leaves any other name as written.

## [0.3.4] - 2026-10-25

### Changed

- Every example declares `@lyeve-labs/ui-kit` ^0.42.2 instead of ^0.38.4, the newest kit release old enough for the workspace's release-age policy. The examples load only the kit's stylesheet, whose import path and design tokens did not change.

## [0.3.3] - 2026-10-22

### Changed

- Installing on a Node older than 26 fails instead of printing a warning, so the minimum Node version holds for every install.

## [0.3.2] - 2026-10-22

### Changed

- The examples run on Node 26.12.1 and install with pnpm only. The workspace
  refuses another package manager and turns on the strict minimum release age.

### Security

- Every app moved to Vite 6.4.5 and its Svelte plugin 5.1.1, because Vite 5
  has no release that fixes its advisories. `cookie` is held at 0.7.2 or
  later under SvelteKit. `pnpm audit` reports nothing in either workspace.

## [0.3.1] - 2026-10-20

### Changed

- Measured every example at the page and the engine on v0.55.0. The community
  forum and helpdesk pages were measured twice.

## [0.3.0] - 2026-10-20

### Added

- Benchmark manifests for booking, helpdesk, subscription-gating and
  analytics-dashboard, so the benchmark profiles cover 17 examples.

### Changed

- Every app declares `@lyeve-labs/ui-kit` ^0.38.4 instead of ^0.32.1, which a
  caret range on 0.x never left. `make check-kit`, part of `pnpm check` and
  `make verify`, fails when two apps declare different kit ranges. The
  workspace file no longer exempts old kit versions from the release-age
  policy, since nothing resolves them.
- A benchmark traffic entry that depends on a plugin says whether that plugin
  needs a paid license (`paid: true` or `false`), and `perf/export-profiles.mjs`
  refuses an entry that does not. The forum's thread read names the schema
  plugin, which owns the comments preset. The profile format moves to 0.5.0.
- The README and `platform/scripts/lib.sh` describe the development license
  without listing its features. Nothing read the list, and it had fallen
  behind the engine.

### Fixed

- headless-node signs in again when the engine refuses its cached token. After
  `make fresh` it reused a token for an account that no longer existed, so
  `make setup` failed with 401 "session invalidated".
- The community-forum benchmark manifest names the comments preset and seeds
  replies under the topics, and `perf/export-profiles.mjs` carries both into the
  profile. The exported forum profile left the preset's type out, so every
  thread read of the benchmark answered 404.

## [0.2.0] - 2026-10-11

### Added

- A picture of every page of every example, on a desktop and on a phone, in
  `apps/<example>/screenshots/`. Each README shows its own, and
  `docs/PREVIEWS.md` gathers them with guidance on using them.
  `make screenshots` takes them again from the running apps.

### Changed

- Every example is measured again at the page and at the engine on the
  v0.54.1 release, and `perf/results/RESULTS.md` records the run. Every
  threshold is met.
- `make up` takes the development license from `LYEVE_LICENSE_KEY` and
  `LICENSE_PUBLIC_KEY_HEX` in the environment and stops with a clear message
  when either is missing. It reads the license key variable from the engine's
  build graph instead of naming its package, and refuses to continue when the
  engine logs that no license verifies.
- `LICENSE_FEATURES` in `platform/scripts/lib.sh` lists the paid names the
  engine gates today, including `rate-limit-pro`, which raises the sign-in
  limit for local seeding.
- The helpdesk, privacy-compliance, mobile-api-backend, community-forum and
  company-site documentation describes the engine's current plugins: the
  support assistant in the AI plugin, the schema plugin's comments preset, the
  five export sources, and both meters in the usage plugin.

### Fixed

- cms-migration imports again after `make fresh`. Its checkpoints outlived the
  database, so a resumed stage skipped every row of the new, empty one and
  only the byline step failed. A checkpoint is now set aside when the engine
  holds none of the migrated entries it lists.
- `make preview-stop` stops the preview servers. It used to stop only the
  shells that launched them, so every server kept running and kept its port,
  and `make preview` piped into another command never finished.
- cms-migration imported its pages as `about`, `corrections` and `contact`.
  Every example shares one tenant and a slug is unique per tenant across every
  content type, so on the 0.54.1 engine company-site could not seed its own
  `about` page after the migration and its setup failed with a 409. The
  imported pages now keep slugs of their own: `about-the-paper`,
  `corrections-policy` and `contact-the-desk`.
- saas-multitenant's setup imported the client through the `$lib` alias, which
  plain node cannot resolve, so provisioning stopped before creating a tenant.
- `make preview` skips a port another process holds instead of stopping that
  process, and `make check-pages` fails an app whose server is not running.
- The perf runner discards a run that measured no request, keeps a link's query
  string when it crawls, and drives the last content type that holds rows.
- The newsroom desk page said nothing enforces a stage's required role. The
  review plugin enforces it.

## [0.1.3] - 2026-10-03

### Fixed

- The README and the booking app's README count the 51 plugins the engine
  compiles in. Both said 49.
- `make up` and `perf/bench-stack.sh` create the first admin again on an engine
  that requires a setup token. The stack generates `LYEVE_SETUP_TOKEN` into
  `.stack/secrets.env`, starts the engine with it and sends it on the setup
  call; without it the engine answers setup with a 401.
- Every instruction to provision an app says `pnpm run setup`. `pnpm setup` is
  pnpm's own command for installing pnpm, and it wins over a script of the same
  name, so the documented command never ran the app's provisioning.
- `make setup` provisions every app even when one fails, then lists the failures
  and exits non-zero. It stopped at the first failure, so every app after the
  first broken one was left unprovisioned.
- The benchmark README names the targets that exist, `make bench ENGINE=<app>`
  and `make bench APP=<app>`.
- community-forum runs again. Replies and votes are records in the `comments`
  and `comment_votes` types the schema plugin's comments preset creates, and
  the app owns what the retired comments plugin did: a visitor's reply is
  always written pending, moderation rewrites the status, and one vote per
  visitor is an upsert.
- company-site's contact form runs again. The form is a `forms` record of the
  forms preset, a submission is a `form_submissions` record, and the app checks
  the stored field rules and the honeypot before it writes.
- newsroom's review runs again on the review plugin's `/api/admin/review/`
  routes. The definition turns off publish-on-approve so the desk's publish
  step, which writes both status columns, stays the one that publishes, and it
  then moves the review to `published`.
- analytics-dashboard no longer shows three panels that read retired routes:
  tenant health scores, install counts and registered widgets.
- The development license names the paid plugins and capabilities the engine
  gates today, and `make up` mints it again when that list changes. The build
  links the license public key into the one symbol the engine reads.
- `make up` relaxes the sign-in limit again. It wrote the rule's own update
  route, which now refuses a built-in protection with a 409, so every boot
  warned and a full `make setup` ran into 429s; it writes the protections route.

### Changed

- The README lists media-library and analytics-dashboard, gives the toolchain
  versions `mise.toml` pins and the engine's 51 plugins, and names ui-kit among
  the apps' dependencies. The prose that credited the billing, monetization,
  SEO and quota plugins now says what serves those routes today.

## [0.1.2] - 2026-09-09

### Changed

- Documentation and shipped strings no longer carry em dashes, unicode
  ellipses or unicode bullets. Where a string is an error or a log line the
  wording changed and nothing else: status codes, machine-readable error codes
  and behavior are untouched, so a client matching on a code is unaffected.
- An elision inside a code span now uses three ASCII periods, so a reader who
  copies one gets something their tool accepts.

## [0.1.1] - 2026-09-07

### Changed

- Every example app builds against `@lyeve-labs/ui-kit` 0.16.0. Twelve declared
  0.11.2 and eleven declared 0.13.0 while the workspace resolved all of them at
  0.11.2, so two of the three groups were not running what they claimed. A caret
  on a `0.x` version is locked to the minor, so none of it moved on its own.

### Fixed

- The preview servers no longer sit on ports other local development servers
  commonly use. Running both at once meant whichever started second either
  failed to bind or quietly served the other one's site.

## [0.1.0] - 2026-09-05

### Added

- Add runnable LyEve example applications.
- Relax the login rule at boot, allow loopback webhooks, add a preview pass.
- Measure every example at the page and the engine.
- Add eight scenarios and finish the serial pass.
- Generate the benchmark profiles from the examples.

### Changed

- Every example is its own package, built on the published SDK.

### Fixed

- Identify the binary that was measured, not the checkout.
- One boot path, and stop the launcher killing the engine.
