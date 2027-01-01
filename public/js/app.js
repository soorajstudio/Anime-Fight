const staticPreview = document.documentElement.dataset.hosting === 'pages';
const state = {
  videos: [],
  polls: [],
  searchQuery: '',
  votedPolls: new Set(JSON.parse(localStorage.getItem('ac_voted_polls') || '[]'))
};

// DOM Elements
const navArena = document.getElementById('navArena');
const navVote = document.getElementById('navVote');
const arenaView = document.getElementById('arenaView');
const voteView = document.getElementById('voteView');
const brandHome = document.getElementById('brandHome');
const searchInput = document.getElementById('searchInput');

const videoCountBadge = document.getElementById('videoCountBadge');
const pollCountBadge = document.getElementById('pollCountBadge');
// Vote Elements
const pollsGrid = document.getElementById('pollsGrid');
const suggestPollForm = document.getElementById('suggestPollForm');

// Helpers
function formatNumber(n) {
  return Number(n || 0).toLocaleString();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// View Switching
function switchView(viewName) {
  const isVote = viewName === 'vote';
  arenaView.classList.toggle('active', !isVote);
  voteView.classList.toggle('active', isVote);
  navArena.classList.toggle('active', !isVote);
  navVote.classList.toggle('active', isVote);
  window.location.hash = isVote ? '#vote' : '#arena';
}

navArena.addEventListener('click', () => switchView('arena'));
navVote.addEventListener('click', () => switchView('vote'));
brandHome.addEventListener('click', (e) => {
  e.preventDefault();
  switchView('arena');
});

async function init() {
  if (window.location.hash === '#vote') switchView('vote');
  refreshUploads();
  if (staticPreview) {
    pollCountBadge.textContent = '0';
    pollsGrid.textContent = 'Voting will be available when the service is connected.';
    suggestPollForm.querySelectorAll('input, textarea, button').forEach(field => { field.disabled = true; });
    return;
  }
  const response = await fetch('/api/polls');
  state.polls = (await response.json()).polls || [];
  renderPolls();
}

const channelStatus = document.getElementById('channelStatus');
const uploads = document.getElementById('uploads');
const player = document.getElementById('player');
const frame = player.querySelector('iframe');
player.addEventListener('close', () => frame.removeAttribute('src'));

async function refreshUploads() {
  try {
    const response = await fetch(staticPreview ? './videos.json' : '/api/videos', { cache: 'no-store' });
    if (!response.ok) throw new Error('Video list unavailable');
    let result = await response.json();
    if (result.error && !result.videos.length) {
      result = await (await fetch('./videos.json')).json();
      result.error = 'Showing saved uploads';
    }
    state.videos = result.videos;
    state.channel = result.handle;
    state.syncError = result.error;
    uploads.hidden = false;
    videoCountBadge.textContent = state.videos.length;
    renderPlaylist();
  } catch {
    channelStatus.textContent = 'Unable to refresh uploads. Retrying in one minute.';
  } finally {
    setTimeout(refreshUploads, 60000);
  }
}

function renderUploads(videos, fallback) {
  const heading = fallback ? 'No matches. Showing most viewed' : 'Most viewed first';
  channelStatus.textContent = [state.channel, state.syncError,
    state.videos.length ? heading : 'No public uploads available'].filter(Boolean).join(' · ');
  uploads.replaceChildren();
  for (const video of videos) {
    const card = document.createElement('a');
    card.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.id);
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    const image = document.createElement('img');
    image.loading = 'lazy';
    image.alt = '';
    image.src = video.thumbnail;
    const title = document.createElement('strong');
    title.textContent = video.title;
    const stats = document.createElement('span');
    const views = video.views == null ? '' : video.views.toLocaleString() + (video.views === 1 ? ' view · ' : ' views · ');
    stats.textContent = views + '▶ Play video';
    card.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      player.querySelector('a').href = card.href;
      frame.title = video.title;
      frame.src = 'https://www.youtube.com/embed/' + encodeURIComponent(video.id) + '?autoplay=1';
      player.showModal();
    });
    card.append(image, title, stats);
    uploads.append(card);
  }
}

