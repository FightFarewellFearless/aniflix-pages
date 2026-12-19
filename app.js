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

  // Live GitHub release status check with explicit loading, empty, and error states.
  var refreshBtn = document.getElementById('refreshStatusBtn');
  var syncBox = document.getElementById('releaseSyncState');
  var androidVal = document.getElementById('androidStatusValue');
  var windowsVal = document.getElementById('windowsStatusValue');

  function formatShortDate(isoString) {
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

  function checkReleases() {
    if (!refreshBtn || !syncBox) return;
    refreshBtn.disabled = true;
    refreshBtn.textContent = 'Memeriksa...';
    setSyncState('loading', 'Memeriksa rilis terbaru di GitHub...');

    var androidReq = fetch('https://api.github.com/repos/FightFarewellFearless/AniFlix/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' }
    }).then(function (res) {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });

    var windowsReq = fetch('https://api.github.com/repos/FightFarewellFearless/Aniflix-Windows/releases?per_page=1', {
      headers: { Accept: 'application/vnd.github+json' }
    }).then(function (res) {
      if (res.status === 404) return [];
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });

    Promise.all([androidReq, windowsReq])
      .then(function (results) {
        var androidRel = results[0];
        var windowsList = Array.isArray(results[1]) ? results[1] : [];

        if (androidRel && androidRel.tag_name) {
          var androidDate = formatShortDate(androidRel.published_at);
          renderLedgerEntry(
            androidVal,
            androidRel.tag_name,
            androidDate ? 'Rilis ' + androidDate : 'Tersedia',
            false
          );
        } else {
          renderLedgerEntry(androidVal, 'Belum ada rilis', 'Cek halaman repo', false);
        }

        if (windowsList.length > 0 && windowsList[0].tag_name) {
          var winRel = windowsList[0];
          var winDate = formatShortDate(winRel.published_at);
          renderLedgerEntry(
            windowsVal,
            winRel.tag_name,
            winDate ? 'Rilis ' + winDate : 'Tersedia di GitHub',
            true
          );
          setSyncState('ok', 'Status rilis Android dan Windows berhasil diperbarui dari GitHub.');
        } else {
          renderLedgerEntry(windowsVal, 'Belum ada rilis', 'Rilis GitHub segera hadir', true);
          setSyncState('ok', 'Terhubung ke GitHub. Belum ada rilis Windows yang terbit.');
        }
      })
      .catch(function (err) {
        setSyncState(
          'error',
          'Gagal memeriksa GitHub (' + (err && err.message ? err.message : 'jaringan terputus') + '). Menampilkan data tercatat terakhir (19 Des 2026).'
        );
      })
      .finally(function () {
        refreshBtn.disabled = false;
        refreshBtn.textContent = 'Periksa GitHub';
      });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', checkReleases);
  }
})();
