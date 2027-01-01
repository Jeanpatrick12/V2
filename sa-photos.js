// Photos en plein écran, partagées par la fiche ordinateur et la fiche téléphone.
// SAPhotos.open(urls, index, function (index) { … }) : la fonction est appelée à chaque changement.
(function () {
  var box, img, compteur, urls = [], i = 0, suivi = null, avant = null, zone = '';
  var css = '.sa-pv{position:fixed;inset:0;z-index:2000;background:#0b0d11;display:none;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none}' +
    '.sa-pv.show{display:block}' +
    '.sa-pv img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:64px 84px 24px;box-sizing:border-box}' +
    '.sa-pv-n{position:absolute;top:20px;left:50%;transform:translateX(-50%);color:#fff;font:600 15px Figtree,sans-serif}' +
    '.sa-pv button{position:absolute;width:48px;height:48px;border:none;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center;cursor:pointer}' +
    '.sa-pv button:hover{background:rgba(255,255,255,.28)}.sa-pv button:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.sa-pv-x{top:10px;right:18px}.sa-pv-g{left:18px;top:50%;margin-top:-24px}.sa-pv-d{right:18px;top:50%;margin-top:-24px}' +
    '@media(max-width:768px){.sa-pv img{padding:64px 0 84px}.sa-pv-x{right:10px}.sa-pv-g,.sa-pv-d{top:auto;bottom:18px;margin:0}.sa-pv-g{left:calc(50% - 64px)}.sa-pv-d{right:calc(50% - 64px)}}';

  function creer() {
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    box = document.createElement('div');
    box.className = 'sa-pv'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Photos en plein écran');
    box.innerHTML = '<img alt=""><div class="sa-pv-n" aria-live="polite"></div>' +
      '<button type="button" class="sa-pv-x" aria-label="Fermer"><i class="ti ti-x"></i></button>' +
      '<button type="button" class="sa-pv-g" aria-label="Photo précédente"><i class="ti ti-chevron-left"></i></button>' +
      '<button type="button" class="sa-pv-d" aria-label="Photo suivante"><i class="ti ti-chevron-right"></i></button>';
    document.body.appendChild(box);
    img = box.querySelector('img'); compteur = box.querySelector('.sa-pv-n');
    box.querySelector('.sa-pv-x').onclick = fermer;
    box.querySelector('.sa-pv-g').onclick = function () { aller(-1); };
    box.querySelector('.sa-pv-d').onclick = function () { aller(1); };
    box.addEventListener('click', function (e) { if (e.target === box) fermer(); });
    img.draggable = false;
    var x = null, multi = false;
    box.addEventListener('pointerdown', function (e) { if (!e.isPrimary) { multi = true; return; } multi = false; x = e.target.closest('button') ? null : e.clientX; });
    box.addEventListener('pointerup', function (e) {
      if (x === null || !e.isPrimary) return;
      var d = e.clientX - x; x = null;
      if (!multi && Math.abs(d) > 40 && !(window.visualViewport && visualViewport.scale > 1.05)) aller(d < 0 ? 1 : -1);
    });
    box.addEventListener('pointercancel', function () { x = null; });
    // En phase de capture : la touche Échap ferme la photo, pas la fenêtre qui est derrière.
    document.addEventListener('keydown', function (e) {
      if (!box.classList.contains('show')) return;
      if (e.key === 'Escape') fermer();
      else if (e.key === 'ArrowLeft') aller(-1);
      else if (e.key === 'ArrowRight') aller(1);
      else if (e.key === 'Tab') {
        var b = [].filter.call(box.querySelectorAll('button'), function (n) { return n.offsetParent; }), k = b.indexOf(document.activeElement);
        b[(k + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
      } else return;
      e.preventDefault(); e.stopPropagation();
    }, true);
  }
  function montrer() {
    img.src = urls[i];
    img.alt = 'Photo ' + (i + 1) + ' sur ' + urls.length;
    compteur.textContent = (i + 1) + ' / ' + urls.length;
    [1, -1].forEach(function (d) { new Image().src = urls[(i + d + urls.length) % urls.length]; });
    if (suivi) suivi(i);
  }
  function aller(d) { if (urls.length < 2) return; i = (i + d + urls.length) % urls.length; montrer(); }
  function fermer() {
    box.classList.remove('show'); document.body.style.overflow = zone;
    if (avant && avant.focus) avant.focus();
  }
  window.SAPhotos = {
    open: function (liste, index, cb) {
      if (!liste || !liste.length) return;
      if (!box) creer();
      urls = liste; i = index || 0; suivi = cb || null; avant = document.activeElement;
      box.querySelector('.sa-pv-g').style.display = box.querySelector('.sa-pv-d').style.display = urls.length > 1 ? '' : 'none';
      zone = document.body.style.overflow; document.body.style.overflow = 'hidden';
      box.classList.add('show'); montrer(); box.querySelector('.sa-pv-x').focus({ preventScroll: true });
    }
  };
})();
