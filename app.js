(function () {
  var root = document.documentElement;
  var themeToggle = document.getElementById('themeToggle');
  var themeLabel = document.getElementById('themeLabel');
  var themeMeta = document.getElementById('themeColorMeta');
  var STORAGE_KEY = 'aniflix-theme';

  function applyTheme(theme, persist) {
    var next = theme === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    if (themeMeta) {
      themeMeta.setAttribute('content', next === 'light' ? '#FFFBFF' : '#141414');
    }
    if (themeToggle) {
      var isLight = next === 'light';
      themeToggle.setAttribute('aria-pressed', String(isLight));
      themeToggle.setAttribute(
        'aria-label',
        isLight ? 'Ganti ke mode gelap' : 'Ganti ke mode terang'
      );
    }
    if (themeLabel) {
      themeLabel.textContent = next === 'light' ? 'Gelap' : 'Terang';
    }
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (e) {
        // Ignore storage errors in restricted browsing contexts.
      }
    }
  }

  applyTheme(root.getAttribute('data-theme') || 'dark', false);

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var current = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyTheme(current === 'light' ? 'dark' : 'light', true);
    });
  }

  if (window.matchMedia) {
    var schemeQuery = window.matchMedia('(prefers-color-scheme: light)');
    var onSchemeChange = function (event) {
      var saved = null;
      try {
        saved = localStorage.getItem(STORAGE_KEY);
      } catch (e) {
        saved = null;
      }
      if (!saved) {
        applyTheme(event.matches ? 'light' : 'dark', false);
      }
    };
    if (typeof schemeQuery.addEventListener === 'function') {
      schemeQuery.addEventListener('change', onSchemeChange);
    }
  }

  var menuToggle = document.getElementById('menuToggle');
  var mobileNav = document.getElementById('mobileNav');

  function setMenuOpen(open, restoreFocus) {
    if (!menuToggle || !mobileNav) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute(
      'aria-label',
      open ? 'Tutup menu navigasi' : 'Buka menu navigasi'
    );
    mobileNav.hidden = !open;
    if (!open && restoreFocus) {
      menuToggle.focus();
    }
  }

  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', function () {
      var isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isOpen, false);
    });

    mobileNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenuOpen(false, false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false, true);
      }
    });

    document.addEventListener('click', function (event) {
      if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
      if (!mobileNav.contains(event.target) && !menuToggle.contains(event.target)) {
        setMenuOpen(false, false);
      }
    });

    var desktopQuery = window.matchMedia('(min-width: 860px)');
    if (typeof desktopQuery.addEventListener === 'function') {
      desktopQuery.addEventListener('change', function (event) {
        if (event.matches) {
          setMenuOpen(false, false);
        }
      });
    }
  }

  // Accessible platform filter tabs with arrow/Home/End keyboard navigation.
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.filter-tab'));
  var featurePanel = document.getElementById('featureIndex');
  var filterItems = Array.prototype.slice.call(
    document.querySelectorAll('[data-platforms]')
  );
  var filterLive = document.getElementById('filterLive');

  function activateTab(selectedTab, moveFocus) {
    var filter = selectedTab.getAttribute('data-filter') || 'all';
    var visibleCount = 0;

    tabs.forEach(function (tab) {
      var active = tab === selectedTab;
      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('tabindex', active ? '0' : '-1');
    });

    if (featurePanel) {
      featurePanel.setAttribute('aria-labelledby', selectedTab.id);
    }

    filterItems.forEach(function (item) {
      var platforms = (item.getAttribute('data-platforms') || '').split(/\s+/);
      var show = filter === 'all' || platforms.indexOf(filter) !== -1;
      item.classList.toggle('is-filtered-out', !show);
      if (show) visibleCount += 1;
    });

    if (filterLive) {
      var labelMap = {
        all: 'semua platform',
        android: 'Android',
        windows: 'Windows'
      };
      filterLive.textContent = 'Menampilkan ' + visibleCount + ' fitur untuk ' + (labelMap[filter] || filter) + '.';
    }

    if (moveFocus) {
      selectedTab.focus();
    }
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      activateTab(tab, false);
    });

    tab.addEventListener('keydown', function (event) {
      var targetIndex = -1;
      if (event.key === 'ArrowRight') {
        targetIndex = (index + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft') {
        targetIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        targetIndex = 0;
      } else if (event.key === 'End') {
        targetIndex = tabs.length - 1;
      }
      if (targetIndex !== -1) {
        event.preventDefault();
        activateTab(tabs[targetIndex], true);
      }
    });
  });

  // Live GitHub release sync and realtime client-side Markdown changelog parser.
  var ENDPOINTS = {
    androidRelease: 'https://api.github.com/repos/FightFarewellFearless/AniFlix/releases/latest',
    androidChangelog: 'https://raw.githubusercontent.com/FightFarewellFearless/AniFlix/master/CHANGELOG.md',
    androidChangelogPage: 'https://github.com/FightFarewellFearless/AniFlix/blob/master/CHANGELOG.md',
    windowsReleases: 'https://api.github.com/repos/FightFarewellFearless/AniFlix-Windows/releases?per_page=10'
  };
  var CACHE_KEY = 'aniflix-live-release-cache-v1';
  var INITIAL_VISIBLE = 5;
  var EXPANDED_VISIBLE = 15;

  var refreshBtn = document.getElementById('refreshStatusBtn');
  var syncBox = document.getElementById('releaseSyncState');
  var androidVal = document.getElementById('androidStatusValue');
  var windowsVal = document.getElementById('windowsStatusValue');
  var heroSyncMeta = document.getElementById('heroSyncMeta');

  var heroAndroidVersion = document.getElementById('heroAndroidVersion');
  var heroWindowsVersion = document.getElementById('heroWindowsVersion');
  var heroAndroidBtn = document.getElementById('heroAndroidBtn');
  var heroAndroidBtnLabel = document.getElementById('heroAndroidBtnLabel');
  var heroWindowsBtn = document.getElementById('heroWindowsBtn');
  var heroWindowsBtnLabel = document.getElementById('heroWindowsBtnLabel');

  var platformAndroidVersion = document.getElementById('platformAndroidVersion');
  var platformAndroidSize = document.getElementById('platformAndroidSize');
  var platformAndroidSpecVersion = document.getElementById('platformAndroidSpecVersion');
  var platformAndroidDownloadBtn = document.getElementById('platformAndroidDownloadBtn');

  var platformWindowsVersion = document.getElementById('platformWindowsVersion');
  var platformWindowsSetupSize = document.getElementById('platformWindowsSetupSize');
  var platformWindowsZipSize = document.getElementById('platformWindowsZipSize');
  var platformWindowsSpecVersion = document.getElementById('platformWindowsSpecVersion');
  var platformWindowsSetupBtn = document.getElementById('platformWindowsSetupBtn');
  var platformWindowsReleaseLink = document.getElementById('platformWindowsReleaseLink');

  var featureAndroidOta = document.getElementById('featureAndroidOta');

  var faqWindowsSetupName = document.getElementById('faqWindowsSetupName');
  var faqWindowsSetupSize = document.getElementById('faqWindowsSetupSize');
  var faqWindowsZipName = document.getElementById('faqWindowsZipName');
  var faqWindowsZipSize = document.getElementById('faqWindowsZipSize');
  var faqWindowsReleaseLink = document.getElementById('faqWindowsReleaseLink');

  var changelogTabs = Array.prototype.slice.call(
    document.querySelectorAll('[data-changelog-platform]')
  );
  var changelogPanel = document.getElementById('changelogListPanel');
  var changelogStatus = document.getElementById('changelogStatus');
  var changelogList = document.getElementById('changelogList');
  var changelogMoreBtn = document.getElementById('changelogMoreBtn');
  var changelogSearchInput = document.getElementById('changelogSearchInput');

  var windowsPortableBtn = document.getElementById('windowsPortableBtn');
  var windowsChecksumBtn = document.getElementById('windowsChecksumBtn');
  var windowsVerifyCmd = document.getElementById('windowsVerifyCmd');

  var parsedInitial = changelogList ? parseInt(changelogList.getAttribute('data-initial-visible'), 10) : NaN;
  var parsedExpanded = changelogList ? parseInt(changelogList.getAttribute('data-expanded-visible'), 10) : NaN;
  if (isFinite(parsedInitial) && parsedInitial > 0) {
    INITIAL_VISIBLE = parsedInitial;
  }
  if (isFinite(parsedExpanded) && parsedExpanded >= INITIAL_VISIBLE) {
    EXPANDED_VISIBLE = parsedExpanded;
  }

  var MONTH_MAP = {
    januari: 0, jan: 0,
    februari: 1, feb: 1,
    maret: 2, mar: 2,
    april: 3, apr: 3,
    mei: 4, may: 4,
    juni: 5, jun: 5,
    juli: 6, jul: 6,
    agustus: 7, agu: 7, aug: 7,
    september: 8, sep: 8,
    oktober: 9, okt: 9, oct: 9,
    november: 10, nov: 10,
    desember: 11, des: 11, dec: 11
  };

  var syncState = {
    inFlight: false,
    androidRel: null,
    winReleases: null,
    activePlatform: 'android',
    searchQuery: '',
    expanded: { android: false, windows: false },
    data: { android: null, windows: null },
    status: { android: 'loading', windows: 'loading' },
    error: { android: '', windows: '' }
  };

  function pad2(num) {
    return num < 10 ? '0' + num : String(num);
  }

  function formatShortDate(isoString) {
    if (!isoString) return '';
    var date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(date);
    } catch (e) {
      return date.toISOString().slice(0, 10);
    }
  }

  function parseIndonesianDate(dateStr) {
    if (!dateStr) return { iso: '', formatted: '' };
    var cleaned = dateStr.trim();
    var match = cleaned.match(/^(\d{1,2})[-\s/]+([A-Za-z]+)[-\s/]+(\d{4})$/);
    if (!match) {
      return { iso: '', formatted: cleaned };
    }
    var day = parseInt(match[1], 10);
    var monthKey = match[2].toLowerCase();
    var year = parseInt(match[3], 10);
    if (!Object.prototype.hasOwnProperty.call(MONTH_MAP, monthKey)) {
      return { iso: '', formatted: cleaned };
    }
    var monthIndex = MONTH_MAP[monthKey];
    var iso = year + '-' + pad2(monthIndex + 1) + '-' + pad2(day);
    var parsedDate = new Date(Date.UTC(year, monthIndex, day));
    var formatted = formatShortDate(parsedDate.toISOString()) || cleaned;
    return { iso: iso, formatted: formatted };
  }

  function formatFileSizeMB(bytes) {
    if (typeof bytes !== 'number' || !isFinite(bytes) || bytes <= 0) return '';
    var mb = bytes / (1024 * 1024);
    var rounded = Math.round(mb * 10) / 10;
    var text = rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1).replace('.', ',');
    return text + ' MB';
  }

  function isSafeUrl(url) {
    if (!url) return false;
    try {
      var parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (e) {
      return false;
    }
  }

  function createExternalLink(href, label, className) {
    var link = document.createElement('a');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (className) link.className = className;
    link.textContent = label;
    return link;
  }

  function setText(el, value) {
    if (el && value) {
      el.textContent = value;
    }
  }

  function setHref(el, url) {
    if (el && isSafeUrl(url)) {
      el.setAttribute('href', url);
    }
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function writeCache(partial) {
    try {
      var current = readCache() || {};
      var next = {
        savedAt: new Date().toISOString(),
        androidRel: partial.androidRel !== undefined ? partial.androidRel : current.androidRel,
        androidChangelogRaw: partial.androidChangelogRaw !== undefined ? partial.androidChangelogRaw : current.androidChangelogRaw,
        winReleases: partial.winReleases !== undefined ? partial.winReleases : current.winReleases
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    } catch (e) {
      // Ignore storage errors in restricted browsing contexts.
    }
  }

  function appendInlineMarkdown(parent, text) {
    if (!text) return;
    // Match markdown links, inline code, bold, italic, and bare URLs.
    var pattern = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*\s][^*]*?)\*|(https?:\/\/[^\s<]+))/g;
    var lastIndex = 0;
    var match;

    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      if (match[2] && match[3]) {
        if (isSafeUrl(match[3])) {
          parent.appendChild(createExternalLink(match[3], match[2], 'inline-link'));
        } else {
          parent.appendChild(document.createTextNode(match[2]));
        }
      } else if (match[4] !== undefined) {
        var code = document.createElement('code');
        code.textContent = match[4];
        parent.appendChild(code);
      } else if (match[5] !== undefined) {
        var strong = document.createElement('strong');
        appendInlineMarkdown(strong, match[5]);
        parent.appendChild(strong);
      } else if (match[6] !== undefined) {
        var em = document.createElement('em');
        appendInlineMarkdown(em, match[6]);
        parent.appendChild(em);
      } else if (match[7]) {
        var rawUrl = match[7];
        var trailing = '';
        while (rawUrl.length > 0 && /[.,;:!?)]$/.test(rawUrl)) {
          trailing = rawUrl.charAt(rawUrl.length - 1) + trailing;
          rawUrl = rawUrl.slice(0, -1);
        }
        if (isSafeUrl(rawUrl)) {
          var displayUrl = rawUrl.replace(/^https?:\/\/github\.com\//, 'github.com/');
          parent.appendChild(createExternalLink(rawUrl, displayUrl, 'inline-link'));
        } else {
          parent.appendChild(document.createTextNode(rawUrl));
        }
        if (trailing) {
          parent.appendChild(document.createTextNode(trailing));
        }
      }

      lastIndex = pattern.lastIndex;
    }

    if (lastIndex < text.length) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderMarkdownBody(container, markdown) {
    var normalized = (markdown || '').replace(/\r\n?/g, '\n').trim();
    if (!normalized) {
      var emptyNote = document.createElement('p');
      emptyNote.className = 'changelog-para';
      emptyNote.textContent = 'Tidak ada catatan perubahan tertulis untuk versi ini.';
      container.appendChild(emptyNote);
      return;
    }

    var lines = normalized.split('\n');
    var topList = null;
    var lastLi = null;
    var subList = null;

    function resetLists() {
      topList = null;
      lastLi = null;
      subList = null;
    }

    for (var i = 0; i < lines.length; i += 1) {
      var rawLine = lines[i];
      var trimmed = rawLine.trim();

      if (!trimmed) {
        resetLists();
        continue;
      }

      var headingMatch = trimmed.match(/^#{2,4}\s+(.+)$/);
      if (headingMatch) {
        resetLists();
        var heading = document.createElement('h4');
        heading.className = 'changelog-group-title';
        appendInlineMarkdown(heading, headingMatch[1].trim());
        container.appendChild(heading);
        continue;
      }

      var quoteMatch = trimmed.match(/^>\s?(.*)$/);
      if (quoteMatch) {
        resetLists();
        var quote = document.createElement('blockquote');
        quote.className = 'changelog-quote';
        appendInlineMarkdown(quote, quoteMatch[1].trim());
        container.appendChild(quote);
        continue;
      }

      var nestedBulletMatch = rawLine.match(/^\s{2,}[-*]\s+(.+)$/);
      if (nestedBulletMatch) {
        if (!topList) {
          topList = document.createElement('ul');
          topList.className = 'changelog-bullets';
          container.appendChild(topList);
        }
        var nestedLi = document.createElement('li');
        appendInlineMarkdown(nestedLi, nestedBulletMatch[1].trim());
        if (lastLi) {
          if (!subList) {
            subList = document.createElement('ul');
            subList.className = 'changelog-subbullets';
            lastLi.appendChild(subList);
          }
          subList.appendChild(nestedLi);
        } else {
          topList.appendChild(nestedLi);
        }
        continue;
      }

      var bulletMatch = rawLine.match(/^[-*]\s+(.+)$/);
      if (bulletMatch) {
        if (!topList) {
          topList = document.createElement('ul');
          topList.className = 'changelog-bullets';
          container.appendChild(topList);
        }
        var li = document.createElement('li');
        appendInlineMarkdown(li, bulletMatch[1].trim());
        topList.appendChild(li);
        lastLi = li;
        subList = null;
        continue;
      }

      // Skip stray single-# headers inside release bodies to keep heading order clean.
      var singleHashMatch = trimmed.match(/^#\s+(.+)$/);
      if (singleHashMatch) {
        resetLists();
        var subHeading = document.createElement('h4');
        subHeading.className = 'changelog-group-title';
        appendInlineMarkdown(subHeading, singleHashMatch[1].trim());
        container.appendChild(subHeading);
        continue;
      }

      resetLists();
      var para = document.createElement('p');
      para.className = 'changelog-para';
      appendInlineMarkdown(para, trimmed);
      container.appendChild(para);
    }
  }

  function parseAndroidChangelog(markdown) {
    if (!markdown || typeof markdown !== 'string') return [];
    var lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    var entries = [];
    var current = null;

    function pushCurrent() {
      if (!current) return;
      current.body = current.bodyLines.join('\n').trim();
      delete current.bodyLines;
      entries.push(current);
    }

    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i];
      var headerMatch = line.match(/^#\s+([^\s(]+)(?:\s*\(([^)]+)\))?\s*$/);
      if (headerMatch) {
        pushCurrent();
        var version = headerMatch[1].trim();
        var otaMatch = version.match(/_(JS-\d+)/i);
        var parsedDate = parseIndonesianDate(headerMatch[2] || '');
        current = {
          version: version,
          otaTag: otaMatch ? otaMatch[1].toUpperCase() : '',
          dateIso: parsedDate.iso,
          dateFormatted: parsedDate.formatted,
          bodyLines: [],
          url: ENDPOINTS.androidChangelogPage
        };
      } else if (current) {
        current.bodyLines.push(line);
      }
    }

    pushCurrent();
    return entries;
  }

  function mapWindowsReleases(releases) {
    if (!Array.isArray(releases)) return [];
    return releases
      .filter(function (rel) {
        return rel && !rel.draft && rel.tag_name;
      })
      .map(function (rel) {
        return {
          version: rel.tag_name,
          dateIso: rel.published_at || '',
          dateFormatted: formatShortDate(rel.published_at),
          body: rel.body || '',
          url: isSafeUrl(rel.html_url) ? rel.html_url : 'https://github.com/FightFarewellFearless/AniFlix-Windows/releases',
          assets: Array.isArray(rel.assets) ? rel.assets : [],
          prerelease: Boolean(rel.prerelease)
        };
      });
  }

  function findAsset(assets, pattern) {
    if (!Array.isArray(assets)) return null;
    for (var i = 0; i < assets.length; i += 1) {
      var asset = assets[i];
      if (asset && typeof asset.name === 'string' && pattern.test(asset.name)) {
        return asset;
      }
    }
    return null;
  }

  function renderLedgerEntry(target, mainText, noteText, accent) {
    if (!target) return;
    target.textContent = '';

    var verSpan = document.createElement('span');
    verSpan.className = 'mono';
    verSpan.textContent = mainText;
    target.appendChild(verSpan);

    if (noteText) {
      var noteSpan = document.createElement('span');
      noteSpan.className = accent ? 'status-note status-accent' : 'status-note';
      noteSpan.textContent = noteText;
      target.appendChild(noteSpan);
    }
  }

  function setSyncState(state, message) {
    if (!syncBox) return;
    syncBox.setAttribute('data-state', state);
    syncBox.textContent = '';
    var text = document.createElement('span');
    text.className = 'sync-text';
    text.textContent = message;
    syncBox.appendChild(text);
  }

  function updateHeroSyncMeta(label, dateText) {
    if (!heroSyncMeta) return;
    heroSyncMeta.textContent = '';
    heroSyncMeta.appendChild(document.createTextNode(label + ' '));
    var mono = document.createElement('span');
    mono.className = 'mono';
    mono.textContent = dateText;
    heroSyncMeta.appendChild(mono);
    heroSyncMeta.appendChild(document.createTextNode('.'));
  }

  function applyAndroidData(androidRel, entries) {
    var latestOta = null;
    if (Array.isArray(entries)) {
      for (var i = 0; i < entries.length; i += 1) {
        if (entries[i].otaTag) {
          latestOta = entries[i];
          break;
        }
      }
    }

    var tag = androidRel && androidRel.tag_name ? androidRel.tag_name : '';
    var relDate = androidRel ? formatShortDate(androidRel.published_at) : '';
    var apkAsset = androidRel ? findAsset(androidRel.assets, /\.apk$/i) : null;

    if (tag) {
      setText(heroAndroidVersion, tag);
      setText(heroAndroidBtnLabel, 'Unduh APK ' + tag);
      setText(platformAndroidVersion, tag);

      var noteText = latestOta
        ? 'OTA ' + latestOta.otaTag
        : (relDate ? 'Rilis ' + relDate : 'Tersedia');
      renderLedgerEntry(androidVal, tag, noteText, false);
    } else if (latestOta) {
      var fallbackTag = 'v2.2.0-LTS';
      renderLedgerEntry(androidVal, fallbackTag, 'OTA ' + latestOta.otaTag, false);
    }

    if (androidRel && isSafeUrl(androidRel.html_url)) {
      setHref(heroAndroidBtn, androidRel.html_url);
    }

    if (apkAsset) {
      var sizeText = formatFileSizeMB(apkAsset.size);
      if (sizeText) setText(platformAndroidSize, sizeText);
      if (isSafeUrl(apkAsset.browser_download_url)) {
        setHref(platformAndroidDownloadBtn, apkAsset.browser_download_url);
      }
    } else if (androidRel && isSafeUrl(androidRel.html_url)) {
      setHref(platformAndroidDownloadBtn, androidRel.html_url);
    }

    if (latestOta) {
      setText(featureAndroidOta, latestOta.otaTag);
    }

    var specParts = [];
    var specBase = tag || (platformAndroidVersion ? platformAndroidVersion.textContent : '');
    if (specBase) {
      specParts.push(relDate ? specBase + ' (' + relDate + ')' : specBase);
    }
    if (latestOta) {
      specParts.push(
        latestOta.dateFormatted
          ? latestOta.otaTag + ' (' + latestOta.dateFormatted + ')'
          : latestOta.otaTag
      );
    }
    if (specParts.length > 0 && (tag || latestOta)) {
      setText(platformAndroidSpecVersion, specParts.join(' / '));
    }
  }

  function applyWindowsData(winReleases) {
    if (!Array.isArray(winReleases) || winReleases.length === 0) {
      renderLedgerEntry(windowsVal, 'Belum ada rilis', 'Cek halaman repo', true);
      return null;
    }

    var latest = null;
    for (var i = 0; i < winReleases.length; i += 1) {
      if (!winReleases[i].prerelease) {
        latest = winReleases[i];
        break;
      }
    }
    if (!latest) latest = winReleases[0];

    var tag = latest.version;
    var dateText = latest.dateFormatted;
    var setupAsset = findAsset(latest.assets, /setup\.exe$/i);
    var zipAsset = findAsset(latest.assets, /portable\.zip$/i);
    var checksumAsset = findAsset(latest.assets, /SHA256SUMS\.txt$/i);

    setText(heroWindowsVersion, tag);
    setText(heroWindowsBtnLabel, 'Unduh Windows ' + tag);
    setHref(heroWindowsBtn, latest.url);

    renderLedgerEntry(
      windowsVal,
      tag,
      dateText ? 'Rilis ' + dateText : 'Tersedia di GitHub',
      true
    );

    setText(platformWindowsVersion, tag);
    setText(platformWindowsSpecVersion, dateText ? tag + ' (' + dateText + ')' : tag);
    setHref(platformWindowsReleaseLink, latest.url);

    if (setupAsset) {
      var setupSize = formatFileSizeMB(setupAsset.size);
      if (setupSize) {
        setText(platformWindowsSetupSize, setupSize);
        setText(faqWindowsSetupSize, setupSize);
      }
      setText(faqWindowsSetupName, setupAsset.name);
      if (isSafeUrl(setupAsset.browser_download_url)) {
        setHref(platformWindowsSetupBtn, setupAsset.browser_download_url);
      }
      if (windowsVerifyCmd) {
        windowsVerifyCmd.textContent = 'Get-FileHash .\\' + setupAsset.name + ' -Algorithm SHA256';
      }
    } else {
      setHref(platformWindowsSetupBtn, latest.url);
    }

    if (zipAsset) {
      var zipSize = formatFileSizeMB(zipAsset.size);
      if (zipSize) {
        setText(platformWindowsZipSize, zipSize);
        setText(faqWindowsZipSize, zipSize);
      }
      setText(faqWindowsZipName, zipAsset.name);
      if (isSafeUrl(zipAsset.browser_download_url)) {
        setHref(windowsPortableBtn, zipAsset.browser_download_url);
      }
    } else {
      setHref(windowsPortableBtn, latest.url);
    }

    if (checksumAsset && isSafeUrl(checksumAsset.browser_download_url)) {
      setHref(windowsChecksumBtn, checksumAsset.browser_download_url);
    } else {
      setHref(windowsChecksumBtn, latest.url);
    }

    setHref(faqWindowsReleaseLink, latest.url);
    setText(faqWindowsReleaseLink, 'rilis ' + tag);
    return latest;
  }

  function updateStructuredData(androidRel, androidEntries, winLatest) {
    var ldScript = document.getElementById('structuredDataJsonLd');
    if (!ldScript || !ldScript.textContent) return;
    try {
      var data = JSON.parse(ldScript.textContent);
      if (!data || !Array.isArray(data['@graph'])) return;

      var latestOtaDate = '';
      if (Array.isArray(androidEntries)) {
        for (var i = 0; i < androidEntries.length; i += 1) {
          if (androidEntries[i].otaTag && androidEntries[i].dateIso) {
            latestOtaDate = androidEntries[i].dateIso;
            break;
          }
        }
      }

      var androidDate = latestOtaDate || (androidRel && androidRel.published_at ? androidRel.published_at.slice(0, 10) : '');
      var winDate = winLatest && winLatest.dateIso ? winLatest.dateIso.slice(0, 10) : '';
      var androidApk = androidRel ? findAsset(androidRel.assets, /\.apk$/i) : null;
      var winSetup = winLatest ? findAsset(winLatest.assets, /setup\.exe$/i) : null;
      var pageModified = [androidDate, winDate].filter(Boolean).sort().pop() || '';

      for (var j = 0; j < data['@graph'].length; j += 1) {
        var node = data['@graph'][j];
        if (!node || typeof node['@id'] !== 'string') continue;

        if (/#app-android$/.test(node['@id'])) {
          if (androidRel && androidRel.tag_name) node.softwareVersion = androidRel.tag_name;
          if (androidDate) node.dateModified = androidDate;
          if (androidApk && isSafeUrl(androidApk.browser_download_url)) {
            node.downloadUrl = androidApk.browser_download_url;
          } else if (androidRel && isSafeUrl(androidRel.html_url)) {
            node.downloadUrl = androidRel.html_url;
          }
        } else if (/#app-windows$/.test(node['@id']) && winLatest) {
          if (winLatest.version) node.softwareVersion = winLatest.version;
          if (winDate) node.dateModified = winDate;
          if (winSetup && isSafeUrl(winSetup.browser_download_url)) {
            node.downloadUrl = winSetup.browser_download_url;
          } else if (isSafeUrl(winLatest.url)) {
            node.downloadUrl = winLatest.url;
          }
        } else if (/#webpage$/.test(node['@id']) && pageModified) {
          node.dateModified = pageModified;
        }
      }

      ldScript.textContent = JSON.stringify(data);
    } catch (e) {
      // Leave existing structured data untouched if parsing fails.
    }
  }

  function renderChangelogStatus(state, message, showRetry) {
    if (!changelogStatus) return;
    changelogStatus.setAttribute('data-state', state);
    changelogStatus.textContent = '';

    var span = document.createElement('span');
    span.className = 'sync-text';
    span.textContent = message;
    changelogStatus.appendChild(span);

    if (showRetry) {
      var retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'changelog-retry';
      retryBtn.textContent = 'Coba lagi';
      retryBtn.addEventListener('click', function () {
        syncAllData();
      });
      changelogStatus.appendChild(retryBtn);
    }
  }

  function renderActiveChangelog() {
    if (!changelogList) return;
    var platform = syncState.activePlatform;
    var entries = syncState.data[platform];
    var status = syncState.status[platform];
    var errorMsg = syncState.error[platform];
    var label = platform === 'windows' ? 'AniFlix Windows' : 'AniFlix Android';

    changelogList.setAttribute('aria-label', 'Catatan pembaruan terbaru ' + label);

    if (status === 'loading' && (!entries || entries.length === 0)) {
      renderChangelogStatus('loading', 'Memuat catatan pembaruan ' + label + ' dari GitHub...', false);
      if (changelogMoreBtn) changelogMoreBtn.hidden = true;
      if (platform === 'windows') {
        changelogList.textContent = '';
      }
      return;
    }

    if (status === 'error' && (!entries || entries.length === 0)) {
      renderChangelogStatus(
        'error',
        'Gagal memuat changelog ' + label + (errorMsg ? ' (' + errorMsg + ')' : '') + '.',
        true
      );
      if (changelogMoreBtn) changelogMoreBtn.hidden = true;
      if (platform === 'windows') {
        changelogList.textContent = '';
        var emptyErr = document.createElement('li');
        emptyErr.className = 'changelog-empty';
        emptyErr.textContent = 'Catatan pembaruan Windows belum dapat dimuat dari GitHub Releases.';
        changelogList.appendChild(emptyErr);
      }
      return;
    }

    if (!entries || entries.length === 0) {
      renderChangelogStatus('ok', 'Belum ada catatan pembaruan ' + label + ' yang tersedia.', false);
      changelogList.textContent = '';
      var emptyItem = document.createElement('li');
      emptyItem.className = 'changelog-empty';
      emptyItem.textContent = 'Belum ada entri changelog untuk ' + label + '.';
      changelogList.appendChild(emptyItem);
      if (changelogMoreBtn) changelogMoreBtn.hidden = true;
      return;
    }

    var query = (syncState.searchQuery || '').trim().toLowerCase();
    var filteredEntries = query
      ? entries.filter(function (entry) {
          var haystack = (
            (entry.version || '') + ' ' +
            (entry.dateFormatted || '') + ' ' +
            (entry.body || '')
          ).toLowerCase();
          return haystack.indexOf(query) !== -1;
        })
      : entries;

    if (filteredEntries.length === 0) {
      renderChangelogStatus(
        'ok',
        'Tidak ada catatan pembaruan yang cocok dengan "' + syncState.searchQuery.trim() + '".',
        false
      );
      changelogList.textContent = '';
      var noMatchItem = document.createElement('li');
      noMatchItem.className = 'changelog-empty';
      noMatchItem.textContent = 'Tidak ada entri yang cocok. Coba kata kunci lain seperti Film, Komik, Novel, atau nomor versi.';
      changelogList.appendChild(noMatchItem);
      if (changelogMoreBtn) changelogMoreBtn.hidden = true;
      return;
    }

    var isExpanded = Boolean(syncState.expanded[platform]);
    var maxItems = Math.min(filteredEntries.length, isExpanded ? EXPANDED_VISIBLE : INITIAL_VISIBLE);
    var visibleEntries = filteredEntries.slice(0, maxItems);

    if (status === 'error') {
      renderChangelogStatus(
        'error',
        'Gagal memperbarui changelog ' + label + (errorMsg ? ' (' + errorMsg + ')' : '') + '. Menampilkan data cache terakhir.',
        true
      );
    } else if (status === 'loading') {
      renderChangelogStatus('loading', 'Memperbarui catatan pembaruan ' + label + '...', false);
    } else {
      var sourceName = platform === 'windows' ? 'GitHub Releases' : 'CHANGELOG.md';
      var countText = query
        ? 'Menampilkan ' + visibleEntries.length + ' dari ' + filteredEntries.length + ' hasil pencarian (' + sourceName + ').'
        : 'Menampilkan ' + visibleEntries.length + ' dari ' + filteredEntries.length + ' catatan terbaru (' + sourceName + ').';
      renderChangelogStatus('ok', countText, false);
    }

    changelogList.textContent = '';
    for (var i = 0; i < visibleEntries.length; i += 1) {
      var entry = visibleEntries[i];
      var li = document.createElement('li');
      li.className = 'changelog-item';

      var meta = document.createElement('div');
      meta.className = 'changelog-meta';

      var verWrap = document.createElement('h3');
      verWrap.className = 'mono changelog-ver';
      if (isSafeUrl(entry.url)) {
        verWrap.appendChild(createExternalLink(entry.url, entry.version, 'changelog-ver-link'));
      } else {
        verWrap.textContent = entry.version;
      }
      meta.appendChild(verWrap);

      if (entry.dateFormatted) {
        var timeEl = document.createElement('time');
        if (entry.dateIso) {
          timeEl.setAttribute('datetime', entry.dateIso);
        }
        timeEl.textContent = entry.dateFormatted;
        meta.appendChild(timeEl);
      }

      li.appendChild(meta);

      var bodyDiv = document.createElement('div');
      bodyDiv.className = 'changelog-body';
      renderMarkdownBody(bodyDiv, entry.body);
      li.appendChild(bodyDiv);

      changelogList.appendChild(li);
    }

    if (changelogMoreBtn) {
      var totalCap = Math.min(filteredEntries.length, EXPANDED_VISIBLE);
      if (filteredEntries.length > INITIAL_VISIBLE) {
        changelogMoreBtn.hidden = false;
        changelogMoreBtn.textContent = isExpanded
          ? 'Tampilkan lebih sedikit'
          : 'Tampilkan lebih banyak (' + totalCap + ' terbaru)';
      } else {
        changelogMoreBtn.hidden = true;
      }
    }
  }

  function activateChangelogTab(selectedTab, moveFocus) {
    var platform = selectedTab.getAttribute('data-changelog-platform') || 'android';
    syncState.activePlatform = platform;

    changelogTabs.forEach(function (tab) {
      var active = tab === selectedTab;
      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('tabindex', active ? '0' : '-1');
    });

    if (changelogPanel) {
      changelogPanel.setAttribute('aria-labelledby', selectedTab.id);
    }

    renderActiveChangelog();

    if (moveFocus) {
      selectedTab.focus();
    }
  }

  changelogTabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      activateChangelogTab(tab, false);
    });

    tab.addEventListener('keydown', function (event) {
      var targetIndex = -1;
      if (event.key === 'ArrowRight') {
        targetIndex = (index + 1) % changelogTabs.length;
      } else if (event.key === 'ArrowLeft') {
        targetIndex = (index - 1 + changelogTabs.length) % changelogTabs.length;
      } else if (event.key === 'Home') {
        targetIndex = 0;
      } else if (event.key === 'End') {
        targetIndex = changelogTabs.length - 1;
      }
      if (targetIndex !== -1) {
        event.preventDefault();
        activateChangelogTab(changelogTabs[targetIndex], true);
      }
    });
  });

  if (changelogMoreBtn) {
    changelogMoreBtn.addEventListener('click', function () {
      var platform = syncState.activePlatform;
      syncState.expanded[platform] = !syncState.expanded[platform];
      renderActiveChangelog();
    });
  }

  if (changelogSearchInput) {
    changelogSearchInput.addEventListener('input', function () {
      syncState.searchQuery = changelogSearchInput.value || '';
      syncState.expanded[syncState.activePlatform] = false;
      renderActiveChangelog();
    });
  }

  if (changelogTabs.length > 0 && window.location && window.location.search) {
    try {
      var params = new URLSearchParams(window.location.search);
      var requestedPlatform = (params.get('platform') || '').toLowerCase();
      if (requestedPlatform === 'windows' || requestedPlatform === 'android') {
        var matchingTab = changelogTabs.find(function (tab) {
          return tab.getAttribute('data-changelog-platform') === requestedPlatform;
        });
        if (matchingTab) {
          activateChangelogTab(matchingTab, false);
        }
      }
    } catch (e) {
      // Ignore query string parsing errors in older browsers.
    }
  }

  function fetchJson(url) {
    return fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store'
    }).then(function (res) {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function fetchText(url) {
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    });
  }

  function settle(promise) {
    return promise.then(
      function (value) {
        return { ok: true, value: value };
      },
      function (error) {
        return { ok: false, error: error };
      }
    );
  }

  function syncAllData() {
    if (syncState.inFlight) return;
    syncState.inFlight = true;

    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'Memeriksa...';
    }
    setSyncState('loading', 'Memeriksa rilis terbaru di GitHub...');

    syncState.status.android = 'loading';
    syncState.status.windows = 'loading';
    syncState.error.android = '';
    syncState.error.windows = '';
    renderActiveChangelog();

    var cached = readCache();

    Promise.all([
      settle(fetchJson(ENDPOINTS.androidRelease)),
      settle(fetchText(ENDPOINTS.androidChangelog)),
      settle(fetchJson(ENDPOINTS.windowsReleases))
    ])
      .then(function (results) {
        var androidRelRes = results[0];
        var androidLogRes = results[1];
        var winRelRes = results[2];

        var cachePatch = {};
        var failures = [];
        var usedCache = false;

        var androidRel = null;
        if (androidRelRes.ok) {
          androidRel = androidRelRes.value;
          cachePatch.androidRel = androidRel;
        } else {
          failures.push('rilis Android');
          if (cached && cached.androidRel) {
            androidRel = cached.androidRel;
            usedCache = true;
          }
        }

        var androidEntries = null;
        if (androidLogRes.ok) {
          androidEntries = parseAndroidChangelog(androidLogRes.value);
          syncState.data.android = androidEntries;
          syncState.status.android = 'ok';
          cachePatch.androidChangelogRaw = androidLogRes.value;
        } else {
          var androidErrText = androidLogRes.error && androidLogRes.error.message
            ? androidLogRes.error.message
            : 'jaringan terputus';
          failures.push('changelog Android');
          syncState.error.android = androidErrText;
          syncState.status.android = 'error';
          if (cached && cached.androidChangelogRaw) {
            androidEntries = parseAndroidChangelog(cached.androidChangelogRaw);
            syncState.data.android = androidEntries;
            usedCache = true;
          }
        }

        var winReleases = null;
        if (winRelRes.ok) {
          winReleases = mapWindowsReleases(winRelRes.value);
          syncState.data.windows = winReleases;
          syncState.status.windows = 'ok';
          cachePatch.winReleases = winRelRes.value;
        } else {
          var winErrText = winRelRes.error && winRelRes.error.message
            ? winRelRes.error.message
            : 'jaringan terputus';
          failures.push('rilis Windows');
          syncState.error.windows = winErrText;
          syncState.status.windows = 'error';
          if (cached && Array.isArray(cached.winReleases)) {
            winReleases = mapWindowsReleases(cached.winReleases);
            syncState.data.windows = winReleases;
            usedCache = true;
          }
        }

        if (Object.keys(cachePatch).length > 0) {
          writeCache(cachePatch);
        }

        if (androidRel || androidEntries) {
          applyAndroidData(androidRel, androidEntries);
        }

        var winLatest = null;
        if (winReleases) {
          winLatest = applyWindowsData(winReleases);
        }

        if (androidRel || androidEntries || winLatest) {
          updateStructuredData(androidRel, androidEntries, winLatest);
        }

        var todayText = formatShortDate(new Date().toISOString());
        var cacheDateText = cached && cached.savedAt ? formatShortDate(cached.savedAt) : '';

        if (failures.length === 0) {
          setSyncState('ok', 'Status rilis Android dan Windows tersinkronisasi dari GitHub.');
          if (todayText) updateHeroSyncMeta('Disinkronkan dari GitHub per', todayText);
        } else if (failures.length < 3) {
          setSyncState(
            'error',
            'Sebagian data gagal diperbarui (' + failures.join(', ') + '). ' +
            (usedCache ? 'Bagian tersebut memakai cache terakhir.' : 'Menampilkan data cadangan.')
          );
          if (todayText) updateHeroSyncMeta('Diperbarui sebagian dari GitHub per', todayText);
        } else if (usedCache) {
          setSyncState(
            'error',
            'Gagal terhubung ke GitHub. Menampilkan cache terakhir' +
            (cacheDateText ? ' (' + cacheDateText + ').' : '.')
          );
          if (cacheDateText) updateHeroSyncMeta('Menampilkan cache lokal per', cacheDateText);
        } else {
          setSyncState(
            'error',
            'Gagal memeriksa GitHub. Menampilkan data tercatat terakhir (19 Des 2026).'
          );
        }

        renderActiveChangelog();
      })
      .finally(function () {
        syncState.inFlight = false;
        if (refreshBtn) {
          refreshBtn.disabled = false;
          refreshBtn.textContent = 'Periksa GitHub';
        }
      });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', syncAllData);
  }

  var hasLiveTargets = Boolean(
    refreshBtn ||
    syncBox ||
    changelogList ||
    heroAndroidVersion ||
    heroWindowsVersion ||
    platformAndroidVersion ||
    platformWindowsVersion ||
    faqWindowsSetupName
  );

  if (hasLiveTargets) {
    syncAllData();
  }
})();
