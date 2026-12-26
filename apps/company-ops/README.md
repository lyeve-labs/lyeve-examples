# Company ops

The operations of Quillwren, a fictional company that sells a shift scheduling
app, on one tenant and one dataset. The help desk comes first: a public form
opens a ticket, a flow on the engine chooses its category and priority with a
model, a second flow drafts a reply from the knowledge base, and a person
reviews the draft and sends it from the inbox.

It is the example for **AI, flows, MCP and the debugging plugins**, and it
runs at the free tier, on the engine image `make up` starts, with no license.
The model is any OpenAI-compatible endpoint. The keyless option is a small
model running locally.

## Preview

Every page of this example, captured from a running stack with its seeded content.

<table>
  <tr>
    <td width="50%" valign="top"><a href="screenshots/home.webp"><img src="screenshots/home.webp" width="420" alt="company-ops: Inbox"></a><br><b>Inbox</b><br><code>/</code></td>
    <td width="50%" valign="top"><a href="screenshots/kb.webp"><img src="screenshots/kb.webp" width="420" alt="company-ops: Knowledge base"></a><br><b>Knowledge base</b><br><code>/kb</code></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="screenshots/new.webp"><img src="screenshots/new.webp" width="420" alt="company-ops: Open a ticket"></a><br><b>Open a ticket</b><br><code>/new</code></td>
    <td width="50%" valign="top"><a href="screenshots/new-sent.webp"><img src="screenshots/new-sent.webp" width="420" alt="company-ops: Ticket received"></a><br><b>Ticket received</b><br><code>/new/sent</code></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="screenshots/tickets-slug.webp"><img src="screenshots/tickets-slug.webp" width="420" alt="company-ops: Charged for staff who left in March"></a><br><b>Charged for staff who left in March</b><br><code>/tickets/[slug]</code></td>
    <td width="50%" valign="top"><a href="screenshots/home-phone.webp"><img src="screenshots/home-phone.webp" width="200" alt="company-ops: On a phone"></a><br><b>On a phone</b><br><code>/</code></td>
  </tr>
</table>

`make screenshots APPS=company-ops` at the repository root captures them again. [docs/PREVIEWS.md](../../docs/PREVIEWS.md) says how they are made and how to use them.

## Running it

From the repository root:

    make up        # boots postgres and the engine, creates the first admin
    make install

Start the local model. It runs in a container capped at two CPU cores, keeps
the model in a named volume, and needs no key. The model is about 1.9 GB.

    docker run -d --name examples-ollama --cpus 2 \
      -v examples-ollama-models:/root/.ollama -p 127.0.0.1:11434:11434 ollama/ollama
    docker exec examples-ollama ollama pull qwen2.5:3b

Then provision this example and run it:

    cd apps/company-ops
    pnpm run setup
    pnpm dev

Setup reads the root `.env` that `make up` wrote, so a clean clone needs no
other file. The desk is on http://localhost:5196. `make setup` at the root
provisions it along with every other example and reads the same files.

`setup/provision.ts` is safe to run again. It creates the content types, seeds
20 knowledge articles, 12 tickets and 30 replies, points the AI plugin at the
model and publishes the flows. Each seed record is written only when its slug
is missing, so a run that stopped partway carries on where it stopped. A
ticket written with a category, as every seeded one is, starts no triage, so
seeding again runs no model. Each flow's draft is replaced and published
again.

`docker stop examples-ollama` stops the model and keeps the volume, so
`docker start examples-ollama` brings it back without a second download.

### Another provider

Any endpoint that speaks the OpenAI chat API works: OpenAI, Azure, OpenRouter,
Groq, vLLM or LM Studio. Copy `.env.example` to `apps/company-ops/.env` and
set the provider there before setup:

    AI_BASE_URL=https://api.openai.com/v1
    AI_MODEL=gpt-4o-mini
    AI_API_KEY=<your key>
    AI_ALLOW_PRIVATE=false

`pnpm run setup` and `make setup` both read this file first and the root
`.env` after it, so either one sets the same provider. Without these, the
first setup adds `http://localhost:11434/v1` with `qwen2.5:3b` and no key. The
free tier holds one AI provider per tenant. A later setup updates it only
when this file names a provider, so one you set in the console stays.

