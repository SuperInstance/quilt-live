# Privacy

**Quilt Live sends nothing anywhere.** Your state lives in your browser
and your downloaded file. That's it.

## What stays in your browser

When you save to a cookie, the engine state is JSON-serialized and
written to a `quilt-live-state-v1` cookie on your own browser. It's
a normal HTTP cookie — same-origin only, no third-party tracking,
no fingerprinting.

When you download a .html, the state is baked into the file. The file
you download is a self-contained HTML — engine, UI, and your data.
No network requests are made by the page itself.

## What is sent (and when)

Quilt Live **does not** send any of your state to any server.

The page does make network requests **only** when you have an `api`
cell with an HTTP endpoint. The fetch goes from your browser to
whatever URL the cell is configured for. That's your call — you
chose the URL.

A `program` cell can do anything a JavaScript expression can do.
That includes `fetch(...)` to any URL. Again, that's the program
you wrote, not the engine.

## What we do **not** do

- No analytics.
- No telemetry.
- No "phone home" heartbeat.
- No CDN.
- No third-party scripts.
- No remote fonts.
- No remote images.

The whole app is one HTML file. Open it on an airplane and it works.

## What you should know about cookies

The cookie we set is:

- **Name**: `quilt-live-state-v1`
- **Value**: JSON of your engine state
- **Path**: `/`
- **SameSite**: `Lax`
- **Expires**: 365 days (or until you clear cookies)

It's a normal first-party cookie. It doesn't get sent to any third
party. It only matters for Quilt Live.

We also set a `quilt-live-consent` cookie to remember that you've
opted in. Same deal — first party, no third party.

## What you should know about the downloadable .html

The downloadable .html is a complete copy of the app *with your state
baked in*. If you share it (email, commit, etc.), whoever receives
it has the same state. That's the point — it's a portable, sharable
artifact.

Treat it like a document. Don't share state with people who shouldn't
see it.

## No build, no source map, no remote debug

There's no build pipeline, no source map, no remote debugger. The
engine and the UI are right there in the HTML, readable in
view-source.

## Reporting

If you find a way Quilt Live is leaking your state, please open an
issue. Privacy is a feature, not an afterthought.
