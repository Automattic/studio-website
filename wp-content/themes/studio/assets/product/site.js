(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var images = new URL('img/', document.currentScript.src);

  /* ---------- Shared fragments ---------- */

  var STACK = ['chatgpt', 'claude', 'cursor', 'grok-build', 'mcp'];
  $$('[data-stack]').forEach(function (el) {
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = STACK.map(function (n) {
      return '<i><img src="' + new URL('i-' + n + '.png', images).href + '" alt=""></i>';
    }).join('');
  });

  // The logo marquee fades out where the "From Automattic" label ends.
  function sizeLabels() {
    $$('.made-by').forEach(function (el) {
      el.style.setProperty('--label-w', $('p', el).offsetWidth + 'px');
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeLabels);
  function openLinkedQuestion() {
    var question = document.getElementById(location.hash.slice(1));
    if (question && question.tagName === 'DETAILS') question.open = true;
  }
  openLinkedQuestion();
  window.addEventListener('hashchange', openLinkedQuestion);
  $$('header.nav a[href]').forEach(function (link) {
    if (link.pathname === location.pathname && link.origin === location.origin) link.setAttribute('aria-current', 'page');
  });

  /* ---------- Carousels ---------- */

  function arrowsFor(cards) { return $$('.arrows button', cards.parentNode); }
  function updateArrows(cards) {
    var max = cards.scrollWidth - cards.clientWidth - 2;
    arrowsFor(cards).forEach(function (b) {
      b.disabled = b.dataset.dir === '-1' ? cards.scrollLeft <= 2 : cards.scrollLeft >= max;
    });
  }
  $$('.cards').forEach(function (cards) {
    arrowsFor(cards).forEach(function (b) {
      b.addEventListener('click', function () {
        var card = $('.card', cards);
        var step = card.getBoundingClientRect().width + (parseFloat(getComputedStyle(cards).columnGap) || 0);
        cards.scrollBy({ left: step * Number(b.dataset.dir), behavior: 'smooth' });
      });
    });
    cards.addEventListener('scroll', function () { updateArrows(cards); }, { passive: true });
    cards.setAttribute('tabindex', '0');
    cards.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      cards.scrollBy({ left: ($('.card', cards).getBoundingClientRect().width + (parseFloat(getComputedStyle(cards).columnGap) || 0)) * d, behavior: 'smooth' });
    });
  });
  window.addEventListener('resize', function () { $$('.cards').forEach(updateArrows); sizeLabels(); });

  /* ---------- Download toggle ---------- */

  $$('[data-install]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.dataset.install;
      $$('[data-install]').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      $$('[data-install-pill]').forEach(function (p) { p.hidden = p.dataset.installPill !== mode; });
    });
  });

  /* ---------- Install commands ---------- */

  // The CLI installs with the standalone installer, which needs nothing else on the computer.
  // Code blocks show the command for both platforms. Copy buttons give the one for the visitor's own.
  var INSTALL_UNIX = 'curl -fsSL https://wordpress.studio/install.sh | bash';
  var INSTALL_WIN = 'irm https://wordpress.studio/install.ps1 | iex';
  var IS_WIN = /Win(dows|32|64)/i.test(((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '') + ' ' + navigator.userAgent);
  // A block that shows both installers is copied without the other platform's part.
  function forPlatform(text) {
    if (text.indexOf(INSTALL_UNIX) === -1 || text.indexOf(INSTALL_WIN) === -1) return text;
    var drop = IS_WIN ? INSTALL_UNIX : INSTALL_WIN;
    return text.split('\n\n').filter(function (part) { return part.indexOf(drop) === -1; }).join('\n\n');
  }

  /* ---------- Copy ---------- */

  /* The setup prompt, copied as written. One prompt for every agent: it installs the CLI, gives each agent its own
     connect command from the docs, and makes the first site with the CLI, because an agent only sees a newly added
     plugin or MCP server in its next session. */
  // Each agent's own command to install the WordPress Studio plugin, from the docs.
  var PLUGIN_INSTALLS = [
    '   - In Claude Code, run claude plugin marketplace add Automattic/studio-plugins, then claude plugin install wp-studio@studio.',
    '   - In Codex, run codex plugin marketplace add Automattic/studio-plugins, then codex plugin add wp-studio@studio.',
    '   - In Grok Build, run grok plugin install Automattic/studio-plugins@claude-directory --trust.',
    '   - In Google Antigravity, run agy plugin install https://github.com/Automattic/studio-plugins/tree/trunk/wp-studio.'
  ];
  var SETUP = [
    'Set up WordPress Studio on this machine.',
    '',
    '1. Install the WordPress Studio CLI. On macOS or Linux, run curl -fsSL https://wordpress.studio/install.sh | bash. In Windows PowerShell, run irm https://wordpress.studio/install.ps1 | iex. The studio command is found in a new terminal, so open a new shell before you use it.',
    '',
    '2. Connect WordPress Studio to this agent. Follow the one line that matches the agent you are.'
  ].concat(PLUGIN_INSTALLS, [
    '   - In Cursor, add a server named wordpress-studio to ~/.cursor/mcp.json, with the command studio and the argument mcp.',
    '   - In any other agent, add a local MCP server named wordpress-studio that runs studio mcp.',
    '   The plugins need Node.js 22 or later. If a plugin will not install, add the MCP server as in the last line.',
    '',
    '3. Create a local site called "My Site" and start it. Use the studio command for this, because the tools from step 2 only load in a new session. Run studio create --help and studio --help to check the options.',
    '',
    '4. Run studio status, then tell me the site URL and how to log in.',
    '',
    '5. Tell me to start a new session, so the WordPress Studio tools are loaded next time.',
    '',
    'Docs: https://wordpress.studio/docs/mcp-on-studio/'
  ]).join('\n');
  /* A WordPress Remix site's prompt: the site's page gives its title, page and bundle (remix.js). It works in WordPress
     Studio's own agent and in one with its plugin or MCP server; any other agent gets the plugin, which loads in its next
     session, or else the CLI, which works at once. The site is made with site_create when it takes a Blueprint, and
     otherwise with studio create. */
  function remixPrompt(site) {
    var slug = site.remixTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'remix';
    return [
      'Create a local WordPress site from "' + site.remixTitle + '" on WordPress Remix (' + site.remixPage + '), with WordPress Studio.',
      '',
      '1. If you are the agent in WordPress Studio, or WordPress Studio\'s tools (its plugin or MCP server) are connected to you, go to step 3.',
      '',
      '2. Connect WordPress Studio to this agent with its plugin. Follow the one line that matches the agent you are.'
    ].concat(PLUGIN_INSTALLS, [
      '   The plugin needs Node.js 22 or later, and its tools load in a new session. Once it is installed, tell me to start a new session and paste this prompt again, and stop here.',
      '   If there is no plugin for you (as in Cursor), or it will not install, install the WordPress Studio CLI instead. On macOS or Linux, run ' + INSTALL_UNIX + '. In Windows PowerShell, run ' + INSTALL_WIN + '. The studio command is found in a new terminal, so open a new shell, then go on to step 3.',
      '',
      '3. Create the site from its Blueprint. If your WordPress Studio site_create tool takes a Blueprint, use it with the name "' + site.remixTitle + '" and the Blueprint ' + site.remixBundle + '. Otherwise use the studio command, installing the CLI as in step 2 if it is missing: studio create --name "' + site.remixTitle + '" --path ~/Studio/' + slug + ' --blueprint "' + site.remixBundle + '" --skip-browser. If that folder is taken, add a number to its name.',
      '',
      '4. Tell me the site URL and how to log in.',
      '',
      '5. Ask me what I would like to change first. If you installed the CLI in step 2, offer to connect WordPress Studio\'s tools to you as well, so we can keep working on the site together: https://wordpress.studio/docs/mcp-on-studio/'
    ]).join('\n');
  }

  var PROMPTS = {
    remix: function (btn) { return remixPrompt(btn.dataset); },
    setup: function () { return SETUP; },
    cli: function () { return SETUP; },
    plugin: function () { return SETUP; }
  };

  var statusEl = document.getElementById('status');
  function fallbackCopy(text) {
    var focused = document.querySelector(':focus-visible');
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    // A 16px field keeps iPhone Safari at its current zoom during the fallback copy.
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (focused) focused.focus({ preventScroll: true });
    return ok;
  }
  function flash(btn, ok) {
    var use = btn.querySelector('use[href="#i-copy"], use[data-swapped]');
    var label = btn.querySelector('[data-label]');
    if (label && !btn.dataset.originalLabel) btn.dataset.originalLabel = label.textContent;
    if (ok && use) { use.setAttribute('href', '#i-check'); use.setAttribute('data-swapped', ''); }
    if (label) label.textContent = ok ? 'Copied' : 'Copy failed';
    statusEl.textContent = ok ? 'Copied' : 'Copy failed';
    clearTimeout(btn._t);
    btn._t = setTimeout(function () {
      if (use) {
        use.setAttribute('href', '#i-copy');
        use.removeAttribute('data-swapped');
      }
      if (label) label.textContent = btn.dataset.originalLabel;
      if (!btn.matches(':focus-visible')) btn.blur();
      statusEl.textContent = '';
    }, 1600);
  }
  function copy(text, btn) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { flash(btn, true); },
          function () { flash(btn, fallbackCopy(text)); }
        );
        return;
      }
    } catch (e) {}
    flash(btn, fallbackCopy(text));
  }

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () { copy(btn.dataset.copy, btn); });
  });
  $$('[data-copy-prompt]').forEach(function (btn) {
    btn.addEventListener('click', function () { copy(PROMPTS[btn.dataset.copyPrompt](btn), btn); });
  });
  $$('.code pre').forEach(function (pre) {
    pre.tabIndex = 0;
    pre.addEventListener('keydown', function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || pre.scrollWidth <= pre.clientWidth) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      pre.scrollBy({ left: event.key === 'ArrowLeft' ? -40 : 40 });
    });
  });
  $$('[data-copy-block]').forEach(function (btn) {
    btn.addEventListener('click', function () { var text = forPlatform($('pre', btn.parentNode).textContent);
      if (btn.dataset.copyBlock === 'commands') text = text.split('\n').filter(function (line) { return line.trim() && !line.trim().startsWith('#'); }).join('\n');
      copy(text, btn); });
  });
  $$('.cards').forEach(updateArrows);
  sizeLabels();
})();

