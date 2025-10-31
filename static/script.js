// Platform mapping based on common targetPlatform values
const PLATFORM_OPTIONS = [
  { label: 'Universal (no targetPlatform)', value: '' },
  { label: 'macOS Apple Silicon (darwin-arm64)', value: 'darwin-arm64' },
  { label: 'macOS Intel (darwin-x64)', value: 'darwin-x64' },
  { label: 'Windows x64 (win32-x64)', value: 'win32-x64' },
  { label: 'Windows ARM64 (win32-arm64)', value: 'win32-arm64' },
  { label: 'Linux x64 (linux-x64)', value: 'linux-x64' },
  { label: 'Linux ARM64 (linux-arm64)', value: 'linux-arm64' },
  { label: 'Linux ARM (linux-armhf)', value: 'linux-armhf' },
  { label: 'Alpine x64 (alpine-x64)', value: 'alpine-x64' },
  { label: 'Alpine ARM64 (alpine-arm64)', value: 'alpine-arm64' },
];

// Best-effort detection for a sensible default
function detectDefaultPlatform() {
  const ua = navigator.userAgent.toLowerCase();
  const arch = ua.includes('arm64') || ua.includes('aarch64') ? 'arm64' : (ua.includes('x64') || ua.includes('win64') || ua.includes('x86_64')) ? 'x64' : '';

  if (ua.includes('mac os x')) {
    return arch === 'arm64' ? 'darwin-arm64' : 'darwin-x64';
  }
  if (ua.includes('windows')) {
    return arch === 'arm64' ? 'win32-arm64' : 'win32-x64';
  }
  if (ua.includes('linux')) {
    // Heuristic for musl-based distros is unreliable in browser; prefer glibc linux
    if (arch === 'arm64') return 'linux-arm64';
    if (arch === 'x64') return 'linux-x64';
  }
  return '';
}

function populatePlatformSelect() {
  const select = document.getElementById('platform');
  select.innerHTML = '';
  PLATFORM_OPTIONS.forEach(opt => {
    const option = document.createElement('option');
    option.value = opt.value;
    option.textContent = opt.label;
    select.appendChild(option);
  });
  const detected = detectDefaultPlatform();
  if (detected) {
    select.value = detected;
    document.getElementById('platform-detected').textContent = `Detected: ${detected}`;
  } else {
    document.getElementById('platform-detected').textContent = 'Detected: universal';
  }
}

function buildDirectUrl(uniqueId, version, targetPlatform) {
  const [publisher, extension] = uniqueId.split('.');
  const base = `https://marketplace.visualstudio.com/_apis/public/gallery/publishers/${encodeURIComponent(publisher)}/vsextensions/${encodeURIComponent(extension)}/${encodeURIComponent(version)}/vspackage`;
  return targetPlatform ? `${base}?targetPlatform=${encodeURIComponent(targetPlatform)}` : base;
}

async function queryMarketplace(uniqueId) {
  const url = 'https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery?api-version=7.2-preview.1';
  const body = {
    filters: [
      {
        criteria: [
          { filterType: 7, value: uniqueId }, // itemName
        ],
        pageNumber: 1,
        pageSize: 1,
        sortBy: 0,
        sortOrder: 0,
      },
    ],
    assetTypes: [
      'Microsoft.VisualStudio.Services.VSIXPackage',
      'Microsoft.VisualStudio.Services.Icons.Default',
    ],
    flags: 1030, // IncludeVersions | IncludeFiles | IncludeVersionProperties
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json; api-version=7.2-preview.1',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Marketplace query failed: ${res.status}`);
  return res.json();
}

function clearResults() {
  document.getElementById('results').innerHTML = '';
}

function renderResults(uniqueId, payload, platformFilter, universalOnly) {
  const card = document.getElementById('results-card');
  const meta = document.getElementById('extension-meta');
  const results = document.getElementById('results');
  clearResults();
  const mainEl = document.getElementById('main');

  const items = payload?.results?.[0]?.extensions || [];
  if (!items.length) {
    meta.textContent = 'No results.';
    card.hidden = false;
    if (mainEl) mainEl.classList.remove('centered');
    return;
  }

  const item = items[0];
  const displayName = item.displayName || uniqueId;
  const publisher = item.publisher?.publisherName || uniqueId.split('.')[0];
  meta.textContent = `${displayName} by ${publisher}`;

  const versions = item.versions || [];
  // Sort versions descending by date
  versions.sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated));

  const tpl = document.getElementById('version-row-template');

  for (const v of versions) {
    const node = tpl.content.cloneNode(true);
    node.querySelector('.version-tag').textContent = v.version;
    node.querySelector('.version-date').textContent = new Date(v.lastUpdated).toLocaleString();

    const badges = node.querySelector('.badges');
    const props = Object.fromEntries((v.properties || []).map(p => [p.key, p.value]));
    if (props['Microsoft.VisualStudio.Services.TargetPlatform']) {
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = props['Microsoft.VisualStudio.Services.TargetPlatform'];
      badges.appendChild(b);
    }

    const files = (v.files || []).filter(f => f.assetType === 'Microsoft.VisualStudio.Services.VSIXPackage');

    // Group by explicit targetPlatform (in URL or property), treat missing as universal
    const assets = files.map(f => {
      const url = f.source;
      const tp = new URL(url, window.location.origin).searchParams.get('targetPlatform')
        || (f.assetType === 'Microsoft.VisualStudio.Services.VSIXPackage' && (f.targetPlatform || ''))
        || '';
      return { url, targetPlatform: tp };
    });

    const filtered = assets.filter(a => {
      if (universalOnly) return a.targetPlatform === '';
      if (!platformFilter) return true;
      return a.targetPlatform === platformFilter;
    });

    const container = node.querySelector('.assets');

    // If Marketplace didn’t expose an asset for this platform, still add a direct URL built by hand
    const needsManual = !universalOnly && platformFilter && !assets.some(a => a.targetPlatform === platformFilter);
    if (needsManual) {
      const manualUrl = buildDirectUrl(uniqueId, v.version, platformFilter);
      filtered.push({ url: manualUrl, targetPlatform: platformFilter });
    }

    // Always include universal link if available (or construct one)
    const hasUniversal = assets.some(a => a.targetPlatform === '');
    if (!universalOnly && !platformFilter && !hasUniversal) {
      filtered.push({ url: buildDirectUrl(uniqueId, v.version, ''), targetPlatform: '' });
    }

    if (!filtered.length) {
      const div = document.createElement('div');
      div.className = 'asset-row';
      div.innerHTML = '<em>No assets for current filters.</em>';
      container.appendChild(div);
    } else {
      for (const a of filtered) {
        const row = document.createElement('div');
        row.className = 'asset-row';
        const label = a.targetPlatform ? a.targetPlatform : 'universal';
        row.innerHTML = `
          <span class="badge ${a.targetPlatform ? 'accent' : 'good'}">${label}</span>
          <a href="${a.url}" target="_blank" rel="noreferrer noopener">Download</a>
          <button type="button" class="secondary copy-btn">Copy URL</button>
          <code>${a.url}</code>
        `;
        row.querySelector('.copy-btn').addEventListener('click', async () => {
          await navigator.clipboard.writeText(a.url);
          row.querySelector('.copy-btn').textContent = 'Copied!';
          setTimeout(() => (row.querySelector('.copy-btn').textContent = 'Copy URL'), 1000);
        });
        container.appendChild(row);
      }
    }

    results.appendChild(node);
  }

  document.getElementById('results-card').hidden = false;
  if (mainEl) mainEl.classList.remove('centered');
}

