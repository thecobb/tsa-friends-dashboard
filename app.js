const CONFIG = {
  FEED_URL: 'https://ix.cnn.io/data/tsa/tsa_wait_times_summary.json',
  REFRESH_MS: 5 * 60 * 1000,
};

const state = {
  airports: [],
  failedAirports: [],
  meta: null,
  search: '',
  category: 'all',
  sort: 'wait-desc',
  lastSuccessfulFetchAt: null,
};

const elements = {
  summaryGrid: document.getElementById('summary-grid'),
  summaryCardTemplate: document.getElementById('summary-card-template'),
  feedStatus: document.getElementById('feed-status'),
  lastUpdated: document.getElementById('last-updated'),
  statusBanner: document.getElementById('status-banner'),
  searchInput: document.getElementById('search-input'),
  categoryFilter: document.getElementById('category-filter'),
  sortSelect: document.getElementById('sort-select'),
  tableBody: document.getElementById('airport-table-body'),
  failedAirports: document.getElementById('failed-airports'),
  failedCount: document.getElementById('failed-count'),
};

function getWaitCategory(minutes) {
  if (minutes <= 10) return 'low';
  if (minutes <= 25) return 'medium';
  return 'high';
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatRelative(value) {
  if (!value) return '—';
  const diffMs = new Date(value).getTime() - Date.now();
  const absMs = Math.abs(diffMs);
  const minutes = Math.round(absMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function setBanner(message, tone = 'info') {
  elements.statusBanner.textContent = message;
  elements.statusBanner.className = `status-banner ${tone}`;
}

function renderSummary() {
  const airports = state.airports;
  const waits = airports.map((airport) => Number(airport.longest_wait) || 0);
  const maxWait = waits.length ? Math.max(...waits) : 0;
  const avgWait = waits.length ? (waits.reduce((sum, value) => sum + value, 0) / waits.length).toFixed(1) : '0.0';
  const highCount = airports.filter((airport) => getWaitCategory(Number(airport.longest_wait) || 0) === 'high').length;
  const successRate = state.meta && state.meta.total_count
    ? `${Math.round((state.meta.successful_count / state.meta.total_count) * 100)}%`
    : '—';

  const cards = [
    {
      label: 'Airports reporting',
      value: `${airports.length}`,
      subtext: `${state.meta?.total_count ?? airports.length} tracked in current CNN snapshot`,
    },
    {
      label: 'Longest current wait',
      value: `${maxWait} min`,
      subtext: airports.find((airport) => Number(airport.longest_wait) === maxWait)?.airport_code
        ? `Highest wait right now: ${airports.find((airport) => Number(airport.longest_wait) === maxWait).airport_code}`
        : 'No data available',
    },
    {
      label: 'Average wait',
      value: `${avgWait} min`,
      subtext: `${highCount} airports are currently in the high-wait band`,
    },
    {
      label: 'Feed success rate',
      value: successRate,
      subtext: `${state.meta?.successful_count ?? 0} successful, ${state.failedAirports.length} failed`,
    },
  ];

  elements.summaryGrid.innerHTML = '';
  cards.forEach((card) => {
    const node = elements.summaryCardTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector('.summary-label').textContent = card.label;
    node.querySelector('.summary-value').textContent = card.value;
    node.querySelector('.summary-subtext').textContent = card.subtext;
    elements.summaryGrid.appendChild(node);
  });
}

function filterAndSortAirports() {
  const search = state.search.trim().toLowerCase();
  const filtered = state.airports.filter((airport) => {
    const haystack = [airport.airport_code, airport.airport_name, airport.location, airport.checkpoint_location]
      .join(' ')
      .toLowerCase();
    const matchesSearch = !search || haystack.includes(search);
    const matchesCategory = state.category === 'all' || getWaitCategory(Number(airport.longest_wait) || 0) === state.category;
    return matchesSearch && matchesCategory;
  });

  filtered.sort((left, right) => {
    switch (state.sort) {
      case 'wait-asc':
        return (Number(left.longest_wait) || 0) - (Number(right.longest_wait) || 0);
      case 'airport-asc':
        return left.airport_name.localeCompare(right.airport_name);
      case 'airport-desc':
        return right.airport_name.localeCompare(left.airport_name);
      case 'updated-desc':
        return new Date(right.last_updated).getTime() - new Date(left.last_updated).getTime();
      case 'updated-asc':
        return new Date(left.last_updated).getTime() - new Date(right.last_updated).getTime();
      case 'wait-desc':
      default:
        return (Number(right.longest_wait) || 0) - (Number(left.longest_wait) || 0);
    }
  });

  return filtered;
}

function renderTable() {
  const airports = filterAndSortAirports();
  elements.tableBody.innerHTML = '';

  if (!airports.length) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="6" class="empty-state">No airports match the current search/filter.</td>';
    elements.tableBody.appendChild(row);
    return;
  }

  airports.forEach((airport) => {
    const minutes = Number(airport.longest_wait) || 0;
    const category = getWaitCategory(minutes);
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>
        <div class="airport-code">${airport.airport_code}</div>
        <div class="airport-name">${airport.airport_name}</div>
      </td>
      <td>${airport.location || '—'}</td>
      <td><span class="badge ${category}">${minutes} ${airport.wait_measure || 'min'}</span></td>
      <td>${airport.checkpoint_location || '—'}</td>
      <td>
        <div>${formatDateTime(airport.last_updated)}</div>
        <div class="muted">${formatRelative(airport.last_updated)}</div>
      </td>
      <td><a class="source-link" href="${airport.source_url}" target="_blank" rel="noreferrer">Open source ↗</a></td>
    `;
    elements.tableBody.appendChild(row);
  });
}

function renderFailedAirports() {
  const failed = state.failedAirports;
  elements.failedCount.textContent = String(failed.length);
  elements.failedAirports.innerHTML = '';

  if (!failed.length) {
    elements.failedAirports.className = 'failed-list empty-list';
    elements.failedAirports.textContent = 'No failed airports right now.';
    return;
  }

  elements.failedAirports.className = 'failed-list';
  failed.forEach((code) => {
    const span = document.createElement('span');
    span.className = 'failed-airport';
    span.textContent = code;
    elements.failedAirports.appendChild(span);
  });
}

function renderMeta() {
  elements.lastUpdated.textContent = state.meta?.last_updated_str || formatDateTime(state.meta?.last_updated);
  elements.feedStatus.textContent = state.lastSuccessfulFetchAt ? 'Live' : 'Loading…';
}

async function fetchData() {
  const isFirstLoad = !state.lastSuccessfulFetchAt;
  setBanner(isFirstLoad ? 'Fetching live data…' : 'Refreshing live data…', 'info');
  if (isFirstLoad) {
    elements.feedStatus.textContent = 'Loading…';
  }

  try {
    const response = await fetch(`${CONFIG.FEED_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Feed request failed (${response.status})`);
    }

    const payload = await response.json();
    state.airports = Array.isArray(payload.airports) ? payload.airports : [];
    state.failedAirports = Array.isArray(payload.failed_airports) ? payload.failed_airports : [];
    state.meta = payload;
    state.lastSuccessfulFetchAt = new Date().toISOString();

    renderSummary();
    renderTable();
    renderFailedAirports();
    renderMeta();

    const successMessage = state.failedAirports.length
      ? `Updated ${state.airports.length} airports. ${state.failedAirports.length} airport${state.failedAirports.length === 1 ? '' : 's'} failed in the feed.`
      : `Updated ${state.airports.length} airports with no reported feed failures.`;
    setBanner(successMessage, state.failedAirports.length ? 'warning' : 'success');
  } catch (error) {
    console.error(error);
    elements.feedStatus.textContent = state.lastSuccessfulFetchAt ? 'Stale' : 'Offline';
    if (!state.lastSuccessfulFetchAt) {
      elements.summaryGrid.innerHTML = '';
      elements.tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">Unable to load the live feed right now.</td></tr>';
      renderFailedAirports();
    }
    setBanner(`Could not load the CNN feed. ${error.message}`, 'error');
  }
}

function attachEventHandlers() {
  elements.searchInput.addEventListener('input', (event) => {
    state.search = event.target.value;
    renderTable();
  });

  elements.categoryFilter.addEventListener('change', (event) => {
    state.category = event.target.value;
    renderTable();
  });

  elements.sortSelect.addEventListener('change', (event) => {
    state.sort = event.target.value;
    renderTable();
  });
}

attachEventHandlers();
fetchData();
setInterval(fetchData, CONFIG.REFRESH_MS);