/* Hero app window. The new tab menu opens the Design System tab, the way the app does.
   Everything goes through these few functions, so a scripted walkthrough can call them later. */
(function () {
  var app = document.querySelector('.app');
  if (!app) return;
  var newTab = app.querySelector('.app-newtab');
  var menu = app.querySelector('.app-menu');
  var url = app.querySelector('.app-url');
  var TITLES = { site: 'localhost:8881', ds: 'Design System' };

  function setMenu(open) {
    menu.hidden = !open;
    newTab.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function openTab(name) {
    app.dataset.tab = name;
    app.querySelectorAll('[data-app-tab]').forEach(function (tab) {
      var on = tab.dataset.appTab === name;
      if (on) tab.hidden = false;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    app.querySelectorAll('[data-app-view]').forEach(function (view) {
      view.hidden = view.dataset.appView !== name;
    });
    url.textContent = TITLES[name];
  }

  newTab.addEventListener('click', function () { setMenu(menu.hidden); });
  menu.addEventListener('click', function (e) {
    var item = e.target.closest('button');
    if (!item) return;
    setMenu(false);
    if (item.dataset.appOpen) openTab(item.dataset.appOpen);
  });
  app.addEventListener('click', function (e) {
    var tab = e.target.closest('[data-app-tab]');
    if (tab) openTab(tab.dataset.appTab);
  });
  document.addEventListener('click', function (e) {
    if (!menu.hidden && !e.target.closest('.app-newtab-wrap')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) { setMenu(false); newTab.focus(); }
  });

  /* Publish. The panel slides in from the right. Create preview runs for a moment, then settles on the published state. */
  var publishBtn = app.querySelector('.app-publish');
  var pub = app.querySelector('.app-pub');
  var pubGo = pub.querySelector('.app-pub-go');
  var pubTimer;
  var PUB_LABELS = { idle: 'Create preview', creating: 'Creating preview', done: 'Update\u2026' };
  var expires = new Date(Date.now() + 30 * 864e5);
  pub.querySelector('[data-pub-date]').textContent = expires.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  var destBtn = pub.querySelector('.app-pub-trigger');
  var destMenu = pub.querySelector('.app-pub-menu');
  /* The list shows where a site can go. Picking anything closes it and leaves WordPress.com chosen. */
  function setDestination(open) {
    destMenu.hidden = !open;
    destBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function setPublish(open) {
    if (open) { setMenu(false); pub.setAttribute('data-open', ''); pub.removeAttribute('inert'); }
    else { setDestination(false); pub.removeAttribute('data-open'); pub.setAttribute('inert', ''); }
    publishBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function setPublishState(state) {
    var creating = state === 'creating';
    pub.dataset.state = state;
    setDestination(false);
    pubGo.lastElementChild.textContent = PUB_LABELS[state];
    pubGo.firstElementChild.toggleAttribute('hidden', !creating);
    publishBtn.firstElementChild.toggleAttribute('hidden', !creating);
    pubGo.disabled = creating;
  }
  function createPreview() {
    if (pub.dataset.state !== 'idle') return;
    setPublish(true);
    setPublishState('creating');
    clearTimeout(pubTimer);
    pubTimer = setTimeout(function () { setPublishState('done'); }, 2200);
  }
  publishBtn.addEventListener('click', function () { setPublish(!pub.hasAttribute('data-open')); });
  pubGo.addEventListener('click', createPreview);
  destBtn.addEventListener('click', function () { setDestination(destMenu.hidden); });
  destMenu.addEventListener('click', function (e) {
    if (!e.target.closest('button')) return;
    setDestination(false);
    /* Only a keyboard pick hands focus back, so a mouse pick leaves no focus ring on the row. */
    if (e.detail === 0 && !playing) destBtn.focus();
  });
  document.addEventListener('click', function (e) {
    if (!destMenu.hidden && !e.target.closest('.app-pub-dest')) setDestination(false);
    if (pub.hasAttribute('data-open') && !e.target.closest('.app-pub, .app-publish')) setPublish(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !pub.hasAttribute('data-open')) return;
    if (!destMenu.hidden) { setDestination(false); destBtn.focus(); }
    else { setPublish(false); publishBtn.focus(); }
  });

  /* Annotate. Turn it on, click the preview to drop a marker, describe the change, and the note
     waits in the chat box. Markers remember the element they sit on, so they follow it when the window resizes. */
  var canvas = app.querySelector('.app-canvas');
  var layer = app.querySelector('.app-notes');
  var highlight = app.querySelector('.app-highlight');
  var editor = app.querySelector('.app-note');
  var field = editor.querySelector('textarea');
  var addBtn = editor.querySelector('.app-note-add');
  var annotateBtn = app.querySelector('.app-annotate');
  var tools = app.querySelector('.app-tools');
  var chip = app.querySelector('.app-chip');
  var thread = app.querySelector('.app-thread');
  /* The header's fade shows only while part of the thread sits under it. */
  function shade() { thread.parentNode.classList.toggle('scrolled', thread.scrollTop > 1); }
  thread.addEventListener('scroll', shade);
  var notes = [];
  var open = null;
  var playing = false;

  function saved() { return notes.filter(function (n) { return n.saved; }); }
  function activeView() { return app.querySelector('[data-app-view="' + app.dataset.tab + '"]'); }

  function box(el) {
    var c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { left: r.left - c.left, top: r.top - c.top, width: r.width, height: r.height };
  }

  function showHighlight(target) {
    if (!target || !target.hasAttribute('data-note-target')) { highlight.hidden = true; return; }
    var b = box(target);
    highlight.style.left = b.left + 'px'; highlight.style.top = b.top + 'px';
    highlight.style.width = b.width + 'px'; highlight.style.height = b.height + 'px';
    highlight.hidden = false;
  }

  /* The note hangs off the marker's corner, and flips to the other side when it would run out of room. */
  function placeEditor() {
    if (!open) return;
    var EDGE = 8, CORNER = 8;
    var cw = canvas.clientWidth, ch = canvas.clientHeight, w = editor.offsetWidth, h = editor.offsetHeight;
    var want = open.x + CORNER + w <= cw - EDGE ? open.x + CORNER : open.x - CORNER - w;
    var left = Math.max(EDGE, Math.min(want, cw - w - EDGE));
    var off = left === want ? CORNER : 22;
    var below = ch - EDGE - open.y - off, above = open.y - off - EDGE;
    var top = h <= below || (h > above && below >= above) ? open.y + off : open.y - off - h;
    editor.style.left = left + 'px'; editor.style.top = top + 'px';
  }

  function layout() {
    notes.forEach(function (n) {
      n.el.hidden = n.view !== app.dataset.tab;
      var b = box(n.target);
      /* Whole pixels, so the marker and its plus stay sharp. */
      n.x = Math.round(b.left + n.fx * b.width); n.y = Math.round(b.top + n.fy * b.height);
      n.el.style.left = n.x + 'px'; n.el.style.top = n.y + 'px';
    });
    if (open) { showHighlight(open.target); placeEditor(); }
    settle();
  }

  function grow() {
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
    addBtn.disabled = !field.value.trim();
    placeEditor();
  }

  function updateChip() {
    var count = saved().length;
    chip.hidden = !count;
    chip.querySelector('span').textContent = count + (count === 1 ? ' annotation' : ' annotations');
    settle();
  }

  function number() {
    saved().forEach(function (n, i) {
      n.el.querySelector('.number').textContent = i + 1;
      n.el.setAttribute('aria-label', 'Annotation ' + (i + 1));
    });
  }

  function remove(note) {
    notes.splice(notes.indexOf(note), 1);
    note.el.classList.remove('enter', 'confirm');
    note.el.classList.add('leave');
    setTimeout(function () { note.el.remove(); }, 200);
  }

  function closeEditor() {
    if (!open) return;
    if (!open.saved) remove(open);
    open = null;
    editor.hidden = true;
    highlight.hidden = true;
  }

  function openEditor(note) {
    open = note;
    field.value = note.text;
    editor.hidden = false;
    showHighlight(note.target);
    grow();
    if (!playing) field.focus({ preventScroll: true });
  }

  function addNote(target, fx, fy) {
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'app-marker enter';
    el.dataset.pending = 'true';
    el.setAttribute('aria-label', 'New annotation');
    el.innerHTML = '<span class="plus"><svg aria-hidden="true"><use href="#ai-plus"/></svg></span><span class="number"></span>';
    layer.insertBefore(el, editor);
    var note = { el: el, target: target, view: app.dataset.tab, fx: fx, fy: fy, text: '', saved: false, label: target.getAttribute('data-note-target') || '' };
    el.addEventListener('click', function (e) { e.stopPropagation(); if (open !== note) { closeEditor(); openEditor(note); } });
    notes.push(note);
    layout();
    openEditor(note);
    return note;
  }

  function saveNote() {
    if (!open || !field.value.trim()) return;
    var note = open, isNew = !note.saved;
    note.text = field.value.trim();
    note.saved = true;
    open = null;
    editor.hidden = true;
    highlight.hidden = true;
    number();
    note.el.dataset.pending = 'false';
    if (isNew) { note.el.classList.remove('enter'); void note.el.offsetWidth; note.el.classList.add('confirm'); }
    updateChip();
  }

  function setAnnotate(on) {
    app.toggleAttribute('data-annotate', on);
    annotateBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    annotateBtn.setAttribute('aria-label', on ? 'Stop annotating' : 'Annotate');
    tools.toggleAttribute('data-visible', on);
    tools.inert = !on;
    tools.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (!on) closeEditor();
  }

  function discard() {
    closeEditor();
    notes.slice().forEach(remove);
    updateChip();
    setAnnotate(false);
  }

  annotateBtn.addEventListener('click', function () { setAnnotate(!app.hasAttribute('data-annotate')); });
  /* The chip's x drops the waiting notes but leaves annotate mode as it is. */
  chip.querySelector('.app-chip-x').addEventListener('click', function () {
    closeEditor();
    notes.slice().forEach(remove);
    updateChip();
  });
  tools.addEventListener('click', function (e) {
    var tool = e.target.closest('[data-app-tool]');
    if (!tool) return;
    if (tool.dataset.appTool === 'discard') { discard(); return; }
    tools.querySelectorAll('[aria-pressed]').forEach(function (b) { b.setAttribute('aria-pressed', b === tool ? 'true' : 'false'); });
  });

  canvas.addEventListener('click', function (e) {
    if (!app.hasAttribute('data-annotate') || !e.target.closest('.app-view')) return;
    if (open && field.value.trim()) {
      /* The app asks you to finish or delete the open note before starting another. */
      editor.classList.remove('shake'); void editor.offsetWidth; editor.classList.add('shake');
      field.focus({ preventScroll: true });
      return;
    }
    closeEditor();
    var target = e.target.closest('[data-note-target]') || activeView();
    var r = target.getBoundingClientRect();
    addNote(target, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  canvas.addEventListener('mousemove', function (e) {
    if (!app.hasAttribute('data-annotate') || open) return;
    showHighlight(e.target.closest ? e.target.closest('[data-note-target]') : null);
  });
  canvas.addEventListener('mouseleave', function () { if (!open) highlight.hidden = true; });

  field.addEventListener('input', grow);
  field.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); saveNote(); }
  });
  addBtn.addEventListener('click', saveNote);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !menu.hidden || !app.hasAttribute('data-annotate')) return;
    if (open) { closeEditor(); annotateBtn.focus({ preventScroll: true }); }
    else setAnnotate(false);
  });
  if (window.ResizeObserver) new ResizeObserver(layout).observe(canvas);
  layout();

  var openTabOnly = openTab;
  openTab = function (name) { closeEditor(); openTabOnly(name); layout(); };

  /* Sending. The notes go to the chat as a message, the agent works through a few steps where you can
     see them, the list folds away and the reply writes itself in. Nothing here talks to a real agent. */
  var sendBtn = app.querySelector('.app-send');
  var threadStart = thread.innerHTML;
  var timers = [];
  var busy = false;
  /* A note on the site changes a template. A note on the Design System changes the theme. */
  var STEPS = {
    site: [
      ['search', 'Search Start a project'],
      ['file', 'Read lather/templates/front-page.html'],
      ['pencil', 'Edit lather/templates/front-page.html'],
      ['terminal', 'Run terminal command'],
      ['refresh', 'Refresh preview']
    ],
    ds: [
      ['search', 'Search primary|--wp--preset--color'],
      ['pencil', 'Edit lather/theme.json'],
      ['pencil', 'Edit lather/DESIGN.md'],
      ['terminal', 'Run terminal command'],
      ['refresh', 'Refresh preview']
    ]
  };
  /* The pace of the working step. Each line gets time to be read, and the heading counts real seconds. */
  var STEP_LEAD = 700, STEP_GAP = 900, STEP_REST = 1000;
  var DS_LINK = '<button class="app-link" type="button" data-app-open="ds"><svg aria-hidden="true"><use href="#ai-ds"/></svg>Design System</button>';

  /* A timed step waits while the demo is paused, so the agent's reply holds still too. */
  function later(fn, ms) { timers.push(setTimeout(function check() { if (paused) timers.push(setTimeout(check, 100)); else fn(); }, ms)); }
  function icon(name) { return '<svg aria-hidden="true"><use href="#ai-' + name + '"/></svg>'; }
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function esc(text) { var d = document.createElement('div'); d.textContent = text; return d.innerHTML; }
  /* A new message moves up to the top of the thread and keeps room under it, so the reply is read
     up there and not down against the chat box. The message and its reply share a box that is as tall
     as the thread, so nothing shifts while the steps open and fold away inside it. */
  var LEAD = 28;
  var exchange = null;
  function room() {
    if (!exchange || exchange.parentNode !== thread) return;
    var foot = parseFloat(getComputedStyle(thread).paddingBottom) || 0;
    exchange.style.minHeight = Math.max(0, thread.clientHeight - LEAD - foot) + 'px';
  }
  function post(message) {
    thread.querySelectorAll('.app-actions').forEach(function (a) { a.hidden = true; });
    if (exchange) exchange.style.minHeight = '';
    exchange = el('<div class="app-exchange"></div>');
    exchange.appendChild(message);
    thread.appendChild(exchange);
    follow();
  }
  function follow() {
    room();
    if (thread.scrollTo) thread.scrollTo({ top: thread.scrollHeight, behavior: 'smooth' });
    else thread.scrollTop = thread.scrollHeight;
  }
  /* The same, without the glide, for when the thread changes height. */
  function settle() {
    room();
    thread.scrollTop = thread.scrollHeight;
  }

  /* The reply names what changed when the notes came from the demo, and stays general when you wrote your own. */
  function replyFor(sent) {
    var done = sent.filter(function (n) { return n.demo; }).map(function (n) { return n.demo.did; });
    if (done.length === 1) return ['Done. ' + done[0] + '.'];
    if (done.length > 1) return ['Done. ' + done[0] + ' and ' + done[1].charAt(0).toLowerCase() + done[1].slice(1) + '.'];
    var general = 'Done. I made the ' + (sent.length > 1 ? 'changes' : 'change') + ' you pointed at';
    return onDesignSystem(sent) ? [general + ' and updated the ', DS_LINK, '.'] : [general + '.'];
  }
  function onDesignSystem(sent) { return sent.some(function (n) { return n.view === 'ds'; }); }

  function writeReply(turn, parts) {
    var reply = el('<div class="app-reply"><p class="app-agent"></p></div>');
    turn.appendChild(reply);
    var p = reply.firstChild;
    var queue = [];
    parts.forEach(function (part) {
      if (part.charAt(0) === '<') queue.push(el(part));
      else part.split(/(\s+)/).forEach(function (w) { if (w) queue.push(document.createTextNode(w)); });
    });
    var i = 0;
    (function next() {
      if (i < queue.length) {
        p.appendChild(queue[i++]);
        follow();
        later(next, 20);
        return;
      }
      reply.appendChild(el('<div class="app-actions in">' + icon('copy').replace('<svg', '<svg class="s18"') + icon('undo').replace('<svg', '<svg class="s18"') + icon('branch').replace('<svg', '<svg class="s18"') + '</div>'));
      follow();
      busy = false;
    })();
  }

  function send() {
    var sent = saved();
    if (busy || !sent.length) return;
    busy = true;
    closeEditor();
    var ref = sent.length > 1 ? sent.length + ' annotations' : (sent[0].label || '1 annotation');
    var body = sent.length > 1 ? sent.map(function (n, i) { return (i + 1) + '. ' + esc(n.text); }).join('<br>') : esc(sent[0].text);
    notes.slice().forEach(remove);
    updateChip();
    setAnnotate(false);
    post(el('<div class="app-user next noted"><span class="app-ref">' + icon('annotate') + esc(ref) + '</span><p>' + body + '</p></div>'));

    /* A demo note that changes the page carries its own edit, which runs when the agent's work is done. */
    var edits = sent.filter(function (n) { return n.demo && n.demo.run; }).map(function (n) { return n.demo.run; });
    work(STEPS[onDesignSystem(sent) ? 'ds' : 'site'], replyFor(sent), edits.length ? function () { edits.forEach(function (run) { run(); }); } : undefined);
  }

  /* The agent's side of an exchange. The steps appear one by one under a running count, the list folds
     away and the reply writes itself in. An effect, if there is one, lands when the preview refreshes. */
  function work(steps, parts, effect) {
    var turn = el('<div class="app-turn"><div class="app-trace open"><div class="app-worked running"><span>Working</span>' + icon('chev-right').replace('<svg', '<svg class="s13"') + '</div><div class="app-steps"><div><ul></ul></div></div></div></div>');
    var trace = turn.firstChild, heading = trace.firstChild, list = turn.querySelector('ul');
    later(function () { (exchange && exchange.parentNode === thread ? exchange : thread).appendChild(turn); follow(); }, 250);
    steps.forEach(function (step, i) {
      later(function () {
        list.appendChild(el('<li>' + icon(step[0]) + '<span>' + esc(step[1]) + '</span></li>'));
        follow();
        if (step[0] === 'refresh' && effect) effect();
      }, STEP_LEAD + i * STEP_GAP);
    });
    var end = STEP_LEAD + (steps.length - 1) * STEP_GAP + STEP_REST;
    var seconds = Math.floor((end - 250) / 1000);
    for (var tick = 1; tick <= seconds; tick++) {
      (function (n) {
        later(function () { heading.firstChild.textContent = 'Working for ' + n + 's'; }, 250 + n * 1000);
      })(tick);
    }
    later(function () {
      heading.classList.remove('running');
      heading.firstChild.textContent = 'Worked for ' + seconds + 's';
      trace.classList.remove('open');
    }, end);
    later(function () { writeReply(turn, parts); }, end + 220);
  }

  /* Typed prompts. The chat box is not a real field, so a prompt is written into it and sent from there. */
  var placeholder = app.querySelector('.app-placeholder');
  var idleText = placeholder.textContent;
  var draft = null;
  function darkenText() {
    var swatch = app.querySelector('.app-ds-swatch.text');
    swatch.style.backgroundColor = site.ds.deep;
    swatch.querySelector('p').textContent = site.ds.deep;
    app.querySelector('.app-ds').style.color = site.ds.deep;
  }
  var PROMPTS = {
    site: {
      text: 'Add a page for our pricing',
      steps: [['file', 'Read lather/templates/page.html'], ['terminal', 'Run terminal command'], ['pencil', 'Edit lather/parts/header.html'], ['refresh', 'Refresh preview']],
      reply: ['Done. Pricing is a new page with three packages, and it is in the menu.']
    },
    ds: {
      text: 'Check the text contrast',
      steps: [['search', 'Search text|--wp--preset--color'], ['terminal', 'Run terminal command'], ['pencil', 'Edit lather/theme.json'], ['pencil', 'Edit lather/DESIGN.md'], ['refresh', 'Refresh preview']],
      reply: ['Text on the background was 7.4 to 1. I deepened the violet to #2B1A7A, so it is 12 to 1 now.'],
      run: darkenText
    }
  };
  function setDraft(prompt, shown) {
    draft = prompt;
    placeholder.textContent = prompt ? prompt.text.slice(0, shown === undefined ? prompt.text.length : shown) : idleText;
    placeholder.classList.toggle('typed', !!prompt);
    settle();
  }
  function ask(prompt) {
    if (busy) return;
    busy = true;
    setDraft(null);
    post(el('<div class="app-user next"><p>' + esc(prompt.text) + '</p></div>'));
    work(prompt.steps, prompt.reply, prompt.run);
  }
  sendBtn.addEventListener('click', function () { if (draft) ask(draft); else send(); });
  thread.addEventListener('click', function (e) {
    var link = e.target.closest('[data-app-open]');
    if (link) openTab(link.dataset.appOpen);
  });

  /* The demo notes sit on the site itself. The preview is blank for now, so the reply is where the change shows. */
  var DEMO = [];

  /* Each site also has a tab title, written the way a browser tab shows a page: the page, then the site.
     The demo has three sites and shows one. Each brings its own name, messages, notes and Design System values,
     and applySite puts them into the window. A note that changes the page carries its own edit in run. */
  /* A note that points at an element finds its place when it is needed, so it stays on the element at any window size. */
  function atEl(note, sel) {
    Object.defineProperty(note, 'at', { get: function () {
      var v = app.querySelector('[data-app-view="site"]').getBoundingClientRect(), r = app.querySelector(sel).getBoundingClientRect();
      return [(r.left + r.width / 2 - v.left) / v.width, (r.top + r.height / 2 - v.top) / v.height];
    } });
    return note;
  }
  var SITES = [
    { key: 'mg', name: 'Otis & Mae', tab: 'Home · Otis & Mae', task: 'Build the studio site',
      ask: 'Build a site for my design studio, Otis & Mae. Bold and simple, with our work and services.',
      done: 'Done. Otis & Mae has a home page with your work and services, plus About and Journal sections. Point at anything you want changed.',
      ask2: 'Love it. Can the tagline say who we design for?',
      done2: 'Done. The tagline now reads Brand and web design for small teams.',
      search: 'Search Start a project',
      prompt: { text: 'Add a page for our pricing', reply: ['Done. Pricing is a new page with three packages, and it is in the menu.'] },
      demo: [
        { at: [0.925, 0.655], label: 'Link', text: 'Make this link say Get a quote', did: 'The link now says Get a quote',
          run: function () { app.querySelector('.mg-book').textContent = 'Get a quote'; } },
        { at: [0.27, 0.46], label: 'Heading', text: 'Keep this heading to one line', did: 'The heading fits on one line',
          run: function () { app.querySelector('.mg-tag').style.maxWidth = '96cqw'; } }
      ],
      ds: { note: 'Fraunces, with Anton for titles', primary: '#1F1213', background: '#DFADA9', text: '#4D3033', surface: '#523C3F', deep: '#2B1B1D',
        reply: 'Text on the background was 6.0 to 1. I deepened it to #2B1B1D, so it is 8.5 to 1 now.' } },
    /* Lente is the WordPress.com theme of that name. The site is drawn in its look, as real text over two photographs. */
    { key: 'lt', name: 'Lente Magazine', tab: 'Home · Lente Magazine', task: 'Build the magazine site',
      ask: 'Build a site for our photography magazine, Lente. Big images, with the new issue and its contributors up front.',
      done: 'Done. Lente Magazine has a home page with Issue 2 and its contributors up front. Point at anything you want changed.',
      ask2: 'Love it. Can the home page say which issue this is?',
      done2: 'Done. It now reads Issue 2 under the title.',
      search: 'Search and more',
      prompt: { text: 'Add this issue’s stories under the first screen', reply: ['Done. Five stories from Issue 2 now sit under the first screen.'] },
      /* The stories section is not there at first. The request in words adds it, and the preview scrolls down to show it. */
      scroll: true,
      demo: [
        /* The first note is left on the title at the top of the list, so the note that opens under it stays clear of the tools at the bottom. It asks for a change you can see at a glance. */
        atEl({ label: 'Site title', text: 'Add more space between these lines', did: 'The lines have more space between them',
          run: function () { app.querySelector('.lt-list').classList.add('airy'); } }, '.lt-title'),
        atEl({ label: 'Text', text: 'Make this say Issue 2, Spring', did: 'It now says Issue 2, Spring',
          run: function () { app.querySelector('.lt-issue-line').textContent = 'Issue 2, Spring'; } }, '.lt-issue-line')
      ],
      ds: { note: 'A monospaced face with a clean sans', primary: '#FFFFFF', background: '#0C0C0C', text: '#8C8C8C', surface: '#1B3B4B', deep: '#9A9A9A',
        reply: 'Text on the background was 5.8 to 1. I lightened the grey to #9A9A9A, so it is 7.0 to 1 now.' } },
    { key: 'oc', name: 'Open Channel', tab: 'Home · Open Channel', task: 'Build the podcast site',
      ask: 'Build a site for our interview podcast, Open Channel. Bright and friendly, with the trailer and where to listen.',
      done: 'Done. Open Channel has a home page with your trailer, both hosts and links to listen. Point at anything you want changed.',
      ask2: 'Love it. Can it name the two of us under the title?',
      done2: 'Done. It now reads With Mara Sen & Jules Ellis under the title.',
      search: 'Search Pitch a guest',
      prompt: { text: 'Add a page for past episodes', reply: ['Done. Episodes is a new page with your latest three, and it is in the menu.'] },
      demo: [
        { at: [0.631, 0.766], label: 'Link', text: 'Make this link say Suggest a guest', did: 'The link now says Suggest a guest',
          run: function () { app.querySelector('.oc-pitch').textContent = 'Suggest a guest'; } },
        { at: [0.138, 0.146], label: 'Text', text: 'Make this line bigger', did: 'The line above the title is bigger',
          run: function () { app.querySelector('.oc-kicker').style.fontSize = '2.3cqw'; } }
      ],
      ds: { note: 'DM Sans', primary: '#FFEB8C', background: '#205BC8', text: '#FFEB8C', surface: '#0A2FA8', deep: '#FFF6C9',
        reply: 'Text on the background was 5.2 to 1. I lightened the yellow to #FFF6C9, so it is 5.7 to 1 now.' } },
    { key: 'lw', name: 'Tidewalk', tab: 'Home · Tidewalk', task: 'Build the walking trips site',
      ask: 'Build a site for my walking trips company, Tidewalk. Calm and airy, with our trips and guides.',
      done: 'Done. Tidewalk has a home page with your trips and guides, plus Journal and About sections. Point at anything you want changed.',
      ask2: 'Love it. Can the headline say where we walk?',
      done2: 'Done. The headline now reads Guided walks along the quiet coast.',
      search: 'Search Plan a trip',
      prompt: { text: 'Add a page for trip dates', reply: ['Done. Dates is a new page with this season\'s departures, and it is in the menu.'] },
      demo: [
        { at: [0.5, 0.796], label: 'Button', text: 'Make this button say Book a walk', did: 'The button now says Book a walk',
          run: function () { app.querySelector('.lw-cta').textContent = 'Book a walk'; } },
        { at: [0.42, 0.55], label: 'Heading', text: 'Make this heading a little smaller', did: 'The heading is a little smaller',
          run: function () { app.querySelector('.lw-title').style.fontSize = '5.1cqw'; } }
      ],
      ds: { note: 'Inter', primary: '#16120F', background: '#FFFFFF', text: '#85807B', surface: '#374C57', deep: '#5C5853',
        reply: 'Text on the background was 3.9 to 1. I deepened the grey to #5C5853, so it is 7.1 to 1 now.' } }
  ];
  /* THE SWITCH: which site the hero shows is the data-site value on the app window in index.html.
     "lt" is Lente Magazine, drawn in the look of the Lente theme. "mg" is Otis & Mae, the design studio. "oc" is Open Channel, the podcast. "lw" is Tidewalk, the walking trips company.
     Change that one word to swap them. */
  var siteIx = Math.max(0, SITES.map(function (s) { return s.key; }).indexOf(app.dataset.site)), site = SITES[siteIx];
  var ltEl = app.querySelector('.app-view > .lt'), ltStart = ltEl ? ltEl.innerHTML : '';
  function applySite() {
    site = SITES[siteIx];
    app.dataset.site = site.key;
    /* The drawn site goes back to how it started, at the top, and the browsers beside the terminals get a copy of it. */
    if (ltEl) {
      ltEl.innerHTML = ltStart; ltEl.removeAttribute('data-scrolled'); ltEl.removeAttribute('data-built');
      document.querySelectorAll('.cli-site').forEach(function (pane) { pane.innerHTML = site.key === 'lt' ? '<div class="lt">' + ltStart.replace(/ data-note-target="[^"]*"/g, '') + '</div>' : ''; });
    }
    app.querySelectorAll('[data-s]').forEach(function (node) { node.textContent = site[node.dataset.s]; });
    /* The CLI view tells the same site's story. */
    document.querySelectorAll('.cli [data-s]').forEach(function (node) { node.textContent = site[node.dataset.s]; });
    idleText = 'Work with ' + site.name;
    DEMO.length = 0; site.demo.forEach(function (d) { DEMO.push(d); });
    STEPS.site[0][1] = site.search;
    PROMPTS.site.text = site.prompt.text; PROMPTS.site.reply = site.prompt.reply;
    PROMPTS.ds.reply = [site.ds.reply];
    app.querySelector('.app-ds-note').textContent = site.ds.note;
    ['primary', 'background', 'text', 'surface'].forEach(function (k) { app.querySelector('.app-ds-swatch.' + k + ' p').textContent = site.ds[k]; });
    /* Whatever the last loop changed on either page goes back to how it started. */
    app.querySelector('.mg-book').textContent = 'Start a project';
    app.querySelector('.mg-tag').style.maxWidth = '';
    app.querySelector('.oc-pitch').textContent = 'Pitch a guest';
    app.querySelector('.oc-kicker').style.fontSize = '';
    app.querySelector('.lw-cta').textContent = 'Plan a trip';
    app.querySelector('.lw-title').style.fontSize = '';
  }
  /* Adding ?site=mg, ?site=lt, ?site=oc or ?site=lw to the address overrides the switch, for a quick look at another one. */
  var asked = /[?&]site=(mg|lt|oc|lw)\b/.exec(location.search);
  if (asked) siteIx = SITES.map(function (s) { return s.key; }).indexOf(asked[1]);
  applySite();
  placeholder.textContent = idleText;

  /* Back to the start: the first thread, the site tab, nothing open. */
  function reset() {
    timers.forEach(clearTimeout); timers = []; busy = false;
    thread.innerHTML = threadStart;
    applySite();
    exchange = null;
    setDraft(null);
    var textSwatch = app.querySelector('.app-ds-swatch.text');
    textSwatch.style.backgroundColor = '';
    app.querySelector('.app-ds').style.color = '';
    discard();
    setMenu(false);
    clearTimeout(pubTimer); setPublishState('idle'); setPublish(false);
    openTab('site');
    app.querySelector('[data-app-tab="ds"]').hidden = true;
  }

  /* Play-through. A pretend pointer moves to each control and presses it, so what plays is the same
     UI the window is made of. It starts by itself and loops. */
  var cursor = el('<div class="app-cursor" aria-hidden="true"><i></i><svg viewBox="0 0 24 24"><path d="M3.56 3.89Q3 2.5 4.4 3.04L19.95 9.01Q22 9.8 19.96 10.63L15.38 12.5Q13.9 13.1 13.31 14.59L11.4 19.45Q10.6 21.5 9.78 19.46Z"/></svg></div>');
  app.appendChild(cursor);
  var playRun = 0;
  var columns = [].slice.call(app.querySelectorAll('.app-side, .app-chat, .app-preview'));
  var firstRound = true;
  var paused = false;
  var hovered = null;
  function hover(target) {
    if (hovered) hovered.classList.remove('is-hover');
    hovered = target;
    if (target) target.classList.add('is-hover');
  }
  /* Pause holds the script at its next step. Anything already moving on screen finishes first. */
  function setPaused(on) { paused = on; }
  /* Kept for when a play and pause control comes back: held stops the script at its next step, and byHand plays it even when motion is turned down. */
  var byHand = false, held = false;
  function stopPlay() {
    playRun++;
    playing = false;
    paused = false;
    held = false;
    hover(null);
    app.removeAttribute('data-playing');
    app.removeAttribute('data-rewind');
    columns.forEach(function (c) { c.removeAttribute('inert'); });
    cursor.removeAttribute('data-on');
  }
  function play() {
    stopPlay();
    reset();
    if (!canvas.offsetParent) return;
    var run = ++playRun;
    var at = null;
    playing = true;
    app.setAttribute('data-playing', '');
    /* The keyboard is kept out too, so focus never lands on a control the script is about to press. */
    columns.forEach(function (c) { c.setAttribute('inert', ''); });

    function wait(ms) {
      return new Promise(function (resolve, reject) {
        setTimeout(function check() {
          if (run !== playRun) reject(new Error('stopped'));
          else if (paused) setTimeout(check, 100);
          else resolve();
        }, ms);
      });
    }
    function point(target, fx, fy) {
      var a = app.getBoundingClientRect(), r = target.getBoundingClientRect();
      return { x: r.left - a.left + r.width * (fx === undefined ? 0.5 : fx), y: r.top - a.top + r.height * (fy === undefined ? 0.5 : fy) };
    }
    function put(p, ms) {
      cursor.style.setProperty('--cursor-ms', ms + 'ms');
      cursor.style.translate = (p.x - 3) + 'px ' + (p.y - 2.5) + 'px';
      at = p;
    }
    /* Longer trips take longer, within limits, so the pointer never crawls or teleports. */
    function move(target, fx, fy) {
      var p = point(target, fx, fy);
      var ms = Math.round(Math.min(900, Math.max(380, Math.hypot(p.x - at.x, p.y - at.y) * 1.1 + 260)));
      put(p, ms);
      return wait(ms + 140);
    }
    function press() {
      cursor.classList.remove('press'); void cursor.offsetWidth; cursor.classList.add('press');
      return wait(150);
    }
    /* The pointer is only drawn while it has somewhere to go. It fades out for typing, working and waiting. */
    function show() { cursor.setAttribute('data-on', ''); return wait(200); }
    function hide() { cursor.removeAttribute('data-on'); }
    async function click(target, after) {
      await move(target);
      await press();
      target.click();
      await wait(after === undefined ? 300 : after);
    }
    /* Typing starts by itself. The pointer never travels to a text box. */
    async function prompt(which) {
      hide();
      for (var n = 1; n <= which.text.length; n++) {
        setDraft(which, n);
        await wait(38);
      }
      /* Sent as if Enter was pressed, so the pointer stays away. */
      await wait(450);
      sendBtn.click();
      while (busy) await wait(100);
    }
    async function pick(target, linger) {
      await move(target);
      hover(target);
      await wait(linger);
    }

    async function once() {
      var view = activeView();
      var demo = DEMO[0];
      put(point(canvas, 0.6, 0.28), 0);
      void cursor.offsetWidth;
      /* The first round waits a little longer, so the window is seen at rest before anything moves. */
      await wait(firstRound ? 1800 : 700);
      firstRound = false;
      await show();
      await wait(300);

      /* Point at something on the site and describe the change. */
      await click(annotateBtn, 500);
      await move(view, demo.at[0], demo.at[1]);
      await press();
      var note = addNote(view, demo.at[0], demo.at[1]);
      note.demo = demo;
      note.label = demo.label;
      await wait(300);
      hide();
      await wait(250);
      for (var i = 1; i <= demo.text.length; i++) {
        field.value = demo.text.slice(0, i);
        grow();
        await wait(34);
      }
      await wait(450);

      /* The note goes off as if Enter was pressed, so the pointer stays away and the chat box never has to hold it. Then watch the agent work. */
      addBtn.click();
      send();
      while (busy) await wait(100);
      await wait(900);

      /* Let the offscreen story photos load while the agent works on the request. */
      if (site.scroll && ltEl) ltEl.setAttribute('data-built', '');
      await prompt(PROMPTS.site);
      /* When the request adds something under the first screen, the new section appears and the preview scrolls down to show it. */
      if (site.scroll && ltEl) {
        await wait(350);
        ltEl.setAttribute('data-scrolled', '');
        await wait(2800);
      }
      await wait(900);

      /* Open the Design System in a new tab. */
      await show();
      await click(newTab, 250);
      var dsItem = menu.querySelector('[data-app-open="ds"]');
      await pick(dsItem, 300);
      await press();
      hover(null);
      dsItem.click();
      await wait(250);
      hide();
      await wait(1100);

      /* Ask about the design itself, and watch the text colour deepen. */
      await prompt(PROMPTS.ds);
      await wait(1200);

      /* Back to the site, then publish a preview. The destination list opens for a moment to show where else it could go. */
      /* The site is back at its top when its tab comes forward again. */
      if (ltEl) ltEl.removeAttribute('data-scrolled');
      await show();
      await click(app.querySelector('[data-app-tab="site"]'), 700);
      await click(publishBtn, 550);
      await click(destBtn, 1500);
      await press();
      destBtn.click();
      await wait(450);
      await click(pubGo, 300);
      hide();
      await wait(1900);
    }
    /* Going round again: rest on the published state, slide the panel away, then swap back to the start while the thread is faded out. */
    async function rewind() {
      await wait(3200);
      setPublish(false);
      await wait(500);
      app.setAttribute('data-rewind', '');
      await wait(450);
      /* Only Lente Magazine shows for now. To alternate the sites again, advance siteIx here: siteIx = (siteIx + 1) % SITES.length; */
      reset();
      app.removeAttribute('data-rewind');
      await wait(1400);
    }
    (async function () {
      for (;;) {
        await once();
        await rewind();
      }
    })().catch(function (err) { if (!err || err.message !== 'stopped') throw err; });
  }

  /* It starts by itself once the window is on screen and holds while it is out of sight or the tab is hidden.
     It never runs for people who ask for less motion, or where the preview column is not shown. */
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var inView = false;
  function autoplay() {
    var shown = !!canvas.offsetParent;
    if (playing && (!shown || (still.matches && !byHand))) { stopPlay(); reset(); return; }
    var watching = inView && !document.hidden;
    if (playing) setPaused(!watching || held);
    else if (watching && shown && (!still.matches || byHand)) play();
  }
  /* The page centres the window, which can leave it a fraction of a pixel off the screen's grid.
     Every 1px line and icon inside then turns soft. Nudge it onto whole screen pixels. */
  /* Both views live in the media box, so the box is what gets nudged. That keeps the Desktop and CLI windows in exactly the same place. */
  var frame = app.closest('.feature-media') || app.parentNode;
  function snap() {
    frame.style.translate = ''; frame.style.width = '';
    var r = frame.getBoundingClientRect();
    if (!r.width) return;
    var d = window.devicePixelRatio || 1;
    var grid = function (v) { return Math.round(v * d) / d; };
    var left = r.left + window.scrollX, top = r.top + window.scrollY;
    frame.style.width = (parseFloat(getComputedStyle(frame).width) + grid(r.width) - r.width) + 'px';
    frame.style.translate = (grid(left) - left) + 'px ' + (grid(top) - top) + 'px';
  }
  snap();
  window.addEventListener('load', snap);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(snap);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) snap();
      autoplay();
    }, { threshold: 0.35 }).observe(app);
  }
  document.addEventListener('visibilitychange', autoplay);
  window.addEventListener('resize', function () { snap(); autoplay(); });
  if (still.addEventListener) still.addEventListener('change', autoplay);

  app.studio = {
    setMenu: setMenu, openTab: function (name) { openTab(name); },
    setPublish: setPublish, setDestination: setDestination, createPreview: createPreview,
    setAnnotate: setAnnotate, addNote: addNote, saveNote: saveNote, discard: discard, send: send,
    typeNote: function (text) { field.value = text; grow(); },
    play: play, stopPlay: stopPlay, setPaused: setPaused, reset: reset, ask: ask, prompts: PROMPTS, demo: DEMO
  };
})();

