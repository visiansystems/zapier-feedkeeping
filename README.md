# Feedkeeping for Zapier

A [Zapier](https://zapier.com) integration for [Feedkeeping](https://feedkeeping.com): publish and schedule posts to LinkedIn, X, Bluesky, Discord, Telegram, Slack, Mastodon and DEV from any Zap, and start Zaps when a post goes live, fails or is scheduled. YouTube works from the Feedkeeping web app only, not through the API. TikTok, Instagram, Facebook and Threads are waiting for the networks' approval, so most accounts can't connect them yet.

Built with the [Zapier Platform CLI](https://docs.zapier.com/platform/build-cli/overview) (`zapier-platform-core` 19) on the [Feedkeeping API](https://feedkeeping.com/docs) ([OpenAPI spec](https://feedkeeping.com/openapi.json)).

## What it does

**Authentication:** an API key (`fk_live_...`) from the Feedkeeping dashboard, under [Agents and API](https://feedkeeping.com/app/agents). The key is checked with `GET /v1/profiles`. The connection is labelled with your first brand's name, or with the key's prefix if you have no brands yet.

**Triggers** (polling)

| Trigger | What starts it | API |
| --- | --- | --- |
| New Published Post | A post is live on every network it was sent to | `GET /v1/posts?status=published` |
| New Failed Post | A post failed on every network (`failed`) or on some (`partial`) | `GET /v1/posts?status=failed` and `status=partial` |
| New Scheduled Post | A post is scheduled for later | `GET /v1/posts?status=scheduled` |

Each trigger can be limited to one brand. Every post is deduplicated by its `id`. Two hidden triggers fill the dropdowns: one lists brands (`GET /v1/profiles`) and one lists recent posts.

**Actions**

| Action | What it does | API |
| --- | --- | --- |
| Create Post | Publishes or schedules a post. You pick the brand from a dropdown and the networks from a list, and add a caption, title, media files, a schedule time, draft, require approval and per-network options (JSON). | `POST /v1/posts` |
| Cancel Scheduled Post | Cancels a post that hasn't gone out yet | `DELETE /v1/posts/{id}` |
| Create Brand | Creates a brand (connect its accounts in Feedkeeping afterwards) | `POST /v1/profiles` |

**Search**

| Search | What it does | API |
| --- | --- | --- |
| Find Post | Finds a post by ID, with each network's result | `GET /v1/posts/{id}` |

Notes:

- **Media.** Files from earlier Zap steps (or public file URLs) are downloaded and sent as `multipart/form-data` (`media[]`), each with its MIME type and file name, so a video is treated as a video. If a host sends no useful type, the file extension is used. Your API key is only sent to the Feedkeeping API, never to the hosts the files come from.
- **Wait for Results.** By default Create Post returns as soon as Feedkeeping has the post (`?async=1`), because Zapier stops waiting for an action after about 30 seconds and video uploads can take longer. Set Wait for Results to Yes for quick text posts if you want this step to output the live links. Otherwise use New Published Post, New Failed Post or Find Post.
- **Held posts.** With Save as Draft or Require Approval (or a key that must ask first), Feedkeeping answers `202` and the step outputs `approval_id`, `status` (`draft` or `pending_approval`), `message` and `held: true`.
- **Extra output fields.** Every post also has `live_urls` (the live links), `failed_platforms` and `errors_text` (one line per network that failed, with its reason), so later steps don't need to dig into `results`.
- **Errors.** API errors (`{"error": {"code", "message"}}`) are raised with Feedkeeping's own message, for example "Not a publishing platform: myspace". A 429 becomes a `ThrottledError`, so Zapier retries later.

## Local development

You need Node.js 22 or later (the CLI refuses older versions).

```sh
npm install
npm test                        # mocked tests (jest + nock), no network
npx zapier-platform validate    # schema and integration checks
npx zapier-platform test        # runs npm test the way Zapier does
```

The Zapier CLI is a dev dependency, so `npx zapier-platform ...` works without a global install. (If you prefer, `npm install -g zapier-platform-cli` gives you the same `zapier-platform` command.)

### Live tests

`test/live.test.js` runs against a real Feedkeeping server when `FEEDKEEPING_API_URL` and `FEEDKEEPING_KEY` are set, and is skipped otherwise. It publishes real posts, so use a test account. Its default brand needs a Discord account (or set `FEEDKEEPING_TEST_PLATFORM`) and no Bluesky account (that's how it makes a post fail). It also needs a small `.mp4`:

```sh
ffmpeg -f lavfi -i color=c=orange:s=64x64:d=1 -c:v libx264 -pix_fmt yuv420p /tmp/clip.mp4

FEEDKEEPING_API_URL=http://localhost:3456/api \
FEEDKEEPING_KEY=fk_live_... \
FEEDKEEPING_TEST_VIDEO=/tmp/clip.mp4 \
npm run test:live
```

It checks the key test, a bad key, the brand list, a text post, a video upload from a URL with no extension (stored as `video/mp4`), an `.mp4` served as `application/octet-stream`, a failed post and New Failed Post, New Published Post ids staying the same between polls, scheduling, New Scheduled Post and cancelling, Find Post, an unknown network, and Create Brand.

`FEEDKEEPING_API_URL` also changes where the integration itself sends requests. Leave it unset in production: the default is `https://feedkeeping.com/api`.

## Push to Zapier

```sh
npx zapier-platform login       # paste a deploy key from https://developer.zapier.com/partner-settings/deploy-keys
npx zapier-platform register "Feedkeeping" -a global -c social-marketing -r employee   # once: writes .zapierapprc
npx zapier-platform push        # builds and uploads version 1.0.0 (private)
```

Then, in the [Zapier Developer Platform](https://developer.zapier.com):

1. Open the integration and fill in Integration Home: a square PNG logo of at least 256 x 256 px, a 40 to 140 character description that starts "Feedkeeping is a..." and doesn't mention Zapier, the category (`social-marketing`), the homepage `https://feedkeeping.com` and the intended audience (Public).
2. Build a Zap with every trigger, action and search, turn the Zaps on and let each run successfully at least once.
3. Invite testers: `npx zapier-platform users:links` gives an invite link, or `npx zapier-platform users:add someone@example.com 1.0.0`.
4. When ready, click **Publish** in Integration Home, fill in the form and **Submit for Review**.

Requirements for a public listing (from [Zapier's publishing requirements](https://docs.zapier.com/integrations/publish/integration-publishing-requirements) and [integration checks](https://docs.zapier.com/platform/publish/integration-checks-reference)):

- At least 3 users with a live Zap that uses the integration (check S001), and a live Zap with a successful run for every visible trigger, action and search (S002, T001).
- An admin on the team with an email at the homepage's domain (`@feedkeeping.com`, M005), whose role is employee or contractor (M003).
- A non-expiring test account for Zapier's reviewers, using `integration-testing@zapier.com`, with the paid features enabled.
- Production HTTPS endpoints only, and links to the API docs.

Zapier replies within about a week. After approval the integration is listed with a Beta tag, and it leaves beta after 90 days.

## License

MIT. See [LICENSE](LICENSE).
