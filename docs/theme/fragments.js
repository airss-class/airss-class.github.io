// Auto-fragments: by default, everything on a slide appears top to bottom, one step per click.
//
// Why: Quarto only makes list items incremental, and `output-location: fragment|column-fragment`
// hides EVERYTHING after a chunk's first output behind one click (and leaves empty fragments for
// chunks with no output). This script rebuilds code chunks and orders everything on the slide.
//
// What it does for each slide (after reveal.js is ready):
//   1. Code chunks. Quarto splits a chunk into code/output pieces. They are regrouped into
//      (code, output) pairs and revealed one pair at a time:
//        - stacked (default):                      code above, output below
//        - side by side (#| output-location: column-fragment): code left, output right, one row per statement
//      Reveal order: the first code is shown, then one click per piece: its output, the next
//      statement's code, that statement's output, and so on.
//   2. Every other top-level block (paragraph, table, callout, figure, ...) becomes a fragment,
//      in document order. The first block on a slide is visible immediately.
//   3. Columns that hold cards or boxes (or that have the class .step-columns) reveal one column
//      per click. Other columns are walked left to right, top to bottom.
//   4. Every fragment gets a data-fragment-index in that order, so nothing depends on reveal's
//      guessing and there are no empty clicks. Elements you give the same fragment-index yourself
//      still appear together (the order follows where each number first appears on the slide).
//
// Tables, one row per click: add {.step-table} to the table (or to a ::: div wrapped around it).
//   ::: {.step-table}
//   | a | b |
//   |---|---|
//   | 1 | 2 |
//   :::
//   The header shows first, then one body row per click. Add .keep-first-row to show row 1 at once.
//
// One step per child: add {.step-children} to a container (grid of boxes, flow chart, callout stack)
// and each direct child, including the first, appears on its own click, in order.
//
// Opt-outs (no per-slide hard-coding needed):
//   - {.no-autofragment} on a slide heading: leave the whole slide alone
//   - {.no-fragment} on any block: always visible (and not counted as "the first block")
//   - Anything you already marked {.fragment} is left exactly as you wrote it
(function () {
  var STEP_BOX = ['.card-box', '.contained-box', '.card', '.overlap-box'];
  var SKIP = 'h1, h2, h3, h4, h5, h6, aside, .notes, .footer, script, style, .no-fragment';
  var CODE = '.code-copy-outer-scaffold, .sourceCode, .cell-code';

  function div(cls) { var d = document.createElement('div'); d.className = cls; return d; }
  function addFragment(el) { if (!el.classList.contains('fragment')) el.classList.add('fragment'); }
  function isCode(el) { return el.matches(CODE); }

  // ---- Phase 1: rebuild code chunks into (code, output) pairs --------------------------------
  //
  // Quarto emits, for each chunk, <div class="cell">first code</div> followed by
  // <div class="cell fragment">output, more code, more output...</div> (or, for column-fragment,
  // one div.cell.columns with the first code on the left and everything else in a fragment on the
  // right). The second div is empty for chunks with no output.
  // onlySideBySide: rebuild just the chunks Quarto laid out as code | output columns
  // (used in static decks, where nothing is animated but each code line should sit beside its output).
  function buildChunks(slide, onlySideBySide) {
    var heads = Array.from(slide.querySelectorAll('.cell')).filter(function (c) {
      return !c.classList.contains('fragment') && !c.closest('.step-chunk') &&
        (!onlySideBySide || c.classList.contains('column-output-location'));
    });
    heads.forEach(function (head) {
      var sideBySide = head.classList.contains('column-output-location');
      var pieces = [];
      var extra = [];
      if (sideBySide) {
        Array.from(head.children).forEach(function (col) {
          if (col.classList.contains('column')) pieces = pieces.concat(Array.from(col.children));
        });
      } else {
        pieces = Array.from(head.children);
        var nxt = head.nextElementSibling;
        if (nxt && nxt.classList.contains('cell') && nxt.classList.contains('fragment')) {
          pieces = pieces.concat(Array.from(nxt.children));
          extra.push(nxt);
        }
      }
      // group into pairs: a code piece starts a pair; everything else is output for it
      var pairs = [];
      pieces.forEach(function (p) {
        if (isCode(p) || !pairs.length) pairs.push({ code: isCode(p) ? p : null, outs: isCode(p) ? [] : [p] });
        else pairs[pairs.length - 1].outs.push(p);
      });

      // .output-together on the chunk: each output appears with its code instead of on its own click
      var outStep = head.classList.contains('output-together') ? 'with' : 'new';
      var chunk = div('cell step-chunk' + (sideBySide ? ' step-rows' : ''));
      pairs.forEach(function (pr, i) {
        var codeStep = i === 0 ? 'first' : 'new'; // each code block and each output is its own click
        if (sideBySide) {
          var row = div('columns step-row');
          var left = div('column'), right = div('column');
          if (pr.code) { left.appendChild(pr.code); left.setAttribute('data-step', codeStep); }
          pr.outs.forEach(function (o) { right.appendChild(o); });
          if (pr.outs.length) right.setAttribute('data-step', outStep);
          row.appendChild(left); row.appendChild(right);
          chunk.appendChild(row);
        } else {
          if (pr.code) { pr.code.setAttribute('data-step', codeStep); chunk.appendChild(pr.code); }
          if (pr.outs.length) {
            var wrap = div('step-output');
            pr.outs.forEach(function (o) { wrap.appendChild(o); });
            wrap.setAttribute('data-step', outStep);
            chunk.appendChild(wrap);
          }
        }
      });
      head.replaceWith(chunk);
      extra.forEach(function (e) { e.remove(); });
    });
  }

  // ---- Phase 1b: tables with .step-table reveal one row per click ---------------------------
  function buildStepTables(slide) {
    var tables = new Set();
    Array.from(slide.querySelectorAll('table.step-table')).forEach(function (tb) { tables.add(tb); });
    Array.from(slide.querySelectorAll('.step-table')).forEach(function (w) {
      if (w.tagName !== 'TABLE') Array.from(w.querySelectorAll('table')).forEach(function (tb) { tables.add(tb); });
    });
    tables.forEach(function (tb) {
      var keepFirst = tb.classList.contains('keep-first-row') || tb.closest('.keep-first-row') !== null;
      var rows = Array.from(tb.querySelectorAll('tbody > tr'));
      rows.forEach(function (tr, i) { if (!(keepFirst && i === 0)) addFragment(tr); });
    });
  }

  // ---- Phase 2: decide what is a fragment ----------------------------------------------------
  function hasAuthorFragments(el) {
    return el.classList.contains('fragment') || el.querySelector('.fragment') !== null;
  }
  function columnsOf(el) {
    return Array.from(el.children).filter(function (c) { return c.classList.contains('column'); });
  }
  function isStepColumns(el) {
    if (el.classList.contains('step-columns')) return true;
    return columnsOf(el).some(function (col) {
      return Array.from(col.children).some(function (k) {
        return STEP_BOX.some(function (sel) { return k.matches(sel); });
      });
    });
  }

  // ctx.seen: has something already been shown at the start of this region?
  function collect(container, ctx) {
    Array.from(container.children).forEach(function (el) {
      if (el.nodeType !== 1 || el.matches(SKIP)) return;

      if (el.classList.contains('step-chunk')) {
        var prevShown = false; // was the previous step unit visible from the start (not a fragment)?
        Array.from(el.querySelectorAll('[data-step]')).forEach(function (u) {
          var s = u.getAttribute('data-step');
          if (s === 'first') { prevShown = !ctx.seen; if (ctx.seen) addFragment(u); }
          else if (s === 'with' && prevShown) { /* appears with the visible code: no fragment */ }
          else {
            addFragment(u);
            prevShown = false;
            if (s === 'with') u.setAttribute('data-with-previous', 'true');
          }
          ctx.seen = true;
        });
        return;
      }

      // Already controlled by the author, or Quarto's own incremental list items
      if (hasAuthorFragments(el)) {
        var isList = el.tagName === 'UL' || el.tagName === 'OL';
        var cols = el.classList.contains('columns');
        // A container (callout, card, ...) holding fragments appears first, then its steps follow.
        var layoutOnly = el.classList.contains('r-stack'); // a stacking wrapper, not a step of its own
        if (!isList && !cols && !layoutOnly && !el.classList.contains('fragment') && ctx.seen) addFragment(el);
        if (!cols) { ctx.seen = true; return; }
      }

      if (el.classList.contains('step-children')) {
        Array.from(el.children).forEach(function (child) { addFragment(child); }); // every child, including the first
        ctx.seen = true;
        return;
      }

      if (el.classList.contains('columns')) {
        var columns = columnsOf(el);
        if (isStepColumns(el)) {
          var explicit = el.classList.contains('step-columns');
          columns.forEach(function (col, i) {
            if (col.classList.contains('no-fragment')) return;
            // Explicit .step-columns keep their first column visible if it opens the slide;
            // card/box rows reveal every card on a click.
            var keepFirst = explicit && !ctx.seen && i === 0;
            if (!keepFirst) addFragment(col);
            collect(col, { seen: false });
          });
          ctx.seen = true;
        } else {
          columns.forEach(function (col) { if (!col.classList.contains('no-fragment')) collect(col, ctx); });
        }
        return;
      }

      // Everything else is one block: the first one on the slide is visible at once
      if (ctx.seen) addFragment(el);
      ctx.seen = true;
    });
  }

  // ---- Phase 3: explicit, gap-free fragment indexes ------------------------------------------
  function indexFragments(slide) {
    var idx = -1;
    var shared = {}; // author-set fragment-index values: elements that share one appear on the same click
    Array.from(slide.querySelectorAll('.fragment')).forEach(function (f) {
      var author = f.getAttribute('data-fragment-index');
      if (author !== null && Object.prototype.hasOwnProperty.call(shared, author)) {
        f.setAttribute('data-fragment-index', String(shared[author]));
        return;
      }
      var withPrev = f.getAttribute('data-with-previous') === 'true' && idx >= 0;
      if (!withPrev) idx += 1;
      f.setAttribute('data-fragment-index', String(idx));
      if (author !== null) shared[author] = idx;
    });
  }

  function process(slide) {
    if (slide.dataset.autofragmented) return;
    slide.dataset.autofragmented = 'true';
    if (slide.id === 'title-slide' || slide.classList.contains('no-autofragment')) return;
    buildChunks(slide);
    buildStepTables(slide);
    collect(slide, { seen: false });
    indexFragments(slide);
  }

  function run() {
    // Whole-deck opt-out (self-paced reference decks): <meta name="autofragment" content="false">
    // No fragments are made, but chunks with #| output-location: column are still rebuilt so each
    // line of code sits in a row beside its own output (no animation).
    var staticDeck = !!document.querySelector('meta[name="autofragment"][content="false"]');
    var slides = document.querySelectorAll('.reveal .slides section');
    Array.prototype.forEach.call(slides, function (s) {
      if (s.querySelector(':scope > section')) return; // vertical stack container
      if (staticDeck) {
        try { buildChunks(s, true); } catch (e) { console.warn('chunk layout failed on a slide', e); }
        return;
      }
      try { process(s); } catch (e) { console.warn('autofragment failed on a slide', e); }
    });
    Reveal.sync();
  }

  function waitForReveal() {
    if (typeof Reveal === 'undefined') return setTimeout(waitForReveal, 100);
    if (Reveal.isReady && Reveal.isReady()) run();
    else Reveal.on('ready', run);
  }
  waitForReveal();
})();
