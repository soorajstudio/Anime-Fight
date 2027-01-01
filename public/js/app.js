const staticPreview = document.documentElement.dataset.hosting === 'pages';
const state = {
  videos: [],
  polls: [],
  votedPolls: new Set(JSON.parse(localStorage.getItem('ac_voted_polls') || '[]'))
};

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

const $ = id => document.getElementById(id);
const icons = {
  search: '<circle cx="10" cy="10" r="7.5"/><path d="m16 16 6 6"/>',
  youtube: '<rect x="1" y="5" rx="4" width="22" height="14" fill="currentColor"/><path fill="#111" stroke="none" d="M10 8v8l7-4z"/>',
  play: '<path fill="currentColor" d="M5 3v18l15-9z"/>',
  plus: '<path d="M12 3v18M3 12h18"/>',
  check: '<path d="m3 12 6 6 12-13"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  eye: '<path d="M1 12Q12 -4 23 12Q12 28 1 12Z"/><circle cx="12" cy="12" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>'
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));

const themeToggle = $('themeToggle');
function applyTheme(theme) {
  const isLight = theme === 'light';
  document.documentElement.dataset.theme = theme;
  if (themeToggle) {
    themeToggle.innerHTML = icon(isLight ? 'moon' : 'sun');
    themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    themeToggle.setAttribute('aria-pressed', String(isLight));
  }
}
applyTheme(localStorage.getItem('ac_theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
themeToggle?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  localStorage.setItem('ac_theme', next);
  applyTheme(next);
});

const saved = new Set(JSON.parse(localStorage.getItem('ac_list') || '[]'));
const player = $('player');
const frame = player.querySelector('iframe');
const samurai = 'X6NaPiGnBbI';
let slides = [], index = 0, page, searching = false;
function play(video) {
  if (!video) return;
  player.querySelector('a').href = 'https://www.youtube.com/watch?v=' + video.id;
  frame.title = video.title;
  frame.src = 'https://www.youtube.com/embed/' + video.id + '?autoplay=1';
  player.showModal();
}
player.onclose = () => frame.removeAttribute('src');
player.onclick = e => { if (e.target === player) player.close(); };

function toggle(video) {
  if (!video) return;
  if (saved.has(video.id)) saved.delete(video.id);
  else saved.add(video.id);
  localStorage.setItem('ac_list', JSON.stringify([...saved]));
  updateButtons();
  if (page === 'saved') render();
}
function updateButtons() {
  $('save').dataset.save = slides[index]?.id || '';
  document.querySelectorAll('[data-save]').forEach(button => {
    const active = saved.has(button.dataset.save);
    button.setAttribute('aria-pressed', active);
    button.innerHTML = icon(active ? 'check' : 'plus') + (button.id ? 'My List' : '');
  });
}
function showSlide(n) {
  if (!slides.length) return;
  index = (n + slides.length) % slides.length;
  const video = slides[index];
  const [title, subtitle] = video.title.split('|').map(s => s.trim());
  const [first, second] = title.split(/ vs\.? /i);
  $('headline').textContent = first;
  if (second) {
    const em = document.createElement('em');
    em.textContent = 'vs ' + second;
    $('headline').append(em);
  }
  $('headline').classList.toggle('long', Math.max(first.length, second?.length + 3 || 0) > 14);
  $('subtitle').textContent = subtitle || '';
  $('hero').classList.toggle('thumbnail', video.id !== samurai);
  $('art').style.backgroundImage = video.id === samurai ? '' : 'url("https://i.ytimg.com/vi/' + video.id + '/hqdefault.jpg")';
  $('number').textContent = String(index+1).padStart(2,'0');
  $('total').textContent = String(slides.length).padStart(2,'0');
  $('tracks').replaceChildren(...slides.map((v,i) => {
    const b = document.createElement('button');
    b.ariaLabel = v.title;
    b.classList.toggle('current', i === index);
    b.onclick = () => showSlide(i);
    return b;
  }));
  updateButtons();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('art').animate([{opacity:.25,transform:'scale(1.04)'}, {opacity:1,transform:'none'}],600);
    $('headline').animate([{opacity:0,transform:'translateY(15px)'},{opacity:1,transform:'none'}],350);
  }
}
$('watch').onclick = () => play(slides[index]);
$('save').onclick = () => toggle(slides[index]);
$('prev').onclick = () => showSlide(index-1);
$('next').onclick = () => showSlide(index+1);