/* The Working card. It plays one running chat, a request at a time, like the exchanges in the hero window.
   The person's message lands and pushes the last exchange up and out of the card. The steps list out one at a time
   with labels the app really shows, the list folds away and the reply writes itself in.
   It only runs while the card is on screen, and it stays as the still first request when motion is turned down. */
(function () {
  var card = document.querySelector('.shot-work');
  if (!card) return;
  var images = new URL('img/', document.currentScript.src);
  var thread = card.querySelector('.shot-thread');
  var first = thread.innerHTML;
  var ACTIONS = '<div class="app-actions in"><svg class="s18"><use href="#ai-copy"/></svg><svg class="s18"><use href="#ai-undo"/></svg><svg class="s18"><use href="#ai-branch"/></svg></div>';
  var EXCHANGE = '<div class="shot-msg in"></div><div class="app-trace open"><div class="app-worked running"><span>Working</span><svg class="s13"><use href="#ai-chev-right"/></svg></div><div class="app-steps"><div><ul></ul></div></div></div><div class="app-reply" hidden><div class="app-agent"></div></div>';
  /* One request arrives with a photo attached. The one after it branches off that exchange, to try another take on the same idea. */
  var JOBS = [
    { say: 'Make every Start a project link say Get a quote.', reply: 'Done. Both links say Get a quote now, in the header and at the bottom of the page.',
      steps: [['search', 'Search Start a project'], ['pencil', 'Edit lather/parts/header.html'], ['pencil', 'Manage menus'], ['check', 'Validate blocks'], ['camera', 'Take screenshot']] },
    { say: 'Use this photo for the hero area', img: new URL('lente-b.jpg', images).href, reply: 'Done. Your photo fills the hero area, with the heading over it.',
      steps: [['image', 'Import media'], ['pencil', 'Edit lather/templates/front-page.html'], ['check', 'Validate blocks'], ['camera', 'Take screenshot']] },
    { say: 'Same idea, but try it in black and white.', branch: true, reply: 'Done. This branch has the black and white version. The colour one is still in the other chat.',
      steps: [['image', 'Generate images'], ['image', 'Import media'], ['pencil', 'Edit lather/templates/front-page.html'], ['refresh', 'Refresh preview'], ['camera', 'Take screenshot']] },
    { say: 'Add a contact form so new clients can send a brief.', reply: 'Done. The contact form is on its own page, and it is in the menu.',
      steps: [['plug', 'Install plugin Jetpack'], ['file', 'Create page'], ['pencil', 'Add form block'], ['pencil', 'Manage menus'], ['refresh', 'Refresh preview']] },
    { say: 'Check the site on a phone and fix anything that looks off.', reply: 'Done. The menu ran off the edge on a phone, so it folds into a button now. Everything else fits.',
      steps: [['globe', 'Open preview at phone size'], ['camera', 'Take screenshot'], ['pencil', 'Edit lather/parts/header.html'], ['refresh', 'Refresh preview'], ['camera', 'Take screenshot']] }
  ];
  /* Five steps a request, one every 700ms. When the last one lands the open list stays up for a moment before it folds. */
  var STEP = 700, LINGER = 1500, REST = 2400, SLIDE = 560;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var run = 0, next = 0, shown = false, clock = null;

  function wait(ms, id) {
    return new Promise(function (resolve, reject) {
      setTimeout(function () { if (id === run) resolve(); else reject(new Error('stopped')); }, ms);
    });
  }
  /* Put the thread somewhere at once, with no slide. */
  function place(y) {
    thread.classList.add('jump');
    thread.style.translate = y ? '0 ' + y + 'px' : '';
    void thread.offsetWidth;
    thread.classList.remove('jump');
  }
  function stop() {
    run++;
    clearInterval(clock);
    thread.innerHTML = first;
    place(0);
  }
  async function play(id) {
    thread.innerHTML = '';
    for (;;) {
      var job = JOBS[next % JOBS.length];
      next++;
      /* A branch starts from the last reply: its branch button lights up, and the new exchange opens under a line that says so. */
      var from = job.branch && thread.lastElementChild && thread.lastElementChild.querySelector('.app-actions svg:last-child');
      if (from) { from.classList.add('on'); await wait(700, id); }
      /* The request lands under the last exchange and the chat moves up to make it the top one. */
      var ex = document.createElement('div');
      ex.className = 'shot-exchange';
      ex.setAttribute('data-wait', '');
      ex.innerHTML = (from ? '<div class="shot-branch in"><svg><use href="#ai-branch"/></svg><span>Branched from the last reply</span></div>' : '') +
        (job.img ? '<div class="shot-att in"><img src="' + job.img + '" alt=""></div>' : '') + EXCHANGE;
      ex.querySelector('.shot-msg').textContent = job.say;
      thread.appendChild(ex);
      var trace = ex.querySelector('.app-trace'), head = trace.firstChild, title = head.firstChild, list = ex.querySelector('ul');
      var reply = ex.lastChild, answer = reply.firstChild;
      var up = ex.getBoundingClientRect().top - thread.getBoundingClientRect().top;
      if (up > 1) {
        thread.style.translate = '0 ' + -up + 'px';
        await wait(SLIDE, id);
        while (thread.firstChild !== ex) thread.removeChild(thread.firstChild);
        place(0);
        await wait(140, id);
      } else {
        await wait(700, id);
      }
      ex.removeAttribute('data-wait');
      var began = Date.now();
      var seconds = function () { return Math.floor((Date.now() - began) / 1000); };
      clock = setInterval(function () { if (seconds()) title.textContent = 'Working for ' + seconds() + 's'; }, 250);
      for (var i = 0; i < job.steps.length; i++) {
        await wait(STEP, id);
        var li = document.createElement('li');
        li.innerHTML = '<svg><use href="#ai-' + job.steps[i][0] + '"/></svg><span></span>';
        li.lastChild.textContent = job.steps[i][1];
        list.appendChild(li);
      }
      await wait(LINGER, id);
      clearInterval(clock);
      head.classList.remove('running');
      title.textContent = 'Worked for ' + Math.max(1, seconds()) + 's';
      /* The list folds away and the reply writes itself in, a word at a time. */
      trace.classList.remove('open');
      await wait(260, id);
      reply.hidden = false;
      var words = job.reply.split(/(\s+)/);
      for (var w = 0; w < words.length; w++) {
        answer.appendChild(document.createTextNode(words[w]));
        await wait(20, id);
      }
      reply.insertAdjacentHTML('beforeend', ACTIONS);
      await wait(REST, id);
    }
  }
  function sync() {
    stop();
    if (shown && !document.hidden && !still.matches) play(run).catch(function () {});
  }
  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (entries) {
    var now = entries[entries.length - 1].isIntersecting;
    if (now === shown) return;
    shown = now;
    sync();
  }, { threshold: 0.5 }).observe(card);
  document.addEventListener('visibilitychange', sync);
  if (still.addEventListener) still.addEventListener('change', sync);
})();