The flows send the provider each new ticket's subject, body and requester
name. A hosted provider then processes that personal data for you, so it needs
a data processing agreement before real tickets reach it. The local model
keeps all of it on your machine.

The engine keeps copies of each ticket too, at the free tier:

- **Flow runs**: every step's input and output, which holds the whole ticket
  with the requester's email address, for 30 days. Set `FLOW_RUN_RETENTION`
  on the engine to keep them for less, down to `1h`.
- **AI transcripts**: every prompt and answer, for 30 days. The free tier
  fixes that window. A tenant admin can turn transcript storage off in the AI
  settings, and the paid AI capability lets you choose the window.
- **Request captures**: the request that created the ticket, with its body,
  for 24 hours. The free tier fixes that window too. An admin can delete one
  capture, and a paid capture rule keeps a route for as little as an hour.

A data subject's export and erasure cover the flow runs and the transcripts.

### A public form

Anyone can file a ticket, and each ticket costs three model calls. Setup caps
the provider at 30 calls a minute, so a flood of tickets fails triage rather
than spending on the model, and each failure reaches error tracking. A hosted
provider can also take a monthly budget in the console.

The form itself has no limit. The engine sees every ticket arrive from the
app's own address, so a limit per address there cannot tell one visitor from
another, and a limit on one route is a paid rate-limit capability. A public
deployment limits the form per visitor in front of the app, at its proxy or
load balancer.

A provider on a loopback or private address is refused unless a super admin
sets `allow_private` on it. That is how the local model is reached, so setup
sets it unless `AI_ALLOW_PRIVATE=false`. The engine encrypts the key per
tenant, and a response never carries it.

## The model

    ops_tickets    title, slug, body, status, category, priority,
                   requester_name, requester_email, triaged_at
    ops_replies    title, slug, body, author_name, author_role, state,
                   sources, ticket -> ops_tickets (belongs_to)
    ops_articles   title, slug, body, category

`status`, `category`, `priority`, `author_role` and `state` each list their
values in `options`, and the engine refuses any other value on every write. A
reply is a `draft` until a person sends it, and `sources` names the articles
a draft was written from.

A ticket moves from open to waiting on the customer, from waiting to closed,
and from closed back to open, and no other way. The inbox offers only those
moves. The engine's transitions rule, which enforces such a map on every
write, is not in the engine image this example runs on, so the map lives in
`src/lib/desk.ts` and the app checks each move before it writes.

## How triage works

Three flows, created by setup through the flow API and built only from the
flow plugin's own node types. `setup/flows.ts` holds their definitions.

| Flow | Starts on | Does |
|---|---|---|
| `ops-ticket-triage` | a ticket is created | two `ai.classify` calls choose the category and the priority, `content.upsert` writes both back with the time, and `flow.call` starts the draft without waiting |
| `ops-ticket-draft` | the triage flow | `content.query` loads every article of the ticket's category, `ai.complete` drafts a reply from them, and `content.upsert` stores it as a draft reply |
| `ops-triage-failures` | either flow failing | `error_tracking.capture` files the failure with the run id and the node that failed |

Triage starts the draft with `flow.call` because a write made by a flow
starts no event flow. The flow plugin skips those events on purpose, so a flow
that writes the record it listens to cannot start itself forever.

The draft is a flow of its own for a measured reason. A flow started by a
content event runs as a task of the engine's worker pool, and the pool ends
every task after 30 seconds, whatever the flow's own timeout says. Two
classify calls fit in that on two CPU cores. A completion over five articles
may not. A child flow started without waiting runs on its own timeout, here
two minutes.

The draft flow reads every article of one category, not the closest ones.
Matching a ticket against articles by meaning needs embeddings and a
retrieval step, which the flow plugin has no node for, and which the AI
plugin's support desk sells as the `support` capability.

The app calls no model. It reads what the flows wrote, and the ticket page
asks its own server again every few seconds while triage or the draft is due.

## Tour: AI

About two minutes, with the stack, the model and the app running.

1. Load the model once, so the first triage does not wait for it:

       curl -s localhost:11434/api/generate -d '{"model":"qwen2.5:3b","keep_alive":"30m"}'