function render() {
  const words = $('query').value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w && !['vs','x','versus'].includes(w));
  const videos = state.videos.filter(v => {
    if (page === 'saved' && !saved.has(v.id)) return false;
    const text = [v.title,v.description,...(v.tags || [])].join(' ').toLowerCase();
    return words.every(w => text.includes(w));
  });
  if ($('sort').value === 'title') videos.sort((a,b) => a.title.localeCompare(b.title));
  $('status').textContent = videos.length ? '' : words.length ? 'No matches. Try another fighter or series.' :
    page === 'saved' ? 'Use + on a battle to save it here on this device.' : 'No battles available.';
  $('uploads').replaceChildren(...videos.map(v => {
    const card = document.createElement('article');
    card.innerHTML = '<button class="card"><span class="thumb"><img alt="">'+icon('play')+'</span><strong></strong><small>'+icon('eye')+'</small></button><button class="add"></button>';
    const img = card.querySelector('img');
    img.src = v.thumbnail;
    img.loading = 'lazy';
    card.querySelector('strong').textContent = v.title.split('|')[0].trim();
    card.querySelector('small').append(v.views == null ? 'YouTube' : formatNumber(v.views) + (v.views === 1 ? ' view' : ' views'));
    card.querySelector('.card').onclick = () => play(v);
    const add = card.querySelector('.add');
    add.dataset.save = v.id;
    add.ariaLabel = 'My List — ' + v.title;
    add.onclick = () => toggle(v);
    return card;
  }));
  updateButtons();
}
function route() {
  page = location.hash.slice(1);
  if (!['battles','saved','vote'].includes(page) || (staticPreview && page === 'vote')) page = 'home';
  $('arena').hidden = page === 'vote';
  $('voteView').hidden = page !== 'vote';
  $('hero').hidden = page !== 'home' || searching || !slides.length;
  $('heading').textContent = page === 'saved' ? 'My List' : 'All Battles';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.hash === '#'+page));
  $('find').hidden = !searching;
  if (!searching) $('query').value = '';
  render();
  window.scrollTo(0,0);
}
window.onhashchange = () => { searching = false; route(); };
document.querySelectorAll('header a[href^="#"]').forEach(link => {
  link.onclick = () => {
    if (searching && link.hash === location.hash) {
      searching = false;
      route();
    }
  };
});
$('search').onclick = () => {
  if (page === 'vote') history.pushState(null,'','#battles');
  searching = !searching;
  route();
  if (searching) $('query').focus();
};
$('clear').onclick = () => { searching = false; route(); $('search').focus(); };
$('query').oninput = render;
const sortBtn = $('sortBtn'), sortMenu = $('sortMenu');
sortBtn.insertAdjacentHTML('beforeend', icon('down'));
const closeSort = () => { sortMenu.hidden = true; sortBtn.setAttribute('aria-expanded', 'false'); };
sortBtn.onclick = e => {
  e.stopPropagation();
  const open = sortMenu.hidden;
  sortMenu.hidden = !open;
  sortBtn.setAttribute('aria-expanded', String(open));
};
sortMenu.querySelectorAll('[role="option"]').forEach(opt => {
  opt.onclick = () => {
    $('sort').value = opt.dataset.value;
    sortBtn.querySelector('span').textContent = opt.textContent;
    sortMenu.querySelectorAll('[role="option"]').forEach(o => o.setAttribute('aria-selected', String(o === opt)));
    closeSort();
    render();
  };
});
document.addEventListener('click', e => { if (!e.target.closest('#sortWrap')) closeSort(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sortMenu.hidden) { closeSort(); sortBtn.focus(); } });

async function refresh() {
  try {
    let data;
    if (!staticPreview) data = await (await fetch('/api/videos')).json();
    if (!data || (data.error && !data.videos.length)) data = await (await fetch('./videos.json',{cache:'no-store'})).json();
    if (state.videos.length && JSON.stringify(data.videos) === JSON.stringify(state.videos)) {
      if ($('status').textContent.startsWith('Could not refresh')) render();
      return;
    }
    const current = slides[index]?.id;
    state.videos = data.videos;
    slides = [samurai,'bf7Yq202KdM','NyulxNEuhYU'].map(id => state.videos.find(v => v.id === id)).filter(Boolean);
    if (!slides.length) slides = state.videos.slice(0,3);
    showSlide(Math.max(0,slides.findIndex(v => v.id === current)));
    $('hero').hidden = page !== 'home' || searching || !slides.length;
    render();
  } catch {
    $('status').textContent = 'Could not refresh battles. Retrying in one minute.';
  } finally {
    setTimeout(refresh,60000);
  }
}
async function init() {
  $('navVote').hidden = staticPreview;
  route();
  $('status').textContent = 'Loading battles…';
  refresh();
  if (!staticPreview) {
    state.polls = (await (await fetch('/api/polls')).json()).polls;
    renderPolls();
  }
}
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