/* The annotation card is a still picture of a page with notes left on it: a squiggle under the heading,
   the photo picked out with a dashed edge and a tint, and a note being written under its own marker. The parts are placed from the
   heading and photo, so they follow the card at any size. */
(function () {
  var shot = document.querySelector('.shot-point');
  if (!shot) return;
  var note = shot.querySelector('.app-note'), line = shot.querySelector('.pt-draw path');
  var marks = shot.querySelectorAll('.app-marker');
  function at(el, p) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; }
  function layout() {
    var box = shot.getBoundingClientRect();
    if (!box.width) return;
    var k = box.width / shot.offsetWidth, w = box.width / k, h = box.height / k, u = marks[0].offsetWidth / 36;
    var rg = document.createRange(); rg.selectNodeContents(shot.querySelector('.pt-h'));
    var hd = rg.getBoundingClientRect(), ph = shot.querySelector('.pt-photo').getBoundingClientRect();
    var hx = (hd.left - box.left) / k, hr = (hd.right - box.left) / k, hb = (hd.bottom - box.top) / k, px = (ph.left - box.left) / k;
    /* A loose wavy line under the heading, drawn left to right. */
    var y = hb + 3 * u, n = 5, step = (hr - hx) / n, d = 'M' + hx.toFixed(1) + ' ' + y.toFixed(1);
    for (var i = 0; i < n; i++) d += ' q' + (step / 2).toFixed(1) + ' ' + ((i % 2 ? 1 : -1) * 7 * u).toFixed(1) + ' ' + step.toFixed(1) + ' 0';
    line.setAttribute('d', d);
    /* The note sits a little above the middle of the card, and its marker is on its top left corner, as in the app. */
    /* The note sits the card's padding in from each side, and its marker is just off its top left corner. */
    var ny = h * 0.33, nx = (w - note.offsetWidth) / 2;
    at(note, { x: nx, y: ny });
    at(marks[0], { x: nx - 8 * u, y: ny - 8 * u });
  }
  layout();
  /* Lay it out again whenever the card changes size, and once the fonts and page have loaded, so the note stays centred. */
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(shot);
  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
})();

