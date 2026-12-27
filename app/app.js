(function () {
  'use strict';
  var LIB = window.MOTION_LIBRARY;
  if (!LIB) { console.error('Missing data/library.js'); return; }
  var styles = LIB.styles || [], assets = LIB.assets || [];
  var meta = LIB.meta || {};
  var MOTION_CAT = window.MOTION_PROMPT_CATALOG || { groups: [], packs: [], elements: [] };
  var SFX_LIB = window.SFX_LIBRARY || { groups: [], clips: [] };
  var TPL_LIB = window.TEMPLATE_LIBRARY || { oralCards: [], studioTemplates: [] };
  var motionGroups = MOTION_CAT.groups || [];
  var motionPacks = MOTION_CAT.packs || [];
  var motions = MOTION_CAT.elements || [];
  var sfxGroups = SFX_LIB.groups || [];
  var sfxClips = SFX_LIB.clips || [];
  var oralCards = TPL_LIB.oralCards || [];
  var studioTemplates = TPL_LIB.studioTemplates || [];
  var allTemplates = oralCards.concat(studioTemplates);
  var FAV_KEY = '605-motion-reference-favorites-v1';
  var CAT = { card: '卡片', title: '标题', sticker: '贴纸', icon: '图标', transition: '转场', bg: '背景', asset: '素材' };
  var STYLE_CODES = {
    'preset-riso-zine': '04 · RISO',
    'preset-swiss-braun': '06 · BRAUN',
    'preset-klein-os-128bpm': '07 · KLEIN',
    'custom-139f5363': 'SUNNY',
    'custom-508097ba': 'ORBIT',
    'custom-5a29291d': 'CRIMSON',
    'custom-7dd701a0': 'PAPER',
    'custom-obsidian-amber-editorial': '08 · AMBER'
  };
  var $ = function (id) { return document.getElementById(id); };
  var state = {
    tab: 'styles',
    favs: loadFavs(),
    styleFamily: 'all', styleQuery: '', styleFavOnly: false,
    assetStyle: 'all', assetCategory: 'all', assetQuery: '', assetFavOnly: false,
    motionGroup: 'all', motionQuery: '', motionFavOnly: false,
    templateSkin: (styles[0] && styles[0].id) || '',
    templateFilter: 'all', templateQuery: '', templateFavOnly: false,
    sfxGroup: 'all', sfxQuery: '',
    dialogKind: null, dialogId: null,
    motionPaused: false,
    playingClipId: null,
    lastPrompt: ''
  };
  var styleById = {}; styles.forEach(function (s) { styleById[s.id] = s; });
  var assetById = {}; assets.forEach(function (a) { assetById[a.id] = a; });
  var motionById = {}; motions.forEach(function (m) { motionById[m.id] = m; });
  var motionGroupLabel = {}; motionGroups.forEach(function (g) { motionGroupLabel[g.id] = g.label; });
  var motionPackById = {}; motionPacks.forEach(function (p) { motionPackById[p.pack] = p; });
  var sfxGroupById = {}; sfxGroups.forEach(function (g) { sfxGroupById[g.id] = g; });
  var sfxClipById = {}; sfxClips.forEach(function (c) { sfxClipById[c.id] = c; });
  var tplById = {}; allTemplates.forEach(function (t) { tplById[t.id] = t; });
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var packPromises = {};
  var visibleCanvases = new Set();
  var motionObserver = null;
  var motionRaf = 0;
  var motionStart = performance.now();
  var currentAudio = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function loadFavs() {
    try { var arr = JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); return new Set(Array.isArray(arr) ? arr : []); } catch (e) { return new Set(); }
  }
  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(state.favs))); } catch (e) {} }
  function favKey(kind, id) { return kind + ':' + id; }
  function isFav(kind, id) { return state.favs.has(favKey(kind, id)); }
  function toggleFav(kind, id) {
    var k = favKey(kind, id);
    if (state.favs.has(k)) state.favs.delete(k); else state.favs.add(k);
    saveFavs(); renderAll();
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function copyText(text, okMsg) {
    if (!text) { toast('没有可复制的内容'); return; }
    var done = function () { toast(okMsg || '已复制到剪贴板'); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请手动选择文本'); }
      document.body.removeChild(ta);
    }
  }
  function svgFor(a) { return a && a.previewSvg ? a.previewSvg : ''; }
  function catName(c) { return CAT[c] || c || '素材'; }
  function stylePrompt(s) {
    var c = s.colors || {}, t = s.typography || {}, su = s.surface || {}, m = s.motion || {}, avoid = (s.dna && s.dna.avoid) || [];
    return [
      '风格：' + s.name + '（' + s.family + '）',
      s.tagline,
      '视觉气质：' + (s.moodTags || []).join('、'),
      '色板：画布 ' + c.canvasBg + '；卡片 ' + c.cardBg + '；墨线 ' + c.ink + '；主强调 ' + c.accentPrimary + '；次强调 ' + c.accentSecondary + '；高亮 ' + c.highlightBg,
      '字体：标题 ' + t.display + '；正文 ' + t.body + '；数字 ' + t.mono,
      '表面：描边 ' + su.strokeWidth + 'px；圆角 ' + su.radius + 'px；阴影 ' + su.shadowStyle + '；底纹 ' + su.patternStyle,
      '动效手感：' + (m.feelNote || ''),
      '避坑：' + avoid.join('；')
    ].filter(Boolean).join('\n');
  }
  function assetPrompt(a) {
    return [
      '视觉积木参考：' + a.name,
      '所属风格：' + a.styleName,
      '类别：' + catName(a.category),
      '格式参考：' + String(a.format || 'svg').toUpperCase() + (a.format === 'tsx' ? '（Remotion 动画组件参考，公开版不含源码）' : '（SVG 矢量参考）'),
      '标签：' + (a.tags || []).join('、'),
      '用途与外观：' + a.description,
      '使用要求：如果当前视频工程已有同类组件，优先复用；如果没有，请按以上描述与所属风格重建同类视觉积木，不要改变风格色板、材质与避坑红线。'
    ].join('\n');
  }
  function styleMini(s) {
    var c = s.colors || {}, su = s.surface || {}, t = s.typography || {};
    var radius = su.radius != null && su.radius !== '' ? Math.min(Number(su.radius), 24) : 14;
    if (isNaN(radius)) radius = 14;
    var stroke = su.strokeWidth != null && su.strokeWidth !== '' ? Math.min(Number(su.strokeWidth), 3) : 1;
    if (isNaN(stroke)) stroke = 1;
    var code = STYLE_CODES[s.id] || (s.id || 'STYLE').replace(/^(preset|custom)-/i, '').slice(0, 8).toUpperCase();
    var shadowStyle = su.shadowStyle || 'soft';
    var patternStyle = su.patternStyle || 'dots';
    var st = [
      '--bg:' + c.canvasBg, '--panel:' + (c.canvasPanel || c.canvasBg), '--card:' + c.cardBg, '--text:' + (c.canvasText || '#171512'), '--muted:' + (c.canvasMuted || '#777'),
      '--inkc:' + (c.ink || '#171512'), '--accent:' + c.accentPrimary, '--accent2:' + c.accentSecondary, '--accentText:' + (c.accentText || '#fff'),
      '--highlight:' + (c.highlightBg || 'rgba(255,255,255,.2)'), '--r:' + radius + 'px', '--stroke:' + stroke + 'px',
      '--shadow-off:' + Math.min(Number(su.shadowOffset) || 6, 10) + 'px',
      '--display:' + (t.display || 'sans-serif')
    ].join(';');
    return '<div class="style-mini" data-shadow="' + esc(shadowStyle) + '" data-pattern="' + esc(patternStyle) + '" style="' + esc(st) + '">' +
      '<div class="mini-top"><span>605 / ' + esc(code) + '</span><span>' + esc(s.family) + '</span></div>' +
      '<span class="mini-pill">' + esc((s.moodTags && s.moodTags[0]) || 'STYLE DNA') + '</span>' +
      '<div class="mini-title">让复杂内容<br><em>一眼看懂</em></div>' +
      '<div class="mini-sub">' + esc(s.tagline || '') + '</div>' +
      '<div class="mini-cards"><i></i><i></i></div>' +
      '<div class="mini-progress"><i></i><i></i><i></i><i></i></div>' +
      '</div>';
  }
  function familyCounts() {
    var out = {};
    styles.forEach(function (s) { out[s.family] = (out[s.family] || 0) + 1; });
    return out;
  }
  function renderStyleFamilies() {
    var counts = familyCounts();
    var html = '<button class="chip' + (state.styleFamily === 'all' ? ' is-active' : '') + '" data-family="all">全部 <small>' + styles.length + '</small></button>';
    Object.keys(counts).forEach(function (f) {
      html += '<button class="chip' + (state.styleFamily === f ? ' is-active' : '') + '" data-family="' + esc(f) + '">' + esc(f) + ' <small>' + counts[f] + '</small></button>';
    });
    $('styleFamilies').innerHTML = html;
  }
  function styleMatches(s) {
    if (state.styleFamily !== 'all' && s.family !== state.styleFamily) return false;
    if (state.styleFavOnly && !isFav('style', s.id)) return false;
    var q = state.styleQuery.trim().toLowerCase();
    if (!q) return true;
    var hay = [s.name, s.tagline, s.family, (s.moodTags || []).join(' '), (s.dna && s.dna.avoid || []).join(' ')].join(' ').toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function renderStyles() {
    var list = styles.filter(styleMatches);
    $('styleGrid').innerHTML = list.map(function (s) {
      var count = assets.filter(function (a) { return a.styleId === s.id; }).length;
      var c = s.colors || {};
      var sw = [c.canvasBg, c.cardBg, c.accentPrimary, c.accentSecondary, c.canvasText].filter(Boolean).map(function (x) { return '<i style="background:' + esc(x) + '"></i>'; }).join('');
      var moods = (s.moodTags || []).slice(0, 4).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
      return '<article class="style-card" data-open-kind="style" data-open-id="' + esc(s.id) + '" tabindex="0">' +
        styleMini(s) +
        '<div class="style-card-body"><div class="style-card-top"><h3>' + esc(s.name) + '</h3><button class="fav-btn' + (isFav('style', s.id) ? ' is-fav' : '') + '" data-action="fav" data-kind="style" data-id="' + esc(s.id) + '">' + (isFav('style', s.id) ? '♥ 已收藏' : '♡ 收藏') + '</button></div>' +
        '<p class="style-tagline">' + esc(s.tagline) + '</p>' +
        '<div class="mini-mood">' + moods + '</div>' +
        '<div class="style-meta"><div class="swatches">' + sw + '</div><span class="style-count">' + count + ' 件积木</span></div>' +
        '<div class="style-actions"><button class="btn btn-outline" data-action="copy-style" data-id="' + esc(s.id) + '">复制提示词</button><button class="btn btn-dark" data-action="open" data-kind="style" data-id="' + esc(s.id) + '">查看详情</button></div></div></article>';
    }).join('');
    $('styleEmpty').hidden = list.length > 0;
    $('styleFavToggle').classList.toggle('is-on', state.styleFavOnly);
    $('styleFavToggle').textContent = state.styleFavOnly ? '♥ 只看收藏' : '♡ 只看收藏';
  }
  function renderAssetStyleChips() {
    var counts = {}; assets.forEach(function (a) { counts[a.styleId] = (counts[a.styleId] || 0) + 1; });
    var html = '<button class="chip' + (state.assetStyle === 'all' ? ' is-active' : '') + '" data-asset-style="all">全部风格 <small>' + assets.length + '</small></button>';
    styles.forEach(function (s) { if (counts[s.id]) html += '<button class="chip' + (state.assetStyle === s.id ? ' is-active' : '') + '" data-asset-style="' + esc(s.id) + '">' + esc(s.name.replace(/^.*?·\s*/, '')) + ' <small>' + counts[s.id] + '</small></button>'; });
    $('assetStyles').innerHTML = html;
    var cats = {}; assets.forEach(function (a) { cats[a.category] = (cats[a.category] || 0) + 1; });
    var ch = '<button class="chip' + (state.assetCategory === 'all' ? ' is-active' : '') + '" data-asset-cat="all">全部类别 <small>' + assets.length + '</small></button>';
    Object.keys(cats).forEach(function (c) { ch += '<button class="chip' + (state.assetCategory === c ? ' is-active' : '') + '" data-asset-cat="' + esc(c) + '">' + esc(catName(c)) + ' <small>' + cats[c] + '</small></button>'; });
    $('assetCategories').innerHTML = ch;
  }
  function assetMatches(a) {
    if (state.assetStyle !== 'all' && a.styleId !== state.assetStyle) return false;
    if (state.assetCategory !== 'all' && a.category !== state.assetCategory) return false;
    if (state.assetFavOnly && !isFav('asset', a.id)) return false;
    var q = state.assetQuery.trim().toLowerCase();
    if (!q) return true;
    var hay = [a.name, a.description, a.styleName, (a.tags || []).join(' '), catName(a.category), a.format].join(' ').toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function renderAssets() {
    var list = assets.filter(assetMatches);
    $('assetGrid').innerHTML = list.map(function (a) {
      var tags = (a.tags || []).slice(0, 3).map(function (x) { return '<span class="badge">' + esc(x) + '</span>'; }).join('');
      return '<article class="asset-card" data-open-kind="asset" data-open-id="' + esc(a.id) + '" tabindex="0">' +
        '<div class="asset-preview">' + svgFor(a) + '</div>' +
        '<div class="asset-card-body"><div class="asset-badges"><span class="badge ' + esc(a.format) + '">' + esc(String(a.format).toUpperCase()) + '</span><span class="badge cat">' + esc(catName(a.category)) + '</span>' + tags + '</div>' +
        '<h3>' + esc(a.name) + '</h3><p class="asset-desc">' + esc(a.description) + '</p>' +
        '<div class="asset-foot"><span class="asset-style">' + esc(a.styleName) + '</span><button class="fav-btn' + (isFav('asset', a.id) ? ' is-fav' : '') + '" data-action="fav" data-kind="asset" data-id="' + esc(a.id) + '">' + (isFav('asset', a.id) ? '♥ 已收藏' : '♡ 收藏') + '</button></div>' +
        '<div class="asset-actions"><button class="btn btn-outline" data-action="copy-asset" data-id="' + esc(a.id) + '">复制提示词</button><button class="btn btn-dark" data-action="open" data-kind="asset" data-id="' + esc(a.id) + '">看大图</button></div></div></article>';
    }).join('');
    $('assetEmpty').hidden = list.length > 0;
    $('assetFavToggle').classList.toggle('is-on', state.assetFavOnly);
    $('assetFavToggle').textContent = state.assetFavOnly ? '♥ 只看收藏' : '♡ 只看收藏';
  }
  function motionPrompt(m) {
    var lines = [
      '标准动效：' + m.name.zh + '（' + m.name.en + '）',
      '分类：' + (motionGroupLabel[m.group] || m.group) + ' · ID #' + m.id,
      '作用：' + (m.meaning || ''),
      '给 AI 的指令：' + (m.ask || '')
    ];
    if (m.spec && m.spec.length) {
      lines.push('精确规格（Motion Prompt MIT）：');
      m.spec.forEach(function (s) { lines.push('- ' + s); });
    }
    return lines.filter(Boolean).join('\n');
  }
  function sfxPrompt(g) {
    var list = sfxClips.filter(function (c) { return c.group === g.id; });
    return [
      '音效类别：' + g.title + '（' + g.id + ' · Freesound CC0）',
      '适用场景：' + g.scene,
      '卡点节奏：' + g.rhythm,
      'AI 编排提示词：' + g.promptTip,
      '参考素材文件：' + list.slice(0, 4).map(function (c) { return c.file; }).join('、')
    ].join('\n');
  }
  function loadMotionPack(packId) {
    if (!window.MotionPrompt) return Promise.resolve(null);
    if (window.MotionPrompt.packs && window.MotionPrompt.packs[packId]) {
      var existing = window.MotionPrompt.packs[packId];
      return Promise.resolve(existing.ready ? existing.ready.then(function () { return existing; }) : existing);
    }
    if (packPromises[packId]) return packPromises[packId];
    packPromises[packId] = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'vendor/motion-prompt/packs/' + packId + '/pack.js?v=20261227d';
      s.async = true;
      s.onload = function () {
        var p = window.MotionPrompt.packs && window.MotionPrompt.packs[packId];
        if (p && p.ready && typeof p.ready.then === 'function') {
          p.ready.then(function () { resolve(p); }, function () { resolve(p); });
        } else {
          resolve(p || null);
        }
      };
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
    return packPromises[packId];
  }
  function drawMotionCanvas(canvas, nowSec) {
    var packId = canvas.getAttribute('data-pack');
    var cellIdx = Number(canvas.getAttribute('data-cell'));
    var p = window.MotionPrompt && window.MotionPrompt.packs && window.MotionPrompt.packs[packId];
    if (!p || !p.cells || typeof p.cells[cellIdx] !== 'function') return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var u = (reducedMotion && canvas.getAttribute('data-force-play') !== '1')
      ? (p.cycle * 0.45)
      : (nowSec % (p.cycle || 4.7));
    try {
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      p.cells[cellIdx](ctx, canvas.width, canvas.height, u);
      ctx.restore();
    } catch (e) {}
  }
  function motionTick(ts) {
    var nowSec = (ts - motionStart) / 1000;
    visibleCanvases.forEach(function (canvas) {
      if (!document.body.contains(canvas)) { visibleCanvases.delete(canvas); return; }
      if (canvas.id === 'detailMotionCanvas' && state.motionPaused) return;
      drawMotionCanvas(canvas, nowSec);
    });
    var needLoop = visibleCanvases.size > 0 && (!reducedMotion || document.getElementById('detailMotionCanvas'));
    motionRaf = needLoop ? requestAnimationFrame(motionTick) : 0;
  }
  function ensureMotionLoop() {
    if (!motionRaf && visibleCanvases.size > 0) motionRaf = requestAnimationFrame(motionTick);
  }
  function observeMotionCanvases() {
    if (motionObserver) { motionObserver.disconnect(); motionObserver = null; }
    visibleCanvases.clear();
    var canvases = document.querySelectorAll('#motionGrid canvas.motion-canvas');
    if (!canvases.length) return;
    if ('IntersectionObserver' in window) {
      motionObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var c = en.target;
          if (en.isIntersecting) {
            visibleCanvases.add(c);
            loadMotionPack(c.getAttribute('data-pack')).then(function () {
              drawMotionCanvas(c, (performance.now() - motionStart) / 1000);
              ensureMotionLoop();
            });
          } else {
            visibleCanvases.delete(c);
          }
        });
      }, { rootMargin: '180px 0px' });
      canvases.forEach(function (c) { motionObserver.observe(c); });
    } else {
      canvases.forEach(function (c) {
        visibleCanvases.add(c);
        loadMotionPack(c.getAttribute('data-pack')).then(function () {
          drawMotionCanvas(c, (performance.now() - motionStart) / 1000);
          ensureMotionLoop();
        });
      });
    }
  }
  function renderMotionGroups() {
    var el = $('motionGroups'); if (!el) return;
    var counts = {}; motions.forEach(function (m) { counts[m.group] = (counts[m.group] || 0) + 1; });
    var html = '<button class="chip' + (state.motionGroup === 'all' ? ' is-active' : '') + '" data-motion-group="all">全部动效 <small>' + motions.length + '</small></button>';
    motionGroups.forEach(function (g) {
      if (counts[g.id]) html += '<button class="chip' + (state.motionGroup === g.id ? ' is-active' : '') + '" data-motion-group="' + esc(g.id) + '">' + esc(g.label) + ' <small>' + counts[g.id] + '</small></button>';
    });
    el.innerHTML = html;
  }
  function motionMatches(m) {
    if (state.motionGroup !== 'all' && m.group !== state.motionGroup) return false;
    if (state.motionFavOnly && !isFav('motion', m.id)) return false;
    var q = state.motionQuery.trim().toLowerCase();
    if (!q) return true;
    var hay = [m.id, m.name.zh, m.name.en, m.meaning, m.ask, m.pack, motionGroupLabel[m.group] || '', (m.tags || []).join(' ')].join(' ').toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function renderMotions() {
    var grid = $('motionGrid'); if (!grid) return;
    var list = motions.filter(motionMatches);
    grid.innerHTML = list.map(function (m) {
      return '<article class="motion-card" data-open-kind="motion" data-open-id="' + esc(m.id) + '" tabindex="0">' +
        '<div class="motion-stage"><canvas class="motion-canvas" data-pack="' + esc(m.pack) + '" data-cell="' + esc(m.cell) + '" width="' + esc(m.width) + '" height="' + esc(m.height) + '"></canvas></div>' +
        '<div class="motion-card-body"><div class="motion-head"><h3>' + esc(m.name.zh) + '</h3><button class="fav-btn' + (isFav('motion', m.id) ? ' is-fav' : '') + '" data-action="fav" data-kind="motion" data-id="' + esc(m.id) + '">' + (isFav('motion', m.id) ? '♥ 已收藏' : '♡ 收藏') + '</button></div>' +
        '<span class="motion-en">' + esc(m.name.en) + '</span>' +
        '<p class="motion-meaning">' + esc(m.meaning) + '</p>' +
        '<div class="motion-meta"><span>#' + esc(m.id) + ' · ' + esc(motionGroupLabel[m.group] || m.group) + '</span><span>' + esc(m.cycle) + 's loop</span></div>' +
        '<div class="motion-actions"><button class="btn btn-outline" data-action="copy-motion" data-id="' + esc(m.id) + '">复制提示词</button><button class="btn btn-dark" data-action="open" data-kind="motion" data-id="' + esc(m.id) + '">详情与参数</button></div></div></article>';
    }).join('');
    if ($('motionEmpty')) $('motionEmpty').hidden = list.length > 0;
    if ($('motionFavToggle')) {
      $('motionFavToggle').classList.toggle('is-on', state.motionFavOnly);
      $('motionFavToggle').textContent = state.motionFavOnly ? '♥ 只看收藏' : '♡ 只看收藏';
    }
    if (state.tab === 'motions') observeMotionCanvases();
  }
  function renderSfxGroups() {
    var el = $('sfxGroups'); if (!el) return;
    var counts = {}; sfxClips.forEach(function (c) { counts[c.group] = (counts[c.group] || 0) + 1; });
    var html = '<button class="chip' + (state.sfxGroup === 'all' ? ' is-active' : '') + '" data-sfx-group="all">全部音效 <small>' + sfxClips.length + '</small></button>';
    sfxGroups.forEach(function (g) {
      if (counts[g.id]) html += '<button class="chip' + (state.sfxGroup === g.id ? ' is-active' : '') + '" data-sfx-group="' + esc(g.id) + '">' + esc(g.title.split(' · ')[0]) + ' <small>' + counts[g.id] + '</small></button>';
    });
    el.innerHTML = html;
  }
  function renderSfx() {
    var grid = $('sfxGrid'); if (!grid) return;
    var q = state.sfxQuery.trim().toLowerCase();
    var list = sfxGroups.filter(function (g) {
      if (state.sfxGroup !== 'all' && g.id !== state.sfxGroup) return false;
      if (!q) return true;
      var clips = sfxClips.filter(function (c) { return c.group === g.id; });
      var hay = [g.id, g.title, g.scene, g.rhythm, g.promptTip, clips.map(function (c) { return c.id + ' ' + c.origName; }).join(' ')].join(' ').toLowerCase();
      return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
    });
    grid.innerHTML = list.map(function (g) {
      var clips = sfxClips.filter(function (c) { return c.group === g.id; });
      var btns = clips.map(function (c) {
        var playing = state.playingClipId === c.id;
        return '<button class="sfx-btn' + (playing ? ' is-playing' : '') + '" data-action="play-sfx" data-id="' + esc(c.id) + '"><span>' + (playing ? '■' : '▶') + '</span><span>' + esc(c.id) + '</span><small>' + Number(c.duration).toFixed(2) + 's</small></button>';
      }).join('');
      return '<article class="sfx-card"><div class="sfx-head"><div><span class="sfx-id">CC0 / ' + esc(g.id) + '</span><h3>' + esc(g.title) + '</h3></div><button class="btn btn-outline btn-xs" data-action="copy-sfx" data-id="' + esc(g.id) + '">复制提示词</button></div>' +
        '<p class="sfx-scene">' + esc(g.scene) + '</p>' +
        '<p class="sfx-rhythm">' + esc(g.rhythm) + '</p>' +
        '<div class="sfx-clips">' + btns + '</div>' +
        '<div class="sfx-foot"><span class="sfx-count">' + clips.length + ' 条可商用 CC0 采样 · 点击直接试听</span><a class="sfx-count" href="assets/sfx/SOURCES.md" target="_blank" rel="noopener">来源明细 ↗</a></div></article>';
    }).join('');
    if ($('sfxEmpty')) $('sfxEmpty').hidden = list.length > 0;
  }
  function playSfx(clipId) {
    var clip = sfxClipById[clipId]; if (!clip) return;
    if (currentAudio) {
      try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (e) {}
      currentAudio = null;
    }
    if (state.playingClipId === clipId) {
      state.playingClipId = null;
      renderSfx();
      return;
    }
    var audio = new Audio(clip.file);
    currentAudio = audio;
    state.playingClipId = clipId;
    renderSfx();
    audio.onended = function () { if (state.playingClipId === clipId) { state.playingClipId = null; renderSfx(); } };
    audio.onerror = function () { state.playingClipId = null; renderSfx(); toast('音频加载失败：' + clip.file); };
    var p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(function () { state.playingClipId = null; renderSfx(); toast('无法自动播放音频，请再点一次试听'); });
    }
  }
  function activeSkinStyle() {
    return styleById[state.templateSkin] || styles[0] || {};
  }
  function styleVarsAttr(s) {
    var c = s.colors || {}, su = s.surface || {}, t = s.typography || {};
    var radius = su.radius != null && su.radius !== '' ? Math.min(Number(su.radius), 24) : 14;
    if (isNaN(radius)) radius = 14;
    var stroke = su.strokeWidth != null && su.strokeWidth !== '' ? Math.min(Number(su.strokeWidth), 3) : 1.5;
    if (isNaN(stroke)) stroke = 1.5;
    var st = [
      '--bg:' + (c.canvasBg || '#f3eee5'),
      '--card:' + (c.cardBg || '#fff'),
      '--text:' + (c.canvasText || '#171512'),
      '--muted:' + (c.canvasMuted || '#666'),
      '--inkc:' + (c.ink || '#171512'),
      '--accent:' + (c.accentPrimary || '#f05a36'),
      '--accent2:' + (c.accentSecondary || '#0d8077'),
      '--accentText:' + (c.accentText || '#fff'),
      '--highlight:' + (c.highlightBg || 'rgba(240,90,54,.2)'),
      '--r:' + radius + 'px',
      '--stroke:' + stroke + 'px',
      '--display:' + (t.display || 'sans-serif')
    ].join(';');
    return 'data-shadow="' + esc(su.shadowStyle || 'soft') + '" style="' + esc(st) + '"';
  }
  function renderOralVisual(tpl, style) {
    var sm = tpl.sample || {};
    var items = sm.items || [];
    var eye = '<span class="oral-eyebrow">' + esc(sm.eyebrow || tpl.layout) + '</span>';
    var inner = '';
    switch (tpl.layout) {
      case 'hook':
        inner = eye + '<div class="oral-title">' + esc(sm.title || tpl.name) + '</div>' +
          '<div class="oral-row"><div class="oral-box alt">' + esc(sm.highlight || '核心看点') + '</div><div class="oral-box">' + esc(items[0] || '反常识开场') + '</div></div>';
        break;
      case 'number':
        inner = eye + '<div class="oral-big">' + esc(sm.highlight || '87%') + '</div>' +
          '<div class="oral-title" style="font-size:13px">' + esc(sm.title || tpl.name) + '</div>' +
          '<div class="oral-sub">' + esc(items.join(' · ')) + '</div>';
        break;
      case 'compare':
        inner = eye + '<div class="oral-title" style="font-size:14px">' + esc(sm.title || tpl.name) + '</div>' +
          '<div class="oral-row"><div class="oral-box">' + esc(items[0] || '旧做法') + '</div><div class="oral-box alt">' + esc(items[1] || sm.highlight || '新方案') + '</div></div>';
        break;
      case 'steps':
        inner = eye + '<div class="oral-title" style="font-size:13.5px">' + esc(sm.title || tpl.name) + '</div><div class="oral-list">' +
          items.slice(0, 3).map(function (it, i) { return '<div class="oral-li"><b>0' + (i + 1) + '</b><span>' + esc(it) + '</span></div>'; }).join('') + '</div>';
        break;
      case 'quote':
        inner = eye + '<div class="oral-quote-mark">“</div><div class="oral-title" style="font-size:16px">' + esc(sm.title || tpl.name) + '</div>' +
          '<div class="oral-sub">— ' + esc(sm.highlight || items[0] || '核心观点') + '</div>';
        break;
      case 'warn':
        inner = eye + '<div class="oral-box warn" style="flex:none">⚠ ' + esc(sm.highlight || '避坑提示') + '</div>' +
          '<div class="oral-title" style="font-size:14px">' + esc(sm.title || tpl.name) + '</div>' +
          '<div class="oral-sub">' + esc(items.slice(0, 2).join(' · ')) + '</div>';
        break;
      case 'timeline':
        inner = eye + '<div class="oral-title" style="font-size:13.5px">' + esc(sm.title || tpl.name) + '</div><div class="oral-timeline">' +
          items.slice(0, 3).map(function (it, i) { return '<div class="oral-node' + (i === 2 ? ' active' : '') + '"><i></i><span>' + esc(it) + '</span></div>'; }).join('') + '</div>';
        break;
      case 'bars':
        inner = eye + '<div class="oral-title" style="font-size:13.5px">' + esc(sm.title || tpl.name) + '</div><div class="oral-bars">' +
          '<div class="oral-bar" style="height:42%"><span>' + esc(items[0] || 'A') + '</span></div>' +
          '<div class="oral-bar hi" style="height:78%"><span>' + esc(items[1] || 'B') + '</span></div>' +
          '<div class="oral-bar hi2" style="height:96%"><span>' + esc(sm.highlight || items[2] || 'C') + '</span></div></div>';
        break;
      case 'qa':
        inner = eye + '<div class="oral-list">' +
          '<div class="oral-li"><b>Q</b><span>' + esc(sm.title || items[0] || '常见问题？') + '</span></div>' +
          '<div class="oral-li" style="background:var(--accent);color:var(--accentText);border-color:var(--inkc)"><b style="color:var(--accentText)">A</b><span>' + esc(sm.highlight || items[1] || '一句话结论') + '</span></div></div>';
        break;
      case 'flow':
        inner = eye + '<div class="oral-title" style="font-size:13.5px">' + esc(sm.title || tpl.name) + '</div>' +
          '<div class="oral-row">' + items.slice(0, 3).map(function (it, i) { return '<div class="oral-box' + (i === 2 ? ' alt' : '') + '" style="text-align:center">' + esc(it) + '</div>'; }).join('') + '</div>';
        break;
      case 'formula':
        inner = eye + '<div class="oral-title" style="font-size:13.5px">' + esc(sm.title || tpl.name) + '</div><div class="oral-formula">' +
          '<span>' + esc(items[0] || '输入') + '</span><em>+</em><span>' + esc(items[1] || '规则') + '</span><em>=</em><span style="background:var(--accent);color:var(--accentText)">' + esc(sm.highlight || '结果') + '</span></div>';
        break;
      case 'cta':
        inner = eye + '<div class="oral-title" style="font-size:15px">' + esc(sm.title || tpl.name) + '</div>' +
          '<div class="oral-sub">' + esc(items.slice(0, 2).join(' · ')) + '</div>' +
          '<div class="oral-cta-btn">' + esc(sm.highlight || '点赞收藏') + ' →</div>';
        break;
      default:
        inner = eye + '<div class="oral-title">' + esc(sm.title || tpl.name) + '</div>';
    }
    return '<div class="oral-stage" ' + styleVarsAttr(style) + '>' + inner + '</div>';
  }
  function templatePrompt(tpl) {
    var st = activeSkinStyle();
    if (tpl.kind === 'oral') {
      return [
        '口播卡片模板：' + tpl.name + '（' + tpl.enName + '）',
        '适用时机：' + tpl.when,
        '推荐音效：' + (tpl.sfxHint || 'paper'),
        '版式指令：' + tpl.promptTemplate,
        '',
        '【联动套用风格规范】',
        stylePrompt(st)
      ].join('\n');
    }
    return [
      '工坊高级动效模板：' + tpl.name + '（' + tpl.enName + '）',
      '分类：' + tpl.category + ' · 来源：' + tpl.source,
      '效果说明：' + tpl.summary,
      'AI 提示词：' + tpl.promptHint,
      tpl.remotionRecipe ? 'Remotion 实现要点：\n' + tpl.remotionRecipe : '',
      '',
      '【当前参考风格色板（可按此适配）】',
      stylePrompt(st)
    ].filter(Boolean).join('\n');
  }
  function renderTemplateSkinBar() {
    var bar = $('templateSkinBar'); if (!bar) return;
    var active = activeSkinStyle();
    bar.innerHTML = '<span class="skin-label">当前换肤风格：</span>' + styles.map(function (s) {
      var dot = (s.colors && s.colors.accentPrimary) || '#f05a36';
      var bgDot = (s.colors && s.colors.canvasBg) || '#fff';
      return '<button class="skin-chip' + (s.id === active.id ? ' is-active' : '') + '" data-skin="' + esc(s.id) + '">' +
        '<i style="background:linear-gradient(135deg,' + esc(bgDot) + ' 50%,' + esc(dot) + ' 50%)"></i>' +
        esc(s.name.replace(/\（.*?\）/g, '').trim()) + '</button>';
    }).join('');
  }
  function renderTemplateFilters() {
    var el = $('templateFilters'); if (!el) return;
    var opts = [
      { id: 'all', label: '全部模板', count: allTemplates.length },
      { id: 'oral', label: '可换肤口播卡', count: oralCards.length },
      { id: 'studio', label: '工坊高级模板', count: studioTemplates.length }
    ];
    el.innerHTML = opts.map(function (o) {
      return '<button class="chip' + (state.templateFilter === o.id ? ' is-active' : '') + '" data-tpl-filter="' + o.id + '">' + o.label + ' <small>' + o.count + '</small></button>';
    }).join('');
  }
  function templateMatches(tpl) {
    if (state.templateFilter !== 'all' && tpl.kind !== state.templateFilter) return false;
    if (state.templateFavOnly && !isFav('template', tpl.id)) return false;
    var q = state.templateQuery.trim().toLowerCase();
    if (!q) return true;
    var hay = [tpl.name, tpl.enName, tpl.category, tpl.when || '', tpl.summary || '', (tpl.tags || []).join(' '), tpl.source || ''].join(' ').toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function renderTemplates() {
    var grid = $('templateGrid'); if (!grid) return;
    var st = activeSkinStyle();
    var list = allTemplates.filter(templateMatches);
    grid.innerHTML = list.map(function (tpl) {
      var visual = tpl.kind === 'oral'
        ? renderOralVisual(tpl, st)
        : '<div class="studio-stage">' + (tpl.previewSvg || '') + '</div>';
      var badge = tpl.kind === 'oral'
        ? '<span class="badge svg">可换肤</span><span class="badge cat">' + esc(tpl.category) + '</span>' + (tpl.sfxHint ? '<span class="badge">♪ ' + esc(tpl.sfxHint) + '</span>' : '')
        : '<span class="badge tsx">工坊模板</span><span class="badge cat">' + esc(tpl.category) + '</span>';
      var desc = tpl.kind === 'oral' ? tpl.when : tpl.summary;
      return '<article class="tpl-card" data-open-kind="template" data-open-id="' + esc(tpl.id) + '" tabindex="0">' +
        visual +
        '<div class="tpl-body"><div class="tpl-head"><h3>' + esc(tpl.name) + '</h3><button class="fav-btn' + (isFav('template', tpl.id) ? ' is-fav' : '') + '" data-action="fav" data-kind="template" data-id="' + esc(tpl.id) + '">' + (isFav('template', tpl.id) ? '♥ 已收藏' : '♡ 收藏') + '</button></div>' +
        '<div class="tpl-badges">' + badge + '</div>' +
        '<p class="tpl-desc">' + esc(desc) + '</p>' +
        '<div class="tpl-actions"><button class="btn btn-outline" data-action="copy-template" data-id="' + esc(tpl.id) + '">复制提示词</button><button class="btn btn-dark" data-action="open" data-kind="template" data-id="' + esc(tpl.id) + '">查看详情</button></div></div></article>';
    }).join('');
    if ($('templateEmpty')) $('templateEmpty').hidden = list.length > 0;
    if ($('templateFavToggle')) {
      $('templateFavToggle').classList.toggle('is-on', state.templateFavOnly);
      $('templateFavToggle').textContent = state.templateFavOnly ? '♥ 只看收藏' : '♡ 只看收藏';
    }
  }
  function getFavItems() {
    var out = { styles: [], templates: [], assets: [], motions: [] };
    styles.forEach(function (s) { if (isFav('style', s.id)) out.styles.push(s); });
    allTemplates.forEach(function (t) { if (isFav('template', t.id)) out.templates.push(t); });
    assets.forEach(function (a) { if (isFav('asset', a.id)) out.assets.push(a); });
    motions.forEach(function (m) { if (isFav('motion', m.id)) out.motions.push(m); });
    return out;
  }
  function buildBundlePrompt() {
    var fav = getFavItems();
    var idx = (meta.pagesBase || '') + '/INDEX.md';
    var llms = (meta.pagesBase || '') + '/llms.txt';
    var lines = [];
    if (!fav.styles.length && !fav.templates.length && !fav.assets.length && !fav.motions.length) {
      lines.push('以后帮我制作口播视频、字幕、信息卡、封面或分镜时，请优先从《陆零伍动效工坊 · 视觉参考库》中选择风格与视觉积木。');
      lines.push('AI 直连入口：' + llms);
      lines.push('在线给 AI 的总表：' + idx);
      lines.push('默认先从以下自有风格中选择最适合内容的一套：' + styles.map(function (s) { return s.name; }).join('、') + '。');
      lines.push('必须保持所选风格的色板、字体、材质、动效手感与避坑红线；不要混用互相冲突的风格。');
    } else {
      lines.push('以下是我从《陆零伍动效工坊 · 视觉参考库》收藏的风格、模板、积木与标准动效。以后帮我做口播视频、字幕、信息卡、封面或分镜时，请优先使用：');
      if (fav.styles.length) { lines.push('\n【收藏风格】'); fav.styles.forEach(function (s, i) { lines.push('\n' + (i + 1) + '. ' + stylePrompt(s)); }); }
      if (fav.templates.length) { lines.push('\n【收藏口播与动效模板】'); fav.templates.forEach(function (t) { lines.push('- ' + t.name + '（' + t.enName + '）｜' + (t.when || t.summary)); }); }
      if (fav.assets.length) { lines.push('\n【收藏视觉积木】'); fav.assets.forEach(function (a) { lines.push('- ' + a.name + '｜' + a.styleName + '｜' + catName(a.category) + '｜' + (a.tags || []).join('、') + '｜' + a.description); }); }
      if (fav.motions.length) { lines.push('\n【收藏标准动效】'); fav.motions.forEach(function (m) { lines.push('- ' + m.name.zh + '（' + m.name.en + '）｜' + (m.ask || m.meaning)); }); }
      lines.push('\nAI 直连入口：' + llms);
      lines.push('完整在线总表：' + idx);
      lines.push('如果收藏内容没有覆盖某个新场景，请从在线总表的 8 套自有风格中补充选择，不要凭空发明冲突风格。');
    }
    return lines.join('\n');
  }
  function buildSystemPrompt() {
    var idx = (meta.pagesBase || '') + '/INDEX.md';
    var llms = (meta.pagesBase || '') + '/llms.txt';
    return [
      '以后帮我制作口播视频、字幕、封面、信息卡或分镜时，请严格从《陆零伍动效工坊 · 视觉参考库》中选择视觉风格与积木。',
      'AI 直连入口：' + llms,
      '在线总表：' + idx,
      '工作原则：',
      '1. 先根据内容主题、受众和情绪选择最匹配的一套风格，不要混搭冲突风格。',
      '2. 遵守该风格的色板、字体、材质、动效手感与避坑红线。',
      '3. 优先复用我收藏的风格和积木；没有同类积木时，按风格规范重建，不要改变视觉 DNA。',
      '4. 画面必须服务口播信息层级：开头抓注意、过程讲清楚、结尾有行动引导。',
      '5. 输出前检查：文字不溢出、不遮挡人脸、不超出安全区、字幕可读、节奏不拖沓。'
    ].join('\n');
  }
  function selectedPromptStyle() {
    var id = $('promptStyle') && $('promptStyle').value;
    if (id && styleById[id]) return styleById[id];
    var fav = getFavItems();
    return fav.styles[0] || styles[0];
  }
  function favoriteBlock() {
    var fav = getFavItems(); var lines = [];
    if (fav.styles.length) lines.push('优先风格：' + fav.styles.map(function (s) { return s.name; }).join('、'));
    if (fav.assets.length) lines.push('优先积木：' + fav.assets.map(function (a) { return a.name; }).join('、'));
    if (fav.motions.length) lines.push('优先动效：' + fav.motions.map(function (m) { return m.name.zh + '(' + m.name.en + ')'; }).join('、'));
    return lines.join('\n');
  }
  function buildStyleExtractPrompt() {
    var img = $('promptImageDesc').value.trim() || '（我会上传一张参考图，请根据图片真实内容提取）';
    return [
      '你是一位顶级动态视觉导演与前端设计系统专家。请分析我提供的参考图，并把它提炼成一套可以交给 AI 制作口播视频的视觉风格包。',
      '',
      '参考图描述：' + img,
      '',
      '请只输出一个合法 JSON 对象，不要输出 JSON 以外的解释，结构如下：',
      '{',
      '  "name": "风格名称",',
      '  "tagline": "一句话气质：底色质感 × 主次撞色 × 核心标志特征",',
      '  "moodTags": ["标签1", "标签2", "标签3"],',
      '  "family": "风格分类",',
      '  "colors": {"canvasBg":"#...","canvasPanel":"#...","canvasText":"#...","canvasMuted":"#...","cardBg":"#...","cardBgAlt":"#...","cardText":"#...","cardMuted":"#...","ink":"#...","accentPrimary":"#...","accentSecondary":"#...","accentText":"#...","highlightBg":"rgba(...)","shadowColor":"#...","subtitleFill":"#...","subtitleStroke":"#..."},',
      '  "typography": {"display":"...","body":"...","mono":"...","note":"..."},',
      '  "surface": {"strokeWidth":2,"radius":16,"grain":0.02,"shadowStyle":"hard|soft|none","patternStyle":"grid|dots|none"},',
      '  "motion": {"speed":1,"springBounce":0.8,"focusDimOpacity":0.3,"cameraZoom":1.05,"feelNote":"动效手感与节奏"},',
      '  "dna": {"avoid":["2~4 条绝对不要出现的视觉雷区"]},',
      '  "kitAssets": [{"name":"配套视觉积木","category":"card|title|sticker|icon|transition|bg","format":"svg|tsx","tags":["标签"],"description":"何时使用、长什么样"}]',
      '}',
      '',
      '要求：',
      '1. 颜色必须从参考图真实取色，不要套用廉价霓虹渐变。',
      '2. 至少给出 3 个配套视觉积木建议，覆盖开场、信息卡、强调/转场。',
      '3. 风格只定“灵魂与边界”，不要把画面坐标写死，给后续导演留出构图创意。',
      '4. 如果参考图信息不足，请做保守推断，并在 feelNote 中说明。'
    ].join('\n');
  }
  function buildStoryboardPrompt() {
    var topic = $('promptTopic').value.trim();
    var st = selectedPromptStyle(); var ratio = $('promptRatio').value; var dur = $('promptDuration').value;
    var audience = $('promptAudience').value.trim() || '短视频新手，喜欢口语化、直接、有节奏的表达';
    var outputTarget = $('promptOutput').value;
    return [
      '你是一位擅长短视频动效包装的导演、分镜设计师和 Remotion 视觉工程师。请根据下面的主题/文案，输出一套可以直接进入 Remotion 制作的纯动效分镜方案。你只负责视觉包装、动效与素材，不生成配音或语音合成。',
      '',
      '主题或原始文案：' + topic,
      '目标画幅：' + ratio,
      '目标时长：约 ' + dur + ' 秒',
      '目标受众与语气：' + audience,
      '输出目标：' + outputTarget,
      '首选视觉风格：\n' + stylePrompt(st),
      favoriteBlock() ? '\n我的收藏素材：\n' + favoriteBlock() : '',
      '在线参考库总表：' + (meta.pagesBase || '') + '/INDEX.md',
      '',
      '请输出以下内容：',
      '1. 优化后的口播文案：短句、口语、有钩子、有节奏、有明确结尾引导。',
      '2. 分镜 JSON 数组，每个镜头字段：{"id":1,"startSec":0,"endSec":3.5,"narration":"这一句口播","subtitle":"上屏字幕","sceneType":"hook|point|list|number|compare|process|quote|demo|cta","layout":"画面布局","onScreenText":["画面大字"],"visual":"画面与动效描述","motion":"动效节奏","assets":["引用的积木名称或新组件名称"]}。',
      '3. 风格一致性检查：色板、字体、材质、动效、避坑红线是否遵守。',
      '4. 制作风险提示：哪些镜头需要额外素材、图表或数据核对。',
      '',
      '硬性要求：',
      '- 镜头必须跟着口播信息走，不要为了动效打断理解。',
      '- 每 3~6 秒给一次视觉变化，但不要无意义地堆动画。',
      '- 文字必须能在手机竖屏/横屏安全区内读清；不遮挡人物脸部。',
      '- 数据、年份、比例、来源必须来自我给的内容；缺失时明确标注“待确认”，不要编造。',
      '- 如果没有合适的现成积木，请描述需要新建的组件，但仍要遵守所选风格。'
    ].filter(Boolean).join('\n');
  }
  function buildVideoPrompt() {
    var topic = $('promptTopic').value.trim();
    var img = $('promptImageDesc').value.trim() || '（图片阶段接入后，此处会由参考图自动解析风格 DNA）';
    var st = selectedPromptStyle(); var ratio = $('promptRatio').value; var dur = $('promptDuration').value;
    var audience = $('promptAudience').value.trim() || '短视频新手，喜欢口语化、直接、有节奏的表达';
    var outputTarget = $('promptOutput').value;
    return [
      '你是一位“短视频动效导演 + Remotion 工程师 + 视觉质检员”。请把我给的一张参考图和一句话主题，做成一条可以直接渲染的纯动效包装方案。你只负责动效、分镜和视觉素材，不生成配音或语音合成。',
      '',
      '【输入】',
      '主题或口播文案：' + topic,
      '参考图描述：' + img,
      '画幅：' + ratio + '｜目标时长：约 ' + dur + ' 秒',
      '受众与语气：' + audience + '｜输出目标：' + outputTarget,
      '',
      '【首选视觉风格】',
      stylePrompt(st),
      favoriteBlock() ? '\n【我的收藏素材】\n' + favoriteBlock() : '',
      '',
      '【工作步骤】',
      '1. 视觉解析：从参考图提炼风格 DNA；如果参考图与首选风格冲突，以参考图为主，并说明调整。',
      '2. 口播文案：把我的一句话扩写成 ' + dur + ' 秒左右的口播稿；如果我已经给了完整文案，则只做断句和节奏优化，不改变事实。',
      '3. 分镜编排：拆成 6~12 个镜头，每个镜头必须对应一句口播；镜头类型包括 hook / point / list / number / compare / process / quote / demo / cta。',
      '4. 视觉积木选择：优先使用我收藏的积木和参考库中同风格积木；没有合适积木时，按风格 DNA 新建组件。',
      '5. 上屏字幕与动效节奏：只输出屏幕字幕、强调词、出现时间、动效节奏和素材使用方式；不要生成配音或语音合成。',
      '6. Remotion 实施：给出每个镜头的组件结构、时间轴、转场、动效和渲染注意事项。若你具备代码执行能力，请直接生成可运行的 Remotion 工程；否则先输出完整分镜与代码骨架。',
      '7. 自动质检：检查文字溢出、遮挡、安全区、错字、数据口径、动效节奏和风格冲突。',
      '',
      '【必须输出的结构】',
      'A. 口播文案（带段落和预计时长）',
      'B. 风格解析摘要（色板、字体、材质、动效手感、避坑）',
      'C. 分镜 JSON 数组：字段包含 id,startSec,endSec,narration,subtitle,sceneType,layout,onScreenText,visual,motion,assets',
      'D. 组件实施清单：复用哪些积木、新建哪些组件、每个组件负责哪一秒',
      'E. 质检清单与待确认项',
      '',
      '【硬性红线】',
      '- 只做动效与素材，不输出配音或语音合成方案。',
      '- 严格保持所选风格，不要把不同风格的配色、字体、圆角和动效混在一起。',
      '- 字幕和重点大字必须可读，不能压住人脸、不能超出画幅安全区。',
      '- 数据、年份、比例、专有名词必须来自我的输入；不确定的内容标注“待确认”。',
      '- 动效服务信息，不为炫技堆动画；转场必须跟随语义变化。',
      '- 如果使用参考库中的积木，只能按公开预览与描述重建同类组件，不要假装拿到了未公开源码。',
      '- 在线总表：' + (meta.pagesBase || '') + '/INDEX.md'
    ].filter(Boolean).join('\n');
  }
  function generatePrompt() {
    var mode = $('promptMode').value;
    if (mode !== 'style' && !$('promptTopic').value.trim()) { toast('先填一下主题或口播文案'); $('promptTopic').focus(); return; }
    var text = mode === 'style' ? buildStyleExtractPrompt() : mode === 'storyboard' ? buildStoryboardPrompt() : buildVideoPrompt();
    state.lastPrompt = text; $('promptPreview').textContent = text;
    if (mode !== 'style' && !$('promptImageDesc').value.trim()) toast('提示词已生成；补充参考图描述会更准确');
  }
  function renderPromptStyleSelect() {
    var sel = $('promptStyle'); if (!sel) return;
    var current = sel.value;
    sel.innerHTML = '<option value="">自动：优先使用我收藏的第一套风格</option>' + styles.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>'; }).join('');
    if (current && styleById[current]) sel.value = current;
  }
  function replayPreview() {
    var target = $('detailBody').querySelector('.style-mini, .detail-preview');
    if (!target) return;
    target.classList.remove('is-playing');
    void target.offsetWidth;
    target.classList.add('is-playing');
  }
  function stepDialog(dir) {
    if (!$('detailDialog').open || !state.dialogKind || !state.dialogId) return;
    var list = state.dialogKind === 'style' ? styles.filter(styleMatches)
      : state.dialogKind === 'template' ? allTemplates.filter(templateMatches)
      : state.dialogKind === 'motion' ? motions.filter(motionMatches)
      : assets.filter(assetMatches);
    if (!list.length) return;
    var idx = list.findIndex(function (x) { return x.id === state.dialogId; });
    if (idx < 0) return;
    var next = list[(idx + dir + list.length) % list.length];
    if (next) openDetail(state.dialogKind, next.id);
  }
  function openDetail(kind, id) {
    state.dialogKind = kind;
    state.dialogId = id;
    var body = $('detailBody');
    var oldModalCanvas = document.getElementById('detailMotionCanvas');
    if (oldModalCanvas) visibleCanvases.delete(oldModalCanvas);
    if (kind === 'style') {
      var s = styleById[id]; if (!s) return;
      var c = s.colors || {}, t = s.typography || {}, su = s.surface || {}, m = s.motion || {};
      var related = assets.filter(function (a) { return a.styleId === s.id; });
      body.innerHTML = '<div class="dialog-body"><span class="detail-kicker">STYLE PACK / ' + esc(s.family) + '</span><h2>' + esc(s.name) + '</h2><p class="dialog-lead">' + esc(s.tagline) + '</p>' +
        '<div class="detail-style-mini">' + styleMini(s) + '<div class="preview-bar"><button class="btn btn-outline btn-xs" data-action="replay">↻ 演示动效</button><span class="preview-tip">提示：键盘 ← / → 切换风格</span></div></div>' +
        '<div class="detail-grid"><div class="token-box"><b>色板</b>画布 ' + esc(c.canvasBg) + '<br>卡片 ' + esc(c.cardBg) + '<br>墨线 ' + esc(c.ink) + '<br>主强调 ' + esc(c.accentPrimary) + '<br>次强调 ' + esc(c.accentSecondary) + '</div>' +
        '<div class="token-box"><b>字体与表面</b>标题：' + esc(t.display) + '<br>正文：' + esc(t.body) + '<br>描边 ' + esc(su.strokeWidth) + 'px · 圆角 ' + esc(su.radius) + 'px<br>阴影 ' + esc(su.shadowStyle) + ' · 底纹 ' + esc(su.patternStyle) + '</div></div>' +
        '<h3>动效手感</h3><p class="dialog-lead">' + esc(m.feelNote || '—') + '</p>' +
        '<h3>避坑红线</h3><ul class="avoid-list">' + (s.dna && s.dna.avoid || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<h3>配套视觉积木（' + related.length + '）</h3><p class="dialog-lead">' + (related.length ? related.map(function (a) { return esc(a.name); }).join('、') : '这套风格暂无公开积木，可作为基础风格提示词使用。') + '</p>' +
        '<h3>可直接交给 AI 的风格提示词</h3><div class="detail-prompt">' + esc(stylePrompt(s)) + '</div>' +
        '<div class="dialog-actions"><button class="btn btn-primary" data-action="copy-style" data-id="' + esc(s.id) + '">复制风格提示词</button><button class="btn btn-outline" data-action="fav" data-kind="style" data-id="' + esc(s.id) + '">' + (isFav('style', s.id) ? '♥ 已收藏' : '♡ 收藏风格') + '</button></div></div>';
      replayPreview();
    } else if (kind === 'asset') {
      var a = assetById[id]; if (!a) return;
      var hasSvgCopy = a.format === 'svg' && !!a.previewSvg;
      body.innerHTML = '<div class="dialog-body"><span class="detail-kicker">KIT ASSET / ' + esc(a.format.toUpperCase()) + '</span><h2>' + esc(a.name) + '</h2><p class="dialog-lead">' + esc(a.description) + '</p>' +
        '<div class="detail-preview">' + svgFor(a) + '</div>' +
        '<div class="preview-bar"><button class="btn btn-outline btn-xs" data-action="replay">↻ 演示动效</button><span class="preview-tip">提示：键盘 ← / → 切换积木</span></div>' +
        '<div class="detail-grid"><div class="token-box"><b>所属风格</b>' + esc(a.styleName) + '</div><div class="token-box"><b>分类与格式</b>' + esc(catName(a.category)) + ' · ' + esc(String(a.format).toUpperCase()) + '</div></div>' +
        '<h3>标签</h3><p class="dialog-lead">' + ((a.tags || []).map(function (x) { return '#' + esc(x); }).join('　') || '—') + '</p>' +
        '<h3>可直接交给 AI 的积木提示词</h3><div class="detail-prompt">' + esc(assetPrompt(a)) + '</div>' +
        '<div class="dialog-actions"><button class="btn btn-primary" data-action="copy-asset" data-id="' + esc(a.id) + '">复制积木提示词</button>' +
        (hasSvgCopy ? '<button class="btn btn-dark" data-action="copy-svg" data-id="' + esc(a.id) + '">复制 SVG 代码</button>' : '') +
        '<button class="btn btn-outline" data-action="fav" data-kind="asset" data-id="' + esc(a.id) + '">' + (isFav('asset', a.id) ? '♥ 已收藏' : '♡ 收藏积木') + '</button></div></div>';
      replayPreview();
    } else if (kind === 'template') {
      var tpl = tplById[id]; if (!tpl) return;
      var skin = activeSkinStyle();
      var visualHtml = tpl.kind === 'oral'
        ? '<div class="detail-oral-stage">' + renderOralVisual(tpl, skin) + '</div>'
        : '<div class="detail-preview">' + (tpl.previewSvg || '') + '</div>';
      var extraHtml = tpl.kind === 'oral'
        ? '<div class="detail-grid"><div class="token-box"><b>当前预览风格</b>' + esc(skin.name) + '</div><div class="token-box"><b>推荐搭配音效</b>' + esc(tpl.sfxHint || '—') + '</div></div>'
        : '<div class="detail-grid"><div class="token-box"><b>来源署名</b>' + esc(tpl.source) + '</div><div class="token-box"><b>类别</b>' + esc(tpl.category) + '</div></div>' +
          (tpl.remotionRecipe ? '<h3>Remotion 实施要点</h3><p class="dialog-lead" style="white-space:pre-wrap">' + esc(tpl.remotionRecipe) + '</p>' : '');
      body.innerHTML = '<div class="dialog-body"><span class="detail-kicker">' + (tpl.kind === 'oral' ? 'ORAL CARD TEMPLATE' : 'STUDIO MOTION TEMPLATE') + ' / ' + esc(tpl.category) + '</span>' +
        '<h2>' + esc(tpl.name) + ' <small style="font:700 13px var(--mono);color:var(--teal);vertical-align:middle">' + esc(tpl.enName) + '</small></h2>' +
        '<p class="dialog-lead">' + esc(tpl.kind === 'oral' ? tpl.when : tpl.summary) + '</p>' +
        visualHtml +
        '<div class="preview-bar"><span class="preview-tip">提示：键盘 ← / → 切换模板 · 切换外部风格栏可实时换肤</span></div>' +
        extraHtml +
        '<h3>可直接粘给 AI 的模板提示词</h3><div class="detail-prompt">' + esc(templatePrompt(tpl)) + '</div>' +
        '<div class="dialog-actions"><button class="btn btn-primary" data-action="copy-template" data-id="' + esc(tpl.id) + '">复制模板提示词</button>' +
        '<button class="btn btn-outline" data-action="fav" data-kind="template" data-id="' + esc(tpl.id) + '">' + (isFav('template', tpl.id) ? '♥ 已收藏' : '♡ 收藏模板') + '</button></div></div>';
    } else if (kind === 'motion') {
      var m = motionById[id]; if (!m) return;
      state.motionPaused = false;
      var specsHtml = (m.spec && m.spec.length)
        ? '<h3>精确动效规格（Motion Prompt · MIT）</h3><ul class="spec-list">' + m.spec.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'
        : '';
      body.innerHTML = '<div class="dialog-body"><span class="detail-kicker">LIVE MOTION / #' + esc(m.id) + ' · ' + esc(motionGroupLabel[m.group] || m.group) + '</span>' +
        '<h2>' + esc(m.name.zh) + ' <small style="font:700 14px var(--mono);color:var(--teal);vertical-align:middle">' + esc(m.name.en) + '</small></h2>' +
        '<p class="dialog-lead">' + esc(m.meaning) + '</p>' +
        '<div class="detail-motion-stage"><canvas id="detailMotionCanvas" data-pack="' + esc(m.pack) + '" data-cell="' + esc(m.cell) + '" data-force-play="1" width="' + esc(m.width) + '" height="' + esc(m.height) + '"></canvas></div>' +
        '<div class="preview-bar"><button class="btn btn-outline btn-xs" id="toggleMotionBtn" data-action="toggle-motion">⏸ 暂停演示</button><span class="preview-tip">提示：键盘 ← / → 切换动效</span></div>' +
        specsHtml +
        '<h3>可直接粘给 AI 的动效提示词</h3><div class="detail-prompt">' + esc(motionPrompt(m)) + '</div>' +
        '<div class="dialog-actions"><button class="btn btn-primary" data-action="copy-motion" data-id="' + esc(m.id) + '">复制动效提示词</button>' +
        '<button class="btn btn-outline" data-action="fav" data-kind="motion" data-id="' + esc(m.id) + '">' + (isFav('motion', m.id) ? '♥ 已收藏' : '♡ 收藏动效') + '</button></div></div>';
      var mc = document.getElementById('detailMotionCanvas');
      if (mc) {
        loadMotionPack(m.pack).then(function () {
          if (document.getElementById('detailMotionCanvas') === mc) {
            visibleCanvases.add(mc);
            drawMotionCanvas(mc, (performance.now() - motionStart) / 1000);
            ensureMotionLoop();
          }
        });
      }
    }
    if (!$('detailDialog').open) $('detailDialog').showModal();
  }
  function openFavorites() {
    state.dialogKind = null;
    state.dialogId = null;
    var fav = getFavItems(); var body = $('detailBody');
    var total = fav.styles.length + fav.templates.length + fav.assets.length + fav.motions.length;
    var html = '<div class="dialog-body"><span class="detail-kicker">MY FAVORITES</span><h2>我的收藏（' + total + '）</h2><p class="dialog-lead">收藏会保存在当前浏览器本地。点击“复制收藏给 AI”，就会把以下风格、模板、积木和标准动效打包成结构化提示词。</p>';
    if (!total) html += '<div class="empty">还没有收藏。先去风格库、口播模板、视觉积木或实时动效点几个 ♡ 吧。</div>';
    if (fav.styles.length) html += '<h3>风格（' + fav.styles.length + '）</h3><ul class="avoid-list">' + fav.styles.map(function (s) { return '<li><b>' + esc(s.name) + '</b> — ' + esc(s.tagline) + '</li>'; }).join('') + '</ul>';
    if (fav.templates.length) html += '<h3>口播与动效模板（' + fav.templates.length + '）</h3><ul class="avoid-list">' + fav.templates.map(function (t) { return '<li><b>' + esc(t.name) + '</b>（' + esc(t.enName) + '）</li>'; }).join('') + '</ul>';
    if (fav.assets.length) html += '<h3>视觉积木（' + fav.assets.length + '）</h3><ul class="avoid-list">' + fav.assets.map(function (a) { return '<li><b>' + esc(a.name) + '</b> — ' + esc(a.styleName) + '</li>'; }).join('') + '</ul>';
    if (fav.motions.length) html += '<h3>标准动效（' + fav.motions.length + '）</h3><ul class="avoid-list">' + fav.motions.map(function (m) { return '<li><b>' + esc(m.name.zh) + '</b>（' + esc(m.name.en) + '）— ' + esc(m.meaning) + '</li>'; }).join('') + '</ul>';
    html += '<div class="dialog-actions"><button class="btn btn-primary" id="favDialogCopyBtn">复制收藏给 AI</button><button class="btn btn-outline" id="favDialogClearBtn">清空收藏</button></div></div>';
    body.innerHTML = html;
    $('detailDialog').showModal();
    var copyBtn = $('favDialogCopyBtn'); if (copyBtn) copyBtn.onclick = function () { copyText(buildBundlePrompt(), '已复制收藏素材给 AI'); };
    var clearBtn = $('favDialogClearBtn'); if (clearBtn) clearBtn.onclick = function () { state.favs.clear(); saveFavs(); renderAll(); $('detailDialog').close(); toast('已清空收藏'); };
  }
  function renderAll() {
    var fav = getFavItems(); var total = fav.styles.length + fav.templates.length + fav.assets.length + fav.motions.length;
    $('favCount').textContent = total;
    renderStyleFamilies(); renderStyles();
    renderTemplateSkinBar(); renderTemplateFilters(); renderTemplates();
    renderAssetStyleChips(); renderAssets();
    renderMotionGroups(); renderMotions();
    renderSfxGroups(); renderSfx();
    renderPromptStyleSelect();
    if ($('promptPreview').textContent && $('promptPreview').textContent.indexOf('在左侧填写') === 0) { /* keep placeholder */ }
  }
  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('[data-panel]').forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-panel') === tab); });
    document.querySelectorAll('.nav-btn[data-tab]').forEach(function (b) {
      var active = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (tab === 'motions') { observeMotionCanvases(); }
    var panel = $('panel-' + tab); if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.addEventListener('click', function (ev) {
    var tabBtn = ev.target.closest('[data-tab]');
    if (tabBtn) { switchTab(tabBtn.getAttribute('data-tab')); return; }
    var action = ev.target.closest('[data-action]');
    if (action) {
      var kind = action.getAttribute('data-kind'), id = action.getAttribute('data-id'), act = action.getAttribute('data-action');
      if (act === 'fav') { toggleFav(kind, id); if ($('detailDialog').open) openDetail(kind, id); return; }
      if (act === 'replay') { replayPreview(); return; }
      if (act === 'toggle-motion') {
        state.motionPaused = !state.motionPaused;
        action.textContent = state.motionPaused ? '▶ 继续演示' : '⏸ 暂停演示';
        return;
      }
      if (act === 'copy-style') { var s = styleById[id]; if (s) copyText(stylePrompt(s), '已复制「' + s.name + '」风格提示词'); return; }
      if (act === 'copy-template') { var tp = tplById[id]; if (tp) copyText(templatePrompt(tp), '已复制「' + tp.name + '」模板提示词（含当前风格）'); return; }
      if (act === 'copy-asset') { var a = assetById[id]; if (a) copyText(assetPrompt(a), '已复制「' + a.name + '」积木提示词'); return; }
      if (act === 'copy-motion') { var m = motionById[id]; if (m) copyText(motionPrompt(m), '已复制「' + m.name.zh + '」动效提示词'); return; }
      if (act === 'copy-sfx') { var g = sfxGroupById[id]; if (g) copyText(sfxPrompt(g), '已复制「' + g.title + '」音效提示词'); return; }
      if (act === 'play-sfx') { playSfx(id); return; }
      if (act === 'copy-svg') { var sa = assetById[id]; if (sa && sa.previewSvg) copyText(sa.previewSvg, '已复制「' + sa.name + '」SVG 代码'); return; }
      if (act === 'open') { openDetail(kind, id); return; }
    }
    var openCard = ev.target.closest('[data-open-kind]');
    if (openCard) { openDetail(openCard.getAttribute('data-open-kind'), openCard.getAttribute('data-open-id')); return; }
    var fam = ev.target.closest('[data-family]'); if (fam) { state.styleFamily = fam.getAttribute('data-family'); renderStyles(); return; }
    var skinBtn = ev.target.closest('[data-skin]'); if (skinBtn) { state.templateSkin = skinBtn.getAttribute('data-skin'); renderTemplateSkinBar(); renderTemplates(); return; }
    var tfBtn = ev.target.closest('[data-tpl-filter]'); if (tfBtn) { state.templateFilter = tfBtn.getAttribute('data-tpl-filter'); renderTemplateFilters(); renderTemplates(); return; }
    var ast = ev.target.closest('[data-asset-style]'); if (ast) { state.assetStyle = ast.getAttribute('data-asset-style'); renderAssets(); return; }
    var acat = ev.target.closest('[data-asset-cat]'); if (acat) { state.assetCategory = acat.getAttribute('data-asset-cat'); renderAssets(); return; }
    var mg = ev.target.closest('[data-motion-group]'); if (mg) { state.motionGroup = mg.getAttribute('data-motion-group'); renderMotionGroups(); renderMotions(); return; }
    var sg = ev.target.closest('[data-sfx-group]'); if (sg) { state.sfxGroup = sg.getAttribute('data-sfx-group'); renderSfxGroups(); renderSfx(); return; }
    if (ev.target === $('detailDialog')) $('detailDialog').close();
  });
  $('detailDialog').addEventListener('close', function () {
    var mc = document.getElementById('detailMotionCanvas');
    if (mc) visibleCanvases.delete(mc);
  });
  document.addEventListener('keydown', function (ev) {
    var tag = ev.target && ev.target.tagName;
    var inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable);
    if (ev.key === 'Escape' && $('detailDialog').open) { $('detailDialog').close(); return; }
    if (ev.key === '/' && !inField && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !$('detailDialog').open) {
      ev.preventDefault();
      if (state.tab === 'prompts') switchTab('styles');
      var target = state.tab === 'assets' ? $('assetSearch')
        : state.tab === 'templates' ? $('templateSearch')
        : state.tab === 'motions' ? $('motionSearch')
        : state.tab === 'sfx' ? $('sfxSearch')
        : $('styleSearch');
      if (target) { target.focus(); target.select(); }
      return;
    }
    if ($('detailDialog').open && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && !inField) {
      ev.preventDefault();
      stepDialog(ev.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (ev.key === 'Enter') { var card = ev.target.closest && ev.target.closest('[data-open-kind]'); if (card && ev.target === card) openDetail(card.getAttribute('data-open-kind'), card.getAttribute('data-open-id')); }
  });
  $('dialogClose').onclick = function () { $('detailDialog').close(); };
  $('styleSearch').oninput = function () { state.styleQuery = this.value; renderStyles(); };
  $('assetSearch').oninput = function () { state.assetQuery = this.value; renderAssets(); };
  if ($('templateSearch')) $('templateSearch').oninput = function () { state.templateQuery = this.value; renderTemplates(); };
  if ($('templateFavToggle')) $('templateFavToggle').onclick = function () { state.templateFavOnly = !state.templateFavOnly; renderTemplates(); };
  if ($('motionSearch')) $('motionSearch').oninput = function () { state.motionQuery = this.value; renderMotions(); };
  if ($('sfxSearch')) $('sfxSearch').oninput = function () { state.sfxQuery = this.value; renderSfx(); };
  $('styleFavToggle').onclick = function () { state.styleFavOnly = !state.styleFavOnly; renderStyles(); };
  $('assetFavToggle').onclick = function () { state.assetFavOnly = !state.assetFavOnly; renderAssets(); };
  if ($('motionFavToggle')) $('motionFavToggle').onclick = function () { state.motionFavOnly = !state.motionFavOnly; renderMotions(); };
  $('favOpenBtn').onclick = openFavorites;
  $('copyBundleBtn').onclick = function () {
    var f = getFavItems();
    copyText(buildBundlePrompt(), f.styles.length + f.templates.length + f.assets.length + f.motions.length ? '已复制收藏素材给 AI' : '已复制参考库通用接入指令');
  };
  $('copySystemPromptBtn').onclick = function () { copyText(buildSystemPrompt(), '已复制长期 AI 指令'); };
  $('generatePromptBtn').onclick = generatePrompt;
  $('copyPromptBtn').onclick = function () { if (!state.lastPrompt) generatePrompt(); copyText(state.lastPrompt || $('promptPreview').textContent, '已复制当前提示词'); };
  $('clearPromptBtn').onclick = function () { state.lastPrompt = ''; $('promptPreview').textContent = '在左侧填写内容，然后点击「生成提示词」。'; };
  $('promptMode').onchange = function () { if (state.lastPrompt) generatePrompt(); };
  $('footerYear').textContent = '© ' + new Date().getFullYear() + ' 陆零伍动效工坊';
  $('navStyleCount').textContent = styles.length;
  if ($('navTemplateCount')) $('navTemplateCount').textContent = allTemplates.length;
  $('navAssetCount').textContent = assets.length;
  if ($('navMotionCount')) $('navMotionCount').textContent = motions.length;
  if ($('navSfxCount')) $('navSfxCount').textContent = sfxClips.length;
  if ($('metricStyles')) $('metricStyles').textContent = styles.length;
  if ($('metricTemplates')) $('metricTemplates').textContent = allTemplates.length;
  if ($('metricAssets')) $('metricAssets').textContent = assets.length;
  if ($('metricMotions')) $('metricMotions').textContent = motions.length;
  if ($('metricSfx')) $('metricSfx').textContent = sfxClips.length;
  if ($('metricTsx')) $('metricTsx').textContent = assets.filter(function (a) { return a.format === 'tsx'; }).length;
  renderAll();
  try {
    var initTab = new URLSearchParams(location.search).get('tab');
    if (initTab && document.getElementById('panel-' + initTab)) {
      state.tab = initTab;
      document.querySelectorAll('[data-panel]').forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-panel') === initTab); });
      document.querySelectorAll('.nav-btn[data-tab]').forEach(function (b) {
        var active = b.getAttribute('data-tab') === initTab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (initTab === 'motions') observeMotionCanvases();
    }
  } catch (e) {}
  try { if (new URLSearchParams(location.search).get('debug') === '1') { var dbg=[]; document.querySelectorAll('body *').forEach(function(el){var r=el.getBoundingClientRect(); if(r.right>window.innerWidth+1 && r.width>0) dbg.push({tag:el.tagName,cls:el.className&&String(el.className).slice(0,40),id:el.id||'',right:Math.round(r.right),w:Math.round(r.width)});}); document.body.setAttribute('data-debug',JSON.stringify({innerWidth:window.innerWidth,scrollWidth:document.documentElement.scrollWidth,offenders:dbg.slice(0,30)})); } } catch(e) {}
  try { var demoParams = new URLSearchParams(location.search); if (demoParams.get('demo') === '1') { $('promptMode').value = 'video'; $('promptTopic').value = '给新手讲清楚：AI 剪辑已经进化到什么程度了。'; $('promptImageDesc').value = '暖黑底、琥珀金、宋体编辑部、极细线框、底部方格进度条，整体克制高级。'; $('promptAudience').value = '新手创作者，口语、直接、有节奏'; $('promptDuration').value = '60'; $('promptStyle').value = 'custom-obsidian-amber-editorial'; generatePrompt(); } } catch (e) {}
})();
