# AnimeClash AI

AnimeClash displays public anime fight uploads from the YouTube channel
[@aianimefight333](https://www.youtube.com/@aianimefight333).

Visitors can search by character, anime name, or crossover. Search matches video
titles, descriptions, and tags. Uploads are ordered by YouTube view count, highest
first. A search with no matches restores the full catalog. Video cards open on
YouTube. The voting page lets visitors vote for future matchups and suggest fights.

## Run locally

Use Node.js 22.9 or later. The server uses built-in Node modules and has no package
dependencies to install.

1. Enable YouTube Data API v3 in Google Cloud and create an API key restricted to that API.
2. Create .env beside package.json with the following content.
3. Run npm start from the project folder.

    YOUTUBE_API_KEY=your_api_key_here
    PORT=3000

Open [localhost:3000](http://localhost:3000). Restart the server after editing .env.
The API key stays on the server, and Git ignores .env. Configure the channel handle
in src/youtube.js.

See the [YouTube Data API setup guide](https://developers.google.com/youtube/v3/getting-started)
for project and credential setup.

## Automatic updates

While the page is open, the browser requests the catalog every minute.
The server refreshes the channel uploads and view counts on a request when its
five-minute cache expires. New public videos appear after YouTube exposes them
through its API and the next successful refresh completes.

The server reads every page of public uploads and orders videos by view count.
Include relevant character and anime names in titles, descriptions, or tags so
visitors can find them.

Without an API key, the catalog stays empty and displays a setup message.
On refresh failure, the server retains its last successful catalog and retries
after one minute on a subsequent request. The cache is held in memory and clears
when the server restarts. Local MP4 files and playback are no longer supported.

## Network access and verification

The server needs access to www.googleapis.com. Visitors need access to YouTube
to watch videos and to YouTube's image hosts to load thumbnails. A firewall can
prevent those connections. Certificate errors require a trusted connection or a
certificate setup approved by the network administrator.

Live channel sync is still unverified on this machine. The API key is missing,
and YouTube requests encountered certificate errors on the current network.
Search, view ordering, and refresh behavior were tested with simulated uploads.

## Project files

- src/server.js serves the UI, catalog, and voting API.
- src/youtube.js resolves the channel and retrieves uploads and view counts.
- public/index.html contains the interface.
- public/css/styles.css contains the styles.
- public/js/app.js handles search, catalog refresh, and voting.
- data/state.json persists interaction data, including votes.
- package.json defines the npm start command.
- .env contains local configuration and is ignored by Git.

The old MP4 files, media folder, and data/videos.json have been removed.

## Hosted interface preview

The GitHub Pages workflow publishes the public folder to the project URL.
The preview displays the interface and a link to the channel. Channel sync and
shared voting are pending on Pages. Local operation uses the Node API.

## Hosting

Use a host that runs the Node server and provides YOUTUBE_API_KEY.
Use persistent storage for data/state.json to keep votes across restarts.
GitHub Pages alone cannot run this server or its API routes.