/* The switches above the hero frames: Desktop and CLI on Home, CLI and Agent plugins on Agents.
   Each switch only moves its own pair of pictures. Both pictures share one spot, so the page does not move when it changes. */
(function () {
  var lists = Array.prototype.slice.call(document.querySelectorAll('.view-switch'));

  /* The install command is the standalone installer, which needs nothing else on the computer. Windows gets its PowerShell form. */
  (function () {
    var ua = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '') + ' ' + navigator.userAgent;
    if (!/Win(dows|32|64)/i.test(ua)) return;
    var cmd = 'irm https://wordpress.studio/install.ps1 | iex';
    Array.prototype.forEach.call(document.querySelectorAll('[data-install-cmd]'), function (text) {
      var pill = text.closest('[data-copy]');
      if (!pill) return;
      pill.dataset.copy = cmd;
      text.textContent = cmd;
      var prompt = text && text.previousElementSibling;
      if (prompt) prompt.textContent = '> ';
    });
  })();
  lists.forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function show(tab) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (!panel) return;
        if (on) { panel.removeAttribute('data-off'); panel.inert = false; }
        else { panel.setAttribute('data-off', ''); panel.inert = true; }
      });
      /* On Home the hero's first button follows the switch: the download for Desktop, the install command for CLI. */
      var view = tab.dataset.view;
      if (view !== 'desktop' && view !== 'cli') return;
      Array.prototype.forEach.call(document.querySelectorAll('[data-view-cta]'), function (el) { el.hidden = el.dataset.viewCta !== view; });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var next = tabs[(i + d + tabs.length) % tabs.length];
        show(next);
        next.focus();
      });
    });
  });
})();