function attachHandlers() {
  const form = document.getElementById('search-form');
  const extensionInput = document.getElementById('extensionId');
  const platformSelect = document.getElementById('platform');
  const universalOnly = document.getElementById('universalOnly');
  const versionFilter = document.getElementById('version-filter');
  const buildBtn = document.getElementById('build-url');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = extensionInput.value.trim();
    if (!/^\w[\w-]*\.[\w-]+$/.test(id)) {
      alert('Please enter a valid Extension ID like "publisher.extension"');
      return;
    }
    const pf = platformSelect.value;
    const uOnly = universalOnly.checked;
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.setAttribute('data-loading', 'true');
    try {
      const data = await queryMarketplace(id);
      renderResults(id, data, pf, uOnly);
    } catch (err) {
      clearResults();
      document.getElementById('results-card').hidden = false;
      document.getElementById('extension-meta').textContent = String(err);
    const mainEl = document.getElementById('main');
    if (mainEl) mainEl.classList.remove('centered');
    } finally {
      submitBtn.disabled = false;
      submitBtn.removeAttribute('data-loading');
    }
  });

  // Build URL manually (without API) for quick download of latest version requires known version
  buildBtn.addEventListener('click', () => {
    const id = extensionInput.value.trim();
    if (!/^\w[\w-]*\.[\w-]+$/.test(id)) {
      alert('Please enter a valid Extension ID like "publisher.extension"');
      return;
    }
    const version = prompt('Enter version from Marketplace (e.g. 2024.17.2024100401):');
    if (!version) return;
    const url = buildDirectUrl(id, version.trim(), platformSelect.value);
    navigator.clipboard.writeText(url).then(() => alert('URL copied to clipboard:\n' + url));
  });

  // Simple client-side version filter: hide version detail blocks not matching substring
  versionFilter.addEventListener('input', () => {
    const q = versionFilter.value.trim().toLowerCase();
    document.querySelectorAll('.version-item').forEach(item => {
      const tag = item.querySelector('.version-tag').textContent.toLowerCase();
      item.style.display = q && !tag.includes(q) ? 'none' : '';
    });
  });

  // Copy all visible URLs
  const copyAllBtn = document.getElementById('copy-all');
  copyAllBtn.addEventListener('click', async () => {
    const visibleItems = Array.from(document.querySelectorAll('.version-item'))
      .filter(el => el.style.display !== 'none');
    const links = visibleItems.flatMap(el => Array.from(el.querySelectorAll('.assets a')).map(a => a.href));
    if (!links.length) {
      copyAllBtn.textContent = 'Nothing to copy';
      setTimeout(() => (copyAllBtn.textContent = 'Copy visible URLs'), 900);
      return;
    }
    await navigator.clipboard.writeText(links.join('\n'));
    const prev = copyAllBtn.textContent;
    copyAllBtn.textContent = 'Copied!';
    setTimeout(() => (copyAllBtn.textContent = prev), 1000);
  });
}

// Init
populatePlatformSelect();
attachHandlers();


