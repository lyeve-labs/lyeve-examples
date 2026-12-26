# Job board

A public job board with a working application form. Fifteen roles from five
employers, a search box, a contract type filter, and an application that accepts
a CV file and stores it in the engine's media library.

Browsing and applying run at the free tier, on the engine image `make up`
starts, with no license. The search box needs a license with the `search`
capability, and a search fails without it.

## Preview

Every page of this example, captured from a running stack with its seeded content.

<table>
  <tr>
    <td width="50%" valign="top"><a href="screenshots/home.webp"><img src="screenshots/home.webp" width="420" alt="jobs-board: Harbourside Jobs"></a><br><b>Harbourside Jobs</b><br><code>/</code></td>
    <td width="50%" valign="top"><a href="screenshots/jobs-slug.webp"><img src="screenshots/jobs-slug.webp" width="420" alt="jobs-board: Customer Success Analyst"></a><br><b>Customer Success Analyst</b><br><code>/jobs/[slug]</code></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="screenshots/home-phone.webp"><img src="screenshots/home-phone.webp" width="200" alt="jobs-board: On a phone"></a><br><b>On a phone</b><br><code>/</code></td>
  </tr>
</table>

`make screenshots APPS=jobs-board` at the repository root captures them again. [docs/PREVIEWS.md](../../docs/PREVIEWS.md) says how they are made and how to use them.

## What this example proves

Two things the other examples do not cover together:

1. **Search that a member of the public can use.** The search box on the index
   page calls the admin search route through this app's server, which holds the
   credential. The engine also serves a public search route for the schemas a
   tenant lists. Both need a license with the search capability.
2. **A public write path that carries a file.** An applicant uploads a CV, the
   app puts it in the media library, and the returned media id is recorded on
   the application. Nothing about the upload is anonymous from the engine's
   point of view, even though it is anonymous from the applicant's.

## The upload path, and why it is shaped this way

    browser  ->  SvelteKit form action  ->  POST /api/admin/media   (multipart)
                                        ->  POST /api/admin/content (media id)

The file goes to this app's server first. It never goes to the engine directly,
because `POST /api/admin/media` requires a bearer token, and the only ways to let
a browser post there are to ship the credential to the browser or to mint a
short-lived one per upload. The first hands every visitor the whole content API.
The second does not exist in the product: there are no scoped upload tokens and
no presigned upload URLs.

So the app reads the file, checks it, and passes it on. The same argument
applies in reverse for reading media back, which is what `src/routes/media/[id]`
is for.

## Engine features exercised

| Feature | Where |
|---|---|
| Three content types, applied in dependency order | `setup/provision.ts` |
| `belongs_to` relations (listing to employer, application to listing) | `setup/provision.ts` |
| `populate` to inflate a relation in one round trip | `src/routes/+page.server.ts` |
| `filters[]` equality filtering on an indexed column | `src/routes/+page.server.ts` |
| Full-text search on the admin router | `src/routes/+page.server.ts` |
| Writes through `POST /api/admin/content` | `setup/provision.ts`, the apply action |
| Multipart upload to `POST /api/admin/media` | `src/routes/jobs/[slug]/+page.server.ts` |
| Authenticated media download, proxied | `src/routes/media/[id]/+server.ts` |
| `number` fields and an `email` field, which becomes a CHECK constraint on PostgreSQL | `setup/provision.ts` |

## What the product does not do

Everything below is a limitation of the engine, not of this example. Each one
changed how the app is written.

- **No OR across fields.** `filters[]` takes equality and operators such as
  `gte` and `contains`, ANDed together. The contract type filter is equality on
  a column that stores a fixed token. This example has no minimum salary
  filter, which `filters[salary_min][gte]=` could serve.
- **No filter on search.** Search takes a query and a schema. When a visitor
  searches and filters at the same time, the contract filter is applied to the
  results after they come back.
- **No totals and no pages.** A content read returns a bare JSON array with no
  `total` and no `has_more`, and `limit` is clamped to 25..200. The count on the
  index page is the number of rows fetched, not the number that exist.
- **Relations cannot be required.** A `required: true` relation makes every
  insert fail, so `jobs_listings.company` and `jobs_applications.listing` are
  optional in the schema and mandatory in the app. A row written by any other
  client can have no employer.
- **Relations are asymmetric.** You write `company` and read back `company_id`,
  and the bare `company` key reads as null unless you populated it.
- **There is no file field type.** A CV is a media record plus a text column
  holding its id. Nothing in the engine ties the two together: delete the media
  and the application keeps a dangling id.
- **Media has no per-record access control.** Any credential that can read one
  media record can read all of them, and media ids are not secret. That is why
  `/media/[id]` in this app serves images only and refuses everything else. An
  unguarded proxy would publish every applicant's CV to anyone who guesses a
  uuid.
- **Nothing notifies the employer.** The engine records the application and that
  is the end of it. No email is sent by this example.
- **No spam control.** The form has no rate limit and no captcha. A real board
  needs both, and neither is something the engine provides for a public form.

Applications are written with `status: draft` and are never read back by this
app, because there is no per-application access control to read them safely with.
Look at them in the admin UI.

## Running it

From the repo root:

    make up            # boot postgres and the engine
    make install
    make setup         # provisions and seeds every example, this one included
    make dev-jobs-board

Then open <http://localhost:5183>.

To provision only this example:

    set -a; . ./.env; set +a
    cd apps/jobs-board && pnpm run setup

`pnpm run setup` is safe to run twice. Applying an existing content type is accepted,
and the seed stops if the board already has listings.

One deployment note: the Node adapter caps a request body at 512 KB by default,
which is smaller than plenty of CVs. A built copy of this app needs
`BODY_SIZE_LIMIT` raised (`BODY_SIZE_LIMIT=8M node build`). The dev server has
no such limit, so the ceiling only appears after `pnpm build`.

## Files worth reading

- `setup/provision.ts`: the three content types and the seed.
- `src/routes/+page.server.ts`: browse, search, filter and sort, and which of
  those the engine does.
- `src/routes/jobs/[slug]/+page.server.ts`: the apply action, its validation, the
  upload, and the write.
- `src/routes/media/[id]/+server.ts`: the credential boundary for media, and
  the check that keeps it from leaking CVs.