/* The first card's composer: the model in its picker changes every couple of seconds.
   The old logo and name slide up and fade, and the next pair comes in from below.
   It only runs while the card is on screen and motion is allowed. */
(function () {
  var pick = document.querySelector('.ai-pick');
  if (!pick || !('IntersectionObserver' in window)) return;
  var images = new URL('img/', document.currentScript.src);
  /* Each name is the label WordPress Studio's own picker shows for that provider. */
  var MODELS = [['chatgpt', 'GPT-6.2 Sol'], ['claude', 'Opus 5.5'], ['gemini', 'Gemini 4 Argon'], ['grok', 'Grok 4.7']];
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var at = 0, timer = null, visible = false;
  MODELS.forEach(function (m) { new Image().src = new URL('app-' + m[0] + '.png', images).href; });
  function swap() {
    at = (at + 1) % MODELS.length;
    pick.classList.add('out');
    setTimeout(function () {
      pick.firstChild.src = new URL('app-' + MODELS[at][0] + '.png', images).href;
      pick.lastChild.textContent = MODELS[at][1];
      pick.classList.add('pre');
      pick.classList.remove('out');
      void pick.offsetWidth;
      pick.classList.remove('pre');
    }, 280);
  }
  function sync() {
    clearInterval(timer);
    timer = null;
    if (visible && !document.hidden && !still.matches) timer = setInterval(swap, 2200);
  }
  new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  }, { threshold: 0.3 }).observe(pick);
  document.addEventListener('visibilitychange', sync);
})();

