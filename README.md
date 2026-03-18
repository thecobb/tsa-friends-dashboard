# TSA Wait Times Dashboard

A lightweight static dashboard for TSA airport security waits using CNN's summary feed:

- Feed: `https://ix.cnn.io/data/tsa/tsa_wait_times_summary.json`
- Source chain: CNN summary JSON → per-airport `source_url` links to the airport's own wait-time page

## Features

- Plain HTML/CSS/JS; no build step
- Mobile-friendly responsive layout
- Summary cards for reporting airports, max wait, average wait, and feed success rate
- Searchable, filterable, sortable airport table
- Color-coded wait badges
- Last-updated timestamp from the feed
- Direct airport source links from `source_url`
- Failed-airports section
- Auto-refresh every 5 minutes
- Graceful loading and error states

## Files

- `index.html` — app structure and content
- `style.css` — responsive styling
- `app.js` — data fetch/render logic

## Run locally

Because the app fetches a remote JSON feed, use a simple local web server instead of opening the HTML file directly.

### Python

```bash
cd /tmp/tsa-friends-dashboard
python3 -m http.server 8000
```

Then open: <http://localhost:8000>

### Node

```bash
cd /tmp/tsa-friends-dashboard
npx serve .
```

## Host anywhere static

You can host this on GitHub Pages, Netlify, Vercel static hosting, Cloudflare Pages, S3, or any plain web server. No server-side code is required.

### GitHub Pages (prepped)

This repo now includes:

- `.github/workflows/deploy-pages.yml`
- `.nojekyll`

Quick publish flow:

1. Create a new GitHub repo and push these files to the `main` branch.
2. In GitHub, open **Settings → Pages**.
3. Set **Source** to **GitHub Actions**.
4. Push to `main` (or run the workflow manually).
5. Your site will publish at `https://<your-username>.github.io/<repo-name>/`.

### Cloudflare Pages (prepped)

This repo also includes `wrangler.toml` with:

- `pages_build_output_dir = "."`

Quick publish flow:

1. Create a new Git repo and push these files.
2. In Cloudflare Pages, choose **Connect to Git**.
3. Select this repo.
4. Use these build settings:
   - **Framework preset:** None
   - **Build command:** *(leave blank)*
   - **Build output directory:** `.`
5. Deploy.

Because this is a pure static site, Cloudflare Pages does not need a build step.

## Config

The feed URL and refresh interval are kept in one place at the top of `app.js`:

```js
const CONFIG = {
  FEED_URL: 'https://ix.cnn.io/data/tsa/tsa_wait_times_summary.json',
  REFRESH_MS: 5 * 60 * 1000,
};
```

## Data-source explanation

This dashboard does **not** scrape airport sites directly.

1. It fetches CNN's public summary feed at `ix.cnn.io`.
2. The feed contains airport-level wait snapshots plus a `source_url` for each successful airport.
3. Each `source_url` points to the airport page CNN appears to use as the underlying source.
4. The feed also includes a `failed_airports` list for airports CNN expected but could not populate on that refresh.

That means this dashboard is best understood as a clean viewer over CNN's aggregation layer, with direct links back to airport-specific sources for verification.

## Notes

- The feed currently appears to report the **longest active checkpoint wait** per airport.
- CORS is enabled on the feed (`access-control-allow-origin: *`), so client-side fetches work from normal static hosting.
- If the feed is temporarily unavailable, the dashboard shows an error state and preserves the last successful data in memory for the current page session.