2. Open http://localhost:5196/new and file a ticket without signing in, for
   example "We were charged twice for March" with a message about two charges
   on one card statement. The form answers with a receipt and shows nothing
   of the desk.

3. Open the ticket from the inbox at http://localhost:5196, as the team
   would. Within about ten seconds the page shows the priority and the
   category the model chose, here Urgent and Billing, and says the assistant
   is drafting a reply.

4. Within about a minute a **Draft reply** box appears, written from the five
   billing articles it names. The filer saw only the receipt, so nothing has
   reached the customer.

5. Edit the draft if it needs it, type your name and choose **Send reply**.
   The reply joins the thread as sent by you, and the inbox drops its
   "Draft ready" mark.

The console shows the same work. Each run of each flow is listed with its
steps, and the AI plugin's transcripts hold every prompt and answer.

## Tour: debugging

About five minutes. Every plugin used here is free. Sign in once and keep
the token for the whole tour. On this engine image the rate-limit plugin
counts every request to the sign-in route, a correct one too, and allows five
per client address, then one more every three minutes. The engine's own
lockout is separate and counts only wrong passwords: five for one account
from one address in 15 minutes, and a correct sign-in gives its attempt back.

    TOKEN=$(curl -s localhost:4401/api/admin/auth/login -H 'Content-Type: application/json' \
      -d '{"email":"admin@lyeve.example","password":"Admin12345678"}' | jq -r .token)
    A=localhost:4401

1. Make a request fail. A filter on a field the type lacks is a 400, and every
   response carries the id the engine gave the request:

       curl -si -g 'localhost:4402/api/v1/content/ops_tickets?filters[stauts]=open' \
         -H "Authorization: Bearer $TOKEN" | grep -iE '^HTTP|^x-request-id'

   Keep the id: `RID=<the X-Request-Id value>`.

2. Find its log line. The logging plugin searches by request id:

       curl -s "$A/api/admin/logs/search?request_id=$RID" -H "Authorization: Bearer $TOKEN" \
         | jq -c '.results[] | {timestamp, level, message, fields}'

   The line names the route, the status, the duration and the account that
   asked.

3. Find the captured request and replay it. Request capture keeps every
   request and response with credentials redacted. Its list has no filter by
   request id, so pick it out by the response header:

       CAP=$(curl -s "$A/api/admin/request-captures?limit=200" -H "Authorization: Bearer $TOKEN" \
         | jq -r --arg rid "$RID" '.data[] | select(.response_headers["X-Request-Id"][0] == $rid) | .id')
       curl -s -X POST "$A/api/admin/request-captures/$CAP/replay" -H "Authorization: Bearer $TOKEN" \
         -H 'Content-Type: application/json' -d '{"confirm_replay":true}' | jq '.diff'

   The replay sends the request again with your token in place of the
   redacted one, and answers a diff against the original. Here the status
   matches and only the request id in the body differs.

4. See a failure in error tracking. The engine does not file a failed request
   there, so this step fails a flow instead. Stop the model, then file a
   ticket at http://localhost:5196/new:

       docker stop examples-ollama

   Triage fails at its first step, the failure flow files it, and error
   tracking has the event within seconds:

       curl -s "$A/api/admin/error-tracking/events" -H "Authorization: Bearer $TOKEN" \
         | jq -c '.data[0] | {endpoint, message, detail: (.detail | fromjson)}'

   The event names the flow, the node that failed and the run id. The run
   shows each step and its error:

       curl -s "$A/api/admin/flows/runs/<run_id>" -H "Authorization: Bearer $TOKEN" \
         | jq -c '{status, error, steps: [.steps[] | {node_id, status, error}]}'

   The ticket page says the ticket was not triaged. Start the model again with
   `docker start examples-ollama`.

5. Ask the profiler which endpoint is slowest:

       curl -s "$A/api/admin/debug/profiler/slowest" -H "Authorization: Bearer $TOKEN" \
         | jq -c '.slowest[:3][] | {method, endpoint, count, p95_ms: (.p95_duration_ns / 1e6)}'

   On a fresh stack it names `POST /api/admin/auth/login`, at about 65 ms,
   because a sign-in hashes the password on purpose.

## Tour: an agent over MCP

