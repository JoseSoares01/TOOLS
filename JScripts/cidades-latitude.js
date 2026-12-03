/*
 * Encontrar Cidades — régua de latitude.
 * Mostra na régua (pages/buscarcidades.html) onde fica a localidade do
 * último resultado. Só lê o que o scriptcidades.js já escreve na página
 * (#pillLat, #pillLocality, #resultBadge); não altera a lógica de pesquisa.
 */
(function () {
  'use strict';

  var LAT_TOP = 42.2;
  var LAT_BOTTOM = 36.9;

  var area = document.getElementById('stateArea');
  var result = document.getElementById('stateResult');
  var pillLat = document.getElementById('pillLat');
  var pillLocality = document.getElementById('pillLocality');
  var badge = document.getElementById('resultBadge');
  var marker = document.getElementById('latMarker');
  var label = document.getElementById('latMarkerLabel');
  if (!area || !result || !pillLat || !marker || !label) return;

  function update() {
    var lat = parseFloat(String(pillLat.textContent).replace(',', '.'));
    var isIlhas = badge && badge.classList.contains('ilhas');
    if (result.hidden || !isFinite(lat) || isIlhas || lat > LAT_TOP || lat < LAT_BOTTOM) {
      marker.hidden = true;
      return;
    }
    var place = pillLocality ? String(pillLocality.textContent).trim() : '';
    marker.style.setProperty('--lat', String(lat));
    marker.classList.toggle('is-norte', !!badge && badge.classList.contains('norte'));
    label.textContent = (place && place !== '—' ? place + ' · ' : '') + lat.toFixed(2) + '°';
    marker.hidden = false;
  }

  new MutationObserver(update).observe(area, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['hidden', 'class']
  });
  update();
})();
