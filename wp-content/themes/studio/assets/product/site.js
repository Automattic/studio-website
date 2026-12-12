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
  var SETUP = [
    'Set up WordPress Studio on this machine.',
    '',
    '1. Install the WordPress Studio CLI. On macOS or Linux, run curl -fsSL https://wordpress.studio/install.sh | bash. In Windows PowerShell, run irm https://wordpress.studio/install.ps1 | iex. The studio command is found in a new terminal, so open a new shell before you use it.',
    '',
    '2. Connect WordPress Studio to this agent. Follow the one line that matches the agent you are.',
    '   - In Claude Code, run claude plugin marketplace add Automattic/studio-plugins, then claude plugin install wp-studio@studio.',
    '   - In Codex, run codex plugin marketplace add Automattic/studio-plugins, then codex plugin add wp-studio@studio.',
    '   - In Grok Build, run grok plugin install Automattic/studio-plugins@claude-directory --trust.',
    '   - In Google Antigravity, run agy plugin install https://github.com/Automattic/studio-plugins/tree/trunk/wp-studio.',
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
  ].join('\n');
  var PROMPTS = {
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
    btn.addEventListener('click', function () { copy(PROMPTS[btn.dataset.copyPrompt](), btn); });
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

/* The homepage follows one sample site. The three steps share the same preview. */
(function () {
  var demo = document.querySelector('.home-demo');
  if (!demo) return;
  var panel = demo.querySelector('.app');
  var question = panel.querySelector('.app-user p');
  var answer = panel.querySelector('.app-agent');
  var time = panel.querySelector('.app-worked span');
  var guide = demo.querySelector('.demo-guide');
  var steps = {
    build: {
      question: 'Build a photography magazine called Lente. Start with Issue 2.',
      answer: 'I made the cover with two photos and put the issue number below the title.',
      time: 'Worked for 1m 42s', label: 'Create a local site', href: '/docs/'
    },
    edit: {
      question: question.textContent, answer: answer.textContent, time: time.textContent,
      label: guide.querySelector('span').textContent, href: guide.getAttribute('href')
    },
    share: {
      question: 'Can I send this to our editor before we go live?',
      answer: 'Here’s a preview. The link works even when your computer is off.',
      time: 'Worked for 34s', label: 'How previews work', href: '/docs/preview-sites/'
    }
  };
  demo.querySelector('.view-switch').addEventListener('click', function (event) {
    var tab = event.target.closest('[data-step]');
    if (!tab) return;
    var step = steps[tab.dataset.step];
    panel.dataset.step = tab.dataset.step;
    panel.setAttribute('aria-labelledby', tab.id);
    question.textContent = step.question;
    answer.textContent = step.answer;
    time.textContent = step.time;
    guide.querySelector('span').textContent = step.label;
    guide.setAttribute('href', step.href);
  });
  var open = demo.querySelector('.demo-open');
  panel.querySelector('.app-publish').addEventListener('click', function () {
    demo.querySelector('#demo-share').click();
    open.focus({ preventScroll: true });
  });

  var dialog = demo.querySelector('dialog');
  var title = dialog.querySelector('h3');
  var description = dialog.querySelector('p');
  var restore = dialog.querySelector('.btn-lg');
  function sample(version) {
    var cover = panel.querySelector('.demo-cover').cloneNode(true);
    if (version) cover.dataset.version = version;
    dialog.querySelector('.demo-sample').replaceChildren(cover);
    title.textContent = version ? 'Restore this checkpoint?' : 'Lente Magazine';
    description.textContent = version
      ? 'Restoring replaces local files and the database together. This demo only changes the sample cover.'
      : 'This is the cover a reviewer would see. A real preview is a temporary copy hosted on WordPress.com.';
    restore.hidden = !version;
    dialog.showModal();
  }
  open.addEventListener('click', function () { sample(); });
  restore.addEventListener('click', function () {
    title.textContent = 'Sample restored';
    description.textContent = 'The cover is back to its earlier design. Your chat history stays intact.';
    restore.hidden = true;
    dialog.querySelector('form button').focus();
  });
  document.querySelectorAll('.demo-checkpoint [data-version]').forEach(function (button) {
    button.addEventListener('click', function () { sample(button.dataset.version); });
  });
})();

document.querySelectorAll('.demo-history').forEach(function (history) {
  var removed = [], notice = history.nextElementSibling;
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
  sheet.addEventListener('change', function () {
    var selected = sheet.querySelectorAll('input:checked');
    var message = 'Live posts, comments, and orders stay in place.';
    if (sheet.querySelector('[value="database"]').checked) message = 'Publishing the database replaces live content, including orders.';
    else if (!selected.length) message = 'Select something to publish.';
    else if (selected.length === 1 && selected[0].value === 'themes') message = 'Only theme files selected.';
    sheet.querySelector('output').textContent = message;
  });
});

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

/* Keyboard and pointer controls for the demo tabs on Home and Agents. */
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
        if (!panel || t.dataset.step) return;
        if (on) { panel.removeAttribute('data-off'); panel.inert = false; }
        else { panel.setAttribute('data-off', ''); panel.inert = true; }
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        var next = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : tabs[(i + d + tabs.length) % tabs.length];
        next.click();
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