About five minutes, with the token from the debugging tour. MCP is free and
off until an admin turns it on. The free tier holds one connected agent.

1. Turn MCP on, and let the `editor` role read the desk:

       curl -s -X PUT $A/api/admin/mcp/settings -H "Authorization: Bearer $TOKEN" \
         -H 'Content-Type: application/json' -d '{"enabled":true}'
       for s in ops_tickets ops_replies ops_articles; do
         curl -s -o /dev/null $A/api/admin/permissions -H "Authorization: Bearer $TOKEN" \
           -H 'Content-Type: application/json' \
           -d "{\"role\":\"editor\",\"schema_name\":\"$s\",\"actions\":[\"read\"]}"
       done

2. Create an API key for the agent. `mcp:create` opens the endpoint,
   `openapi.json:read` the API description, and the two read scopes the
   content model and the records. The engine asks for your password again,
   because the key outlives the session:

       KEY=$(curl -s $A/api/admin/api-keys -H "Authorization: Bearer $TOKEN" \
         -H 'Content-Type: application/json' \
         -d '{"name":"coding-agent","roles":["editor"],"scopes":["mcp:create","openapi.json:read","content:read","schemas:read"],"password":"Admin12345678"}' \
         | jq -r .raw_key)

3. Connect a coding agent to the content API's endpoint, for example Claude
   Code:

       claude mcp add --transport http quillwren http://localhost:4402/api/v1/mcp \
         --header "X-API-Key: $KEY"

   The server offers three tools: `search_api`, `describe_api` and `call_api`.

4. Ask the agent to list the content types, read the open tickets oldest
   first, and draft a reply to "Charged for staff who left in March" from the
   billing articles. It reads all three through `call_api`, and it writes
   the reply in its answer, because it cannot store one (see below).

5. Ask it to store that reply, to publish the ticket and to delete it. Each
   call is refused before it reaches the engine, with "This call was not
   made", and the message says a person makes the change in the console.

The same calls without an agent, so you can see what it sends:

    mcp() { curl -s localhost:4402/api/v1/mcp -H "X-API-Key: $KEY" -H 'Content-Type: application/json' \
      -H 'Accept: application/json, text/event-stream' \
      -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"name\":\"call_api\",\"arguments\":$1}}" \
      | jq -r '.result.content[0].text'; }
    mcp '{"operation_id":"listContentTypes"}' | jq -c '[.body[].name]'
    mcp '{"operation_id":"listContent","path_params":{"schema":"ops_tickets"},"query":{"filters[status]":"open","sort":"created_at"}}' \
      | jq -c '[.body[].data.title]'
    mcp '{"operation_id":"deleteContent","path_params":{"schema":"ops_tickets","id":"<a ticket id>"}}'

An agent cannot store a draft of a content entry today. `call_api` runs only
operations whose effect is read or draft, and in this engine only the site
builder's operations are drafts. Creating a record is a write, so the agent
hands its reply to a person, and the triage flow is what keeps a draft in the
desk.

## What it does not do yet

- **No engine-side transitions rule.** The engine image this example runs on
  enforces a field's options but not the moves between them, so the app holds
  the map.
- **No retrieval in a flow.** The draft reads every article of one category.
  Picking the closest articles needs embeddings and a retrieval step that no
  flow node offers.
- **Thirty seconds per event flow.** The worker pool ends an event flow's run
  after 30 seconds whatever its timeout, so long model work goes in a child
  flow started without waiting.
- **No sign-in.** The app holds one engine credential, which signs the app
  in to the engine and no reader in to the app. The inbox and every ticket
  page answer anyone who reaches the app, with requesters' names and email
  addresses, so a real deployment puts its own sign-in in front of `/` and
  `/tickets/*` and keeps the engine credential on the server as this app
  does. Only the form, its receipt and the knowledge base are for the public.
  A requester cannot see their own tickets, and the reply forms ask who is
  writing.
- **Error tracking sees flows and panics.** A request the engine refuses is
  in the log and the captures, but not in error tracking.

The same limits of the engine's queries as in the helpdesk example hold here:
no count route, so every inbox number is a full read. Sending a draft rewrites
the reply through the admin route, which replaces the body. A status move goes
through the content API, which writes only the status, so it keeps what the
triage flow wrote.