function renderPlaylist() {
  const words = state.searchQuery.toLowerCase().split(/[^\p{L}\p{N}]+/u)
    .filter(word => word && !['vs', 'versus', 'x'].includes(word));
  const matches = state.videos.filter(v => {
    const text = [v.title, v.fighterA, v.fighterB, v.universeA, v.universeB,
      v.description, ...(v.tags || [])].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });
  renderUploads(matches.length ? matches : state.videos, !matches.length);
}

searchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value.trim();
  if (voteView.classList.contains("active")) switchView("arena");
  renderPlaylist();
});

// Next Fight Vote Polls
function renderPolls() {
  const totalVotes = state.polls.reduce((sum, p) => sum + (p.votes || 0), 0);
  pollCountBadge.textContent = state.polls.length;

  const sorted = [...state.polls].sort((a, b) => b.votes - a.votes);

  pollsGrid.innerHTML = sorted
    .map((p) => {
      const pct = totalVotes > 0 ? Math.round((p.votes / totalVotes) * 100) : 0;
      const isVoted = state.votedPolls.has(p.id);
      return `
        <div class="poll-card ${isVoted ? 'voted' : ''}">
          <div class="poll-fighters">
            <div class="poll-fighter">
              <span class="poll-fighter-name">${escapeHtml(p.fighterA)}</span>
              <span class="poll-universe">${escapeHtml(p.universeA)}</span>
            </div>
            <div class="poll-vs">VS</div>
            <div class="poll-fighter right">
              <span class="poll-fighter-name">${escapeHtml(p.fighterB)}</span>
              <span class="poll-universe">${escapeHtml(p.universeB)}</span>
            </div>
          </div>

          <p class="poll-tagline">${escapeHtml(p.tagline)}</p>

          <div class="poll-meter-wrap">
            <div class="poll-meter-bar">
              <div class="poll-meter-fill" style="width: ${pct}%; background: ${escapeHtml(p.accent || '#00e5ff')};"></div>
            </div>
            <div class="poll-stats-row">
              <span>${formatNumber(p.votes)} votes</span>
              <span>${pct}% of total</span>
            </div>
          </div>

          <button class="vote-btn" data-poll-id="${escapeHtml(p.id)}" type="button">
            ${isVoted ? '✓ Voted (Click to Remove)' : 'Vote for This Fight'}
          </button>
        </div>
      `;
    })
    .join('');

  pollsGrid.querySelectorAll('.vote-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pollId = btn.dataset.pollId;
      const alreadyVoted = state.votedPolls.has(pollId);
      const delta = alreadyVoted ? -1 : 1;

      if (alreadyVoted) {
        state.votedPolls.delete(pollId);
      } else {
        state.votedPolls.add(pollId);
      }
      localStorage.setItem('ac_voted_polls', JSON.stringify([...state.votedPolls]));

      const res = await fetch(`/api/polls/${encodeURIComponent(pollId)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta })
      }).then((r) => r.json());

      if (res.polls) {
        state.polls = res.polls;
        renderPolls();
      }
    });
  });
}

suggestPollForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (staticPreview) return;
  const fighterA = document.getElementById('suggestFighterA').value.trim();
  const universeA = document.getElementById('suggestUniverseA').value.trim();
  const fighterB = document.getElementById('suggestFighterB').value.trim();
  const universeB = document.getElementById('suggestUniverseB').value.trim();
  const tagline = document.getElementById('suggestTagline').value.trim();

  if (!fighterA || !fighterB) return;

  const res = await fetch('/api/polls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fighterA, universeA, fighterB, universeB, tagline })
  }).then((r) => r.json());

  if (res.poll && res.polls) {
    state.votedPolls.add(res.poll.id);
    localStorage.setItem('ac_voted_polls', JSON.stringify([...state.votedPolls]));
    state.polls = res.polls;
    suggestPollForm.reset();
    renderPolls();
  }
});

init();
