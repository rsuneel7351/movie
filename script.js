// CineVault — powered by the free TVmaze API (no key required)
// Docs: https://www.tvmaze.com/api

const API_BASE = 'https://api.tvmaze.com';

const els = {
  form: document.getElementById('search-form'),
  input: document.getElementById('search-input'),
  grid: document.getElementById('movie-grid'),
  loader: document.getElementById('loader'),
  empty: document.getElementById('empty-state'),
  error: document.getElementById('error-state'),
  errorMsg: document.getElementById('error-message'),
  retryBtn: document.getElementById('retry-btn'),
  resultCount: document.getElementById('result-count'),
  sectionTitle: document.getElementById('section-title'),
  gridView: document.getElementById('grid-view'),
  detailView: document.getElementById('detail-view'),
  detailContent: document.getElementById('detail-content'),
  backBtn: document.getElementById('back-btn'),
};

// In-memory cache of the last rendered result set, keyed by show id,
// so opening a detail page never needs a second network call.
let showCache = new Map();
let lastQuery = '';

/* ---------------- View state ---------------- */

function showGrid() {
  els.gridView.hidden = false;
  els.detailView.hidden = true;
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function showDetail() {
  els.gridView.hidden = true;
  els.detailView.hidden = false;
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ---------------- Rendering: cards ---------------- */

function starIcon() {
  return '<svg viewBox="0 0 20 20"><path d="M10 1.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L10 14.7l-5.2 2.8 1-5.8L1.5 7.6l5.9-.8L10 1.5z"/></svg>';
}

function stripTags(html) {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '');
}

function renderCard(show) {
  const img = show.image ? (show.image.medium || show.image.original) : null;
  const rating = show.rating && show.rating.average ? show.rating.average.toFixed(1) : null;
  const year = show.premiered ? show.premiered.slice(0, 4) : 'TBA';
  const genre = show.genres && show.genres.length ? show.genres[0] : 'Unclassified';

  const card = document.createElement('button');
  card.className = 'card';
  card.setAttribute('data-id', show.id);
  card.setAttribute('aria-label', `Open details for ${show.name}`);

  card.innerHTML = `
    <div class="card__poster-wrap">
      ${img
        ? `<img class="card__poster" src="${img}" alt="${show.name} poster" loading="lazy">`
        : `<div class="card__no-image">${show.name}</div>`}
      ${rating ? `<span class="card__rating">${starIcon()}${rating}</span>` : ''}
    </div>
    <div class="card__body">
      <p class="card__title">${show.name}</p>
      <p class="card__meta">${year} · ${genre}</p>
    </div>
  `;

  card.addEventListener('click', () => openDetail(show.id));
  return card;
}

function renderGrid(shows) {
  els.grid.innerHTML = '';
  showCache = new Map();

  if (!shows.length) {
    els.empty.hidden = false;
    els.resultCount.textContent = '';
    return;
  }

  els.empty.hidden = true;
  shows.forEach(show => {
    showCache.set(String(show.id), show);
    els.grid.appendChild(renderCard(show));
  });

  els.resultCount.textContent = `${shows.length} title${shows.length === 1 ? '' : 's'}`;
}

/* ---------------- Rendering: detail page ---------------- */

function renderDetail(show) {
  const img = show.image ? (show.image.original || show.image.medium) : '';
  const rating = show.rating && show.rating.average ? show.rating.average.toFixed(1) : '—';
  const year = show.premiered ? show.premiered.slice(0, 4) : 'TBA';
  const ended = show.ended ? show.ended.slice(0, 4) : (show.status === 'Running' ? 'Present' : null);
  const network = (show.network && show.network.name) || (show.webChannel && show.webChannel.name) || 'Independent';
  const runtime = show.averageRuntime || show.runtime;
  const genres = show.genres && show.genres.length ? show.genres : ['Unclassified'];
  const summary = stripTags(show.summary) || 'No synopsis is available for this title yet.';
  const country = (show.network && show.network.country && show.network.country.name)
    || (show.webChannel && show.webChannel.country && show.webChannel.country.name)
    || 'Unknown';

  els.detailContent.innerHTML = `
    <div class="detail-hero" style="${img ? `background-image:url('${img}')` : ''}">
      <div class="detail-hero__inner">
        ${img
          ? `<img class="detail-poster" src="${img}" alt="${show.name} poster">`
          : `<div class="detail-poster" style="display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--gray-dim);text-align:center;padding:8px;">${show.name}</div>`}
        <div class="detail-heading">
          <h1 class="detail-title">${show.name}</h1>
          <div class="detail-meta-row">
            <span class="rating-pill">${starIcon()} ${rating}</span>
            <span>${year}${ended ? ` – ${ended}` : ''}</span>
            <span>${show.type || 'Show'}</span>
            ${runtime ? `<span>${runtime} min</span>` : ''}
            <span>${show.language || ''}</span>
          </div>
          <div class="genre-list">
            ${genres.map(g => `<span class="genre-pill">${g}</span>`).join('')}
          </div>
        </div>
      </div>
    </div>

    <div class="detail-body">
      <div class="detail-section">
        <h3>Synopsis</h3>
        <p class="detail-summary">${summary}</p>
      </div>
      <div class="detail-section">
        <h3>Details</h3>
        <dl class="info-card">
          <div class="info-row"><dt>Status</dt><dd>${show.status || 'Unknown'}</dd></div>
          <div class="info-row"><dt>Network</dt><dd>${network}</dd></div>
          <div class="info-row"><dt>Country</dt><dd>${country}</dd></div>
          <div class="info-row"><dt>Premiered</dt><dd>${show.premiered || 'TBA'}</dd></div>
          <div class="info-row"><dt>Official site</dt><dd>${show.officialSite ? `<a href="${show.officialSite}" target="_blank" rel="noopener">Visit site</a>` : '—'}</dd></div>
        </dl>
      </div>
    </div>
  `;
}

/* ---------------- Navigation / routing ---------------- */

function openDetail(id, pushHistory = true) {
  let show = showCache.get(String(id));

  if (show) {
    renderDetail(show);
    showDetail();
    if (pushHistory) history.pushState({ id }, '', `#show/${id}`);
    return;
  }

  // Fallback: fetch directly if not in cache (e.g. deep link)
  fetch(`${API_BASE}/shows/${id}`)
    .then(res => {
      if (!res.ok) throw new Error('Title not found');
      return res.json();
    })
    .then(data => {
      showCache.set(String(id), data);
      renderDetail(data);
      showDetail();
      if (pushHistory) history.pushState({ id }, '', `#show/${id}`);
    })
    .catch(() => {
      showGrid();
    });
}

els.backBtn.addEventListener('click', () => {
  history.pushState({}, '', window.location.pathname);
  showGrid();
});

window.addEventListener('popstate', (e) => {
  const hash = window.location.hash;
  const match = hash.match(/#show\/(\d+)/);
  if (match) {
    openDetail(match[1], false);
  } else {
    showGrid();
  }
});

/* ---------------- Data fetching ---------------- */

function setLoading(isLoading) {
  els.loader.hidden = !isLoading;
  els.grid.hidden = isLoading;
  els.error.hidden = true;
  if (isLoading) els.empty.hidden = true;
}

function fetchDefaultShows() {
  setLoading(true);
  els.sectionTitle.textContent = 'Now in the Vault';

  fetch(`${API_BASE}/shows?page=0`)
    .then(res => {
      if (!res.ok) throw new Error('Could not load the vault right now.');
      return res.json();
    })
    .then(data => {
      // Sort by rating so the strongest titles lead, then trim to a curated set
      const curated = data
        .filter(s => s.rating && s.rating.average)
        .sort((a, b) => b.rating.average - a.rating.average)
        .slice(0, 24);
      setLoading(false);
      renderGrid(curated);
    })
    .catch(err => {
      setLoading(false);
      showError(err.message);
    });
}

function searchShows(query) {
  setLoading(true);
  els.sectionTitle.textContent = `Results for “${query}”`;

  fetch(`${API_BASE}/search/shows?q=${encodeURIComponent(query)}`)
    .then(res => {
      if (!res.ok) throw new Error('Search failed. Try again.');
      return res.json();
    })
    .then(data => {
      const shows = data.map(r => r.show);
      setLoading(false);
      renderGrid(shows);
    })
    .catch(err => {
      setLoading(false);
      showError(err.message);
    });
}

function showError(message) {
  els.error.hidden = false;
  els.errorMsg.textContent = message || 'Something went wrong loading titles. Try again.';
  els.grid.innerHTML = '';
  els.resultCount.textContent = '';
}

/* ---------------- Search interactions ---------------- */

let debounceTimer = null;

els.input.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  const value = els.input.value.trim();

  debounceTimer = setTimeout(() => {
    if (value === lastQuery) return;
    lastQuery = value;
    if (value.length === 0) {
      fetchDefaultShows();
    } else if (value.length >= 2) {
      searchShows(value);
    }
  }, 400);
});

els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(debounceTimer);
  const value = els.input.value.trim();
  lastQuery = value;
  if (value.length === 0) {
    fetchDefaultShows();
  } else {
    searchShows(value);
  }
});

els.retryBtn.addEventListener('click', () => {
  if (lastQuery) searchShows(lastQuery);
  else fetchDefaultShows();
});

/* ---------------- Init ---------------- */

(function init() {
  const hash = window.location.hash;
  const match = hash.match(/#show\/(\d+)/);
  fetchDefaultShows();
  if (match) {
    // Deep link on load — fetch the specific show directly
    setTimeout(() => openDetail(match[1], false), 0);
  }
})();