/* The CLI view's terminal plays a real `studio code` session on a site that already exists. The command is typed and the welcome appears.
   Then two requests are typed into the prompt box, the things a person would ask: a small change, and a preview to share.
   Each tool call runs under its real display name. When the agent creates the preview, the browser's Publish panel opens and fills in at the same moment.
   It runs only while the CLI view is showing and on screen, and not at all for people who ask for less motion, who see a finished session that is already in the page.
   The words come from the same site the Desktop view shows. */
(function () {
  var body = document.querySelector('[data-cli-term]'), edit = document.querySelector('[data-cli-edit]'), panel = document.getElementById('view-cli-panel');
  if (!body || !edit || !panel || !('IntersectionObserver' in window)) return;
  var term = body.parentNode, view = body.closest('.cli');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finished = body.innerHTML, banner = body.querySelector('.t-banner').outerHTML, run = 0, playing = false, inView = false;
  var typed = edit.querySelector('.t-edit-line span');
  var PAGE = 'templates/front-page.html', HOST = 'amber-morning-field.wpcomstaging.com';

  /* The browser gets its own copy of the app's Publish panel, so the two views never fight over one. */
  var source = document.querySelector('.app .app-pub'), pub = null, pubBtn = view.querySelector('.app-publish');
  if (source) {
    pub = source.cloneNode(true);
    pub.setAttribute('inert', '');
    var menu = pub.querySelector('.app-pub-menu'); if (menu) menu.hidden = true;
    view.querySelector('.app-preview').appendChild(pub);
  }
  function publish(state) {
    if (!pub) return;
    var go = pub.querySelector('.app-pub-go'), creating = state === 'creating';
    pub.toggleAttribute('data-open', state !== 'closed');
    pub.dataset.state = state === 'closed' ? 'idle' : state;
    go.lastElementChild.textContent = { closed: 'Create preview', creating: 'Creating preview', done: 'Update…' }[state];
    go.firstElementChild.toggleAttribute('hidden', !creating);
    pubBtn.firstElementChild.toggleAttribute('hidden', !creating);
  }
  publish('closed');

  function story() {
    function said(key, fallback) { var n = document.querySelector('.app [data-s="' + key + '"]'); return (n && n.textContent) || fallback; }
    var name = said('name', 'Lente Magazine');
    return [
      { ask: said('ask2', 'Love it. Can the home page say which issue this is?'),
        calls: [['Edit', PAGE, 1100], ['Validate blocks', PAGE, 700], ['Take screenshot', name, 900]],
        reply: said('done2', 'Done.') },
      { ask: 'Create a preview I can share.',
        calls: [['Create preview', name, 2400, 'creating', 'done']],
        reply: 'Your preview is live at ' + HOST }
    ];
  }
  /* While the session is held, each wait stays open until play is pressed again, so the terminal stops at its next step. */
  function wait(ms, id) {
    return new Promise(function (resolve, reject) {
      setTimeout(function check() { if (id !== run) reject(new Error('stopped')); else if (held) setTimeout(check, 120); else resolve(); }, ms);
    });
  }
  var held = false, byHand = false;
  // The terminal never cuts a line or the banner in half at its top edge. When the session outgrows the window,
  // whole blocks leave from the top, oldest first, until what is left fits.
  function pin() {
    body.scrollTop = 0;
    while (body.scrollHeight > body.clientHeight + 1 && body.children.length > 1) body.removeChild(body.firstElementChild);
  }
  function line(html, cls) {
    var p = document.createElement('p');
    if (cls) p.className = cls;
    p.innerHTML = html;
    body.appendChild(p);
    pin();
    return p;
  }
  async function type(node, text, id) {
    for (var i = 1; i <= text.length; i++) { node.textContent = text.slice(0, i); pin(); await wait(text[i - 1] === ' ' ? 44 : 22, id); }
  }
  async function turn(t, id) {
    await wait(1200, id);
    await type(typed, t.ask, id);
    await wait(450, id);
    typed.textContent = '';
    line('<span></span>', 't-user t-gap').firstChild.textContent = '〉' + t.ask;
    pin();
    await wait(500, id);
    for (var c = 0; c < t.calls.length; c++) {
      var call = t.calls[c];
      var row = line('<b></b> <span></span>', 't-call' + (c ? '' : ' t-gap'));
      row.firstChild.textContent = call[0];
      row.lastChild.textContent = call[1];
      pin();
      if (call[3]) publish(call[3]);
      await wait(call[2], id);
      row.setAttribute('data-done', '');
      if (call[4]) publish(call[4]);
    }
    await wait(350, id);
    line('', 't-reply t-gap').textContent = t.reply;
    pin();
  }
  async function play(id) {
    for (;;) {
      body.innerHTML = '';
      term.removeAttribute('data-out');
      edit.hidden = true;
      publish('closed');
      var shell = line('<span class="t-mute">$ </span><span></span><i class="cli-caret"></i>');
      await wait(900, id);
      await type(shell.children[1], 'studio code', id);
      await wait(350, id);
      shell.lastChild.remove();
      body.insertAdjacentHTML('beforeend', banner);
      typed.textContent = '';
      edit.hidden = false;
      pin();
      var turns = story();
      for (var i = 0; i < turns.length; i++) await turn(turns[i], id);
      await wait(5200, id);
      term.setAttribute('data-out', '');
      await wait(350, id);
    }
  }
  function sync() {
    var want = inView && !document.hidden && (!still.matches || byHand) && !panel.hasAttribute('data-off');
    if (want === playing) return;
    playing = want;
    if (!want) held = false;
    var id = ++run;
    if (want) play(id).catch(function (err) { if (!err || err.message !== 'stopped') throw err; });
    else {
      term.removeAttribute('data-out');
      body.innerHTML = finished;
      typed.textContent = '';
      edit.hidden = false;
      pin();
      publish('closed');
      document.querySelectorAll('.cli [data-s]').forEach(function (n) { var from = document.querySelector('.app [data-s="' + n.dataset.s + '"]'); if (from) n.textContent = from.textContent; });
    }
  }
  new IntersectionObserver(function (entries) { inView = entries[entries.length - 1].isIntersecting; sync(); }, { threshold: 0.3 }).observe(panel);
  new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ['data-off'] });
  document.addEventListener('visibilitychange', sync);
  if (still.addEventListener) still.addEventListener('change', sync);
})();

