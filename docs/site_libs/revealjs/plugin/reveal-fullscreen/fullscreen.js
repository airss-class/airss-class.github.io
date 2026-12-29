/*****************************************************************
** Original author: Asvin Goel, goel@telematique.eu (MIT license)
**
** A reveal.js plugin that lets individual slides use the full window size.
** Add  fullscreen=true  to a slide heading, e.g.  ## Title {.left-sidebar-slide fullscreen=true}
** (Pandoc turns it into data-fullscreen on the slide.)
**
** Version 1.1.0 (AIRSS): packaged as a Quarto extension, and uses deck.on() instead of the
** deprecated Reveal.addEventListener().
******************************************************************/

window.RevealFullscreen = window.RevealFullscreen || {
  id: 'RevealFullscreen',
  init: function (deck) {
    initFullscreen(deck);
  }
};

const initFullscreen = function (deck) {
  var config = null;
  var ready = false;

  function isFullscreen(slide) {
    return slide && slide.hasAttribute('data-fullscreen');
  }

  function goFullscreen() {
    deck.configure({ width: window.innerWidth, height: window.innerHeight, margin: 0 });
  }

  deck.on('ready', function () {
    ready = true;
    var c = deck.getConfig();
    config = { width: c.width, height: c.height, margin: c.margin };
    if (isFullscreen(deck.getCurrentSlide())) goFullscreen();
  });

  deck.on('slidechanged', function (event) {
    if (!config) return;
    if (isFullscreen(event.currentSlide || deck.getCurrentSlide())) goFullscreen();
    else deck.configure(config);
  });

  window.addEventListener('resize', function () {
    if (ready && isFullscreen(deck.getCurrentSlide())) goFullscreen();
  });
};
