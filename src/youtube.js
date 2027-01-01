const handle = '@aianimefight333';
const refreshMs = 5 * 60 * 1000;
let uploads;
let cache;
let nextUpdate = 0;
let pending;

async function request(resource, params) {
  const url = new URL('https://www.googleapis.com/youtube/v3/' + resource);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { 'X-Goog-Api-Key': process.env.YOUTUBE_API_KEY },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('YouTube returned HTTP ' + response.status);
  return response.json();
}

async function loadUploads() {
  if (!uploads) {
    const channels = await request('channels', { forHandle: handle, part: 'contentDetails' });
    uploads = channels.items[0]?.contentDetails.relatedPlaylists.uploads;
    if (!uploads) throw new Error('Channel unavailable');
  }
  const videos = [];
  let pageToken = '';
  do {
    const page = await request('playlistItems', {
      playlistId: uploads, part: 'contentDetails', maxResults: 50, pageToken
    });
    const ids = page.items.map(item => item.contentDetails.videoId);
    if (ids.length) {
      const details = await request('videos', {
        id: ids.join(','), part: 'snippet,statistics,status'
      });
      for (const { id, snippet, statistics, status } of details.items) {
        if (status.privacyStatus !== 'public') continue;
        videos.push({
          id, title: snippet.title, description: snippet.description,
          tags: snippet.tags || [], views: Number(statistics?.viewCount || 0),
          thumbnail: (snippet.thumbnails.medium || snippet.thumbnails.default).url
        });
      }
    }
    pageToken = page.nextPageToken;
  } while (pageToken);
  return videos.sort((a, b) => b.views - a.views);
}

async function catalog() {
  if (Date.now() >= nextUpdate && !pending) {
    pending = loadUploads().then(videos => {
      cache = { handle, videos };
    }).catch(err => {
      console.error('YouTube sync:', err.cause?.code || err.message);
      cache = { handle, videos: cache?.videos || [], error: 'Channel refresh failed. Retrying automatically.' };
    }).finally(() => {
      nextUpdate = Date.now() + (cache.error ? 60000 : refreshMs);
      pending = null;
    });
  }
  await pending;
  return cache;
}

module.exports = { catalog, handle };