/* The /agents terminal cards. Each one plays its session while it is on screen: the request is typed, every tool call
   shows as running and then lands its result, and the reply comes last. It holds, then starts over.
   With reduced motion, or without IntersectionObserver, the cards stay as they are written: the finished session. */
(function () {
  var cards = document.querySelectorAll('.term-card');
  if (!cards.length || !('IntersectionObserver' in window)) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  cards.forEach(function (card, index) {
    var lines = Array.prototype.slice.call(card.children);
    /* A card never plays from empty. Its first run opens part way through, at a different point for each card,
       and every later run opens with the request already typed. */
    var firstStart = [3, 6, 2, 4, 5][index % 5], first = true;
    var asks = lines.filter(function (l) { return l.classList.contains('tc-ask') && !l.querySelector('em'); });
    asks.forEach(function (l) { var t = l.lastChild; l.tcText = t.nodeValue; l.tcNode = t; });
    var run = 0, playing = false, inView = false;
    function wait(ms, id) { return new Promise(function (ok, no) { setTimeout(function () { id === run ? ok() : no(new Error('stopped')); }, ms); }); }
    function reset(show) {
      lines.forEach(function (l) { l.classList.toggle('tc-off', !show); l.classList.remove('tc-run'); if (l.tcNode) l.tcNode.nodeValue = l.tcText; });
      card.querySelectorAll('.tc-caret').forEach(function (c) { c.remove(); });
    }
    async function play(id) {
      for (;;) {
        reset(false);
        var start = Math.min(first ? firstStart : 1, lines.length - 1);
        while (start < lines.length && lines[start].classList.contains('tc-res')) start++;
        first = false;
        for (var k = 0; k < start; k++) lines[k].classList.remove('tc-off');
        await wait(700, id);
        for (var i = start; i < lines.length; i++) {
          var l = lines[i];
          if (l.tcNode) {
            l.tcNode.nodeValue = ' ';
            var caret = document.createElement('em'); caret.className = 'tc-caret'; l.appendChild(caret);
            l.classList.remove('tc-off');
            await wait(450, id);
            for (var c = 1; c <= l.tcText.length; c++) { l.tcNode.nodeValue = l.tcText.slice(0, c); await wait(22 + Math.random() * 26, id); }
            await wait(420, id);
            caret.remove();
          } else if (l.classList.contains('tc-call')) {
            l.classList.add('tc-run'); l.classList.remove('tc-off');
            await wait(620 + Math.random() * 500, id);
            l.classList.remove('tc-run');
            var next = lines[i + 1];
            if (next && next.classList.contains('tc-res')) { next.classList.remove('tc-off'); i++; }
            await wait(220, id);
          } else {
            await wait(l.classList.contains('tc-say') ? 380 : 200, id);
            l.classList.remove('tc-off');
            await wait(l.classList.contains('tc-say') ? 900 : 200, id);
          }
        }
        await wait(4200 + (index % 5) * 900, id);
      }
    }
    function sync() {
      var want = inView && !document.hidden && !still.matches && !!card.offsetParent;
      if (want === playing) return;
      playing = want;
      var id = ++run;
      if (want) play(id).catch(function (err) { if (!err || err.message !== 'stopped') throw err; });
      else reset(true);
    }
    new IntersectionObserver(function (entries) { inView = entries[entries.length - 1].isIntersecting; sync(); }, { threshold: 0.4 }).observe(card);
    document.addEventListener('visibilitychange', sync);
    if (still.addEventListener) still.addEventListener('change', sync);
  });
})();

/* The named details group closes the previous example when another opens. */
document.querySelectorAll('.home-examples details > summary').forEach(function (summary) {
  summary.addEventListener('click', function (event) {
    if (summary.parentElement.open) event.preventDefault();
  });
});

/* Sample actions stay inside the site editing examples. */
document.querySelectorAll('.connect-sheet').forEach(function (sheet) {
  var choices = sheet.querySelector('.connect-choices');
  var preview = sheet.querySelector('.connect-preview');
  var back = preview.querySelector('button');
  var selected;
  choices.querySelectorAll('button').forEach(function (button) {
    button.addEventListener('click', function () {
      selected = button;
      preview.querySelector('.connect-bar span').textContent = button.dataset.address;
      preview.querySelector('strong').textContent = button.dataset.mode;
      choices.hidden = true;
      preview.hidden = false;
      back.focus({ preventScroll: true });
      preview.querySelector('[role="status"]').textContent = button.dataset.note;
    });
  });
  back.addEventListener('click', function () {
    preview.hidden = true;
    choices.hidden = false;
    selected.focus({ preventScroll: true });
  });
});

document.querySelectorAll('.demo-history').forEach(function (history) {
  var sheet = history.closest('.checkpoint-sheet');
  var removed = [], notice = sheet.querySelector('.demo-removed');
  var dialog = sheet.closest('.home-art').querySelector('.demo-dialog');
  var title = dialog.querySelector('h3');
  var description = dialog.querySelector('[role="status"]');
  var restore = dialog.querySelector('.btn-lg');
  var question = title.textContent;
  history.querySelectorAll('[data-version]').forEach(function (button) {
    button.addEventListener('click', function () {
      dialog.querySelector('.lt-hero').dataset.version = button.dataset.version;
      title.textContent = question;
      description.textContent = 'Restoring replaces local files and the database together. This demo only changes the sample cover.';
      restore.hidden = false;
      dialog.showModal();
    });
  });
  restore.addEventListener('click', function () {
    title.textContent = 'Sample restored';
    description.textContent = 'The cover is back to its earlier design. Your chat history stays intact.';
    restore.hidden = true;
    dialog.querySelector('form button').focus();
  });

  var undo = notice.querySelector('button');
  history.querySelectorAll('.demo-remove').forEach(function (button) {
    button.addEventListener('click', function () {
      var row = button.closest('.demo-checkpoint');
      removed.push(row);
      row.hidden = true;
      notice.hidden = false;
      undo.focus({ preventScroll: true });
    });
  });
  undo.addEventListener('click', function () {
    var row = removed.pop();
    row.hidden = false;
    notice.hidden = !removed.length;
    row.querySelector('.demo-remove').focus({ preventScroll: true });
  });
});

document.querySelectorAll('.demo-transfer').forEach(function (sheet) {
  var note = sheet.querySelector('output');
  var filesOnly = note.textContent;
  sheet.addEventListener('change', function () {
    if (sheet.querySelector('[value="database"]').checked) {
      note.textContent = 'Replaces live posts, comments, and orders.';
    } else {
      note.textContent = sheet.querySelector('input:checked') ? filesOnly : 'Select something to publish.';
    }
  });
});
