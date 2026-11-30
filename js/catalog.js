/**
 * catalog.js — Catálogo dinámico XML + XSLT
 * NexusTech Hardware & Cloud
 *
 * Flujo (tres motores, del preferido al de último recurso):
 *  1. Descarga xml/datos.xml y xml/catalogo.xsl con fetch().
 *  2. XSLT NATIVO: si el navegador trae XSLTProcessor (Firefox, Safari),
 *     transforma el XML con la XSL y obtiene un fragmento HTML.
 *  3. XSLT POLYFILL: Chrome, Edge, Brave y demás navegadores Chromium han
 *     retirado XSLT nativo. En ese caso se carga bajo demanda
 *     js/vendor/xslt-polyfill.min.js (libxslt compilado a WebAssembly, del
 *     equipo de Chromium) que restaura XSLTProcessor, y se aplica la misma XSL.
 *  4. RESPALDO DOM: si lo anterior falla, genera EXACTAMENTE el mismo marcado
 *     recorriendo el XML con la API DOM e informa al usuario.
 *  Si no se pueden descargar los archivos (por ejemplo al abrir la página con
 *  file://), muestra un mensaje claro con la solución.
 *  Al final activa búsqueda, filtro por categoría y ordenación.
 */
(function () {
  'use strict';

  var XML_URL = 'xml/datos.xml';
  var XSL_URL = 'xml/catalogo.xsl';
  var POLYFILL_URL = 'js/vendor/xslt-polyfill.min.js';
  var POLYFILL_TIMEOUT_MS = 15000;

  var output = document.getElementById('catalog-output');
  var statusBox = document.getElementById('catalog-status');
  var countBox = document.getElementById('catalog-count');
  var searchInput = document.getElementById('catalog-search');
  var categorySelect = document.getElementById('catalog-category');
  var sortSelect = document.getElementById('catalog-sort');

  if (!output) return;

  /* ===================== Utilidades ===================== */

  function fetchXmlDocument(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) {
        throw new Error('El servidor respondió ' + response.status + ' al solicitar ' + url + '.');
      }
      return response.text();
    }).then(function (text) {
      var doc = new DOMParser().parseFromString(text, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length > 0) {
        throw new Error('El archivo ' + url + ' no es un XML bien formado.');
      }
      return doc;
    });
  }

  function showStatus(type, title, html) {
    if (!statusBox) return;
    statusBox.className = 'alert alert--' + type;
    statusBox.innerHTML = '<div><strong class="alert__title"></strong>' + (html || '') + '</div>';
    statusBox.querySelector('.alert__title').textContent = title;
  }

  function childText(parent, tagName) {
    var el = parent.getElementsByTagName(tagName)[0];
    return el ? el.textContent.trim() : '';
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  var priceFormatter = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  /* ===================== Motores 1 y 2: XSLTProcessor ===================== */

  function hasXsltProcessor() {
    try {
      return typeof window.XSLTProcessor === 'function' && !!new window.XSLTProcessor();
    } catch (error) {
      return false;
    }
  }

  /** Carga el polyfill XSLT solo cuando el navegador no tiene soporte nativo. */
  function loadXsltPolyfill() {
    var loading = new Promise(function (resolve, reject) {
      // Opciones documentadas del polyfill: no sustituir un XSLT nativo,
      // no transformar documentos automáticamente y no escribir en consola.
      window.xsltUsePolyfillOnlyIfNeeded = true;
      window.xsltDontAutoloadXmlDocs = true;
      window.xsltPolyfillQuiet = true;

      var script = document.createElement('script');
      script.src = POLYFILL_URL;
      script.charset = 'utf-8';
      script.async = true;
      script.onload = resolve;
      script.onerror = function () {
        reject(new Error('No se pudo descargar ' + POLYFILL_URL + '.'));
      };
      document.head.appendChild(script);
    }).then(function () {
      // Espera a que el módulo WebAssembly esté listo
      return typeof window.xsltPolyfillReady === 'function' ? window.xsltPolyfillReady() : null;
    });

    var timeout = new Promise(function (resolve, reject) {
      setTimeout(function () {
        reject(new Error('El polyfill XSLT tardó demasiado en cargar.'));
      }, POLYFILL_TIMEOUT_MS);
    });

    return Promise.race([loading, timeout]);
  }

  function transformWithXslt(xmlDoc, xslDoc) {
    if (!hasXsltProcessor()) {
      return { fragment: null, reason: 'Este navegador no incluye XSLTProcessor.' };
    }
    try {
      var processor = new XSLTProcessor();
      processor.importStylesheet(xslDoc);
      var fragment = processor.transformToFragment(xmlDoc, document);
      if (!fragment || !fragment.querySelector || !fragment.querySelector('.product-card')) {
        return { fragment: null, reason: 'La transformación XSLT no produjo resultados.' };
      }
      return { fragment: fragment, reason: '' };
    } catch (error) {
      return { fragment: null, reason: 'Error en XSLTProcessor: ' + error.message };
    }
  }

  /* ===================== Motor 2: respaldo con DOM ===================== */
  /* Reproduce el mismo HTML que genera catalogo.xsl. */

  var STOCK_LABELS = {
    'en-stock': function (n) { return 'En stock (' + n + ' uds.)'; },
    'bajo-stock': function (n) { return 'Últimas ' + n + ' uds.'; },
    'agotado': function () { return 'Agotado'; },
    'bajo-demanda': function () { return 'Disponible bajo demanda'; }
  };

  function buildCard(producto) {
    var id = producto.getAttribute('id');
    var nombre = childText(producto, 'nombre');
    var categoria = childText(producto, 'categoria');
    var marca = childText(producto, 'marca');
    var precioEl = producto.getElementsByTagName('precio')[0];
    var precio = precioEl ? precioEl.textContent.trim() : '0';
    var moneda = (precioEl && precioEl.getAttribute('moneda')) || 'USD';
    var periodo = (precioEl && precioEl.getAttribute('periodo')) || 'unico';
    var stockEl = producto.getElementsByTagName('stock')[0];
    var stockCount = stockEl ? stockEl.textContent.trim() : '0';
    var disponibilidad = (stockEl && stockEl.getAttribute('disponibilidad')) || 'bajo-demanda';
    var valoracion = childText(producto, 'valoracion');
    var imagen = producto.getElementsByTagName('imagen')[0];

    var article = el('article', 'product-card');
    article.id = 'producto-' + id;
    article.setAttribute('aria-labelledby', 'titulo-' + id);
    article.dataset.id = id;
    article.dataset.category = categoria;
    article.dataset.name = nombre;
    article.dataset.brand = marca;
    article.dataset.price = precio;
    article.dataset.rating = valoracion;
    article.dataset.stock = disponibilidad;

    // Imagen
    var media = el('div', 'product-card__media');
    var img = el('img');
    img.src = imagen ? imagen.getAttribute('src') : '';
    img.alt = imagen ? imagen.getAttribute('alt') : nombre;
    img.width = 400;
    img.height = 300;
    img.loading = 'lazy';
    img.decoding = 'async';
    media.appendChild(img);
    if (producto.getAttribute('destacado') === 'si') {
      media.appendChild(el('span', 'badge badge--featured', 'Destacado'));
    }
    article.appendChild(media);

    // Cuerpo
    var body = el('div', 'product-card__body');
    var meta = el('p', 'product-card__meta');
    meta.appendChild(el('span', 'badge badge--category', categoria));
    meta.appendChild(el('span', 'product-card__brand', marca));
    body.appendChild(meta);

    var title = el('h3', 'product-card__title', nombre);
    title.id = 'titulo-' + id;
    body.appendChild(title);
    body.appendChild(el('p', 'product-card__sku', 'SKU: ' + id));

    var rating = el('p', 'product-card__rating');
    var star = el('span', null, '★ ');
    star.setAttribute('aria-hidden', 'true');
    rating.appendChild(star);
    rating.appendChild(document.createTextNode(Number(valoracion).toFixed(1)));
    rating.appendChild(el('span', 'visually-hidden', ' de 5 puntos de valoración'));
    var outOf = el('span', null, ' / 5');
    outOf.setAttribute('aria-hidden', 'true');
    rating.appendChild(outOf);
    body.appendChild(rating);

    body.appendChild(el('p', 'product-card__desc', childText(producto, 'descripcion')));

    var dl = el('dl', 'spec-list');
    Array.prototype.forEach.call(producto.getElementsByTagName('spec'), function (spec) {
      var item = el('div', 'spec-list__item');
      item.appendChild(el('dt', null, spec.getAttribute('nombre')));
      item.appendChild(el('dd', null, spec.textContent.trim()));
      dl.appendChild(item);
    });
    body.appendChild(dl);

    // Pie: precio y stock
    var footer = el('footer', 'product-card__footer');
    var price = el('p', 'product-card__price');
    price.appendChild(el('span', 'visually-hidden', 'Precio: '));
    price.appendChild(document.createTextNode(moneda + ' ' + priceFormatter.format(Number(precio))));
    if (periodo === 'mensual') price.appendChild(el('small', null, ' /mes'));
    if (periodo === 'anual') price.appendChild(el('small', null, ' /año'));
    footer.appendChild(price);

    var stock = el('p', 'stock stock--' + disponibilidad);
    var dot = el('span', 'stock__dot');
    dot.setAttribute('aria-hidden', 'true');
    stock.appendChild(dot);
    var label = STOCK_LABELS[disponibilidad] || STOCK_LABELS['bajo-demanda'];
    stock.appendChild(document.createTextNode(label(stockCount)));
    footer.appendChild(stock);

    body.appendChild(footer);
    article.appendChild(body);
    return article;
  }

  function renderWithDom(xmlDoc) {
    var catalogo = xmlDoc.documentElement;
    var productos = catalogo.getElementsByTagName('producto');
    var fragment = document.createDocumentFragment();

    var wrapper = el('div', 'catalog-result');
    wrapper.dataset.render = 'dom';

    var fecha = catalogo.getAttribute('actualizado') || '';
    var meta = el('p', 'catalog-meta');
    meta.appendChild(document.createTextNode('Datos actualizados el '));
    var time = el('time', null, fecha.split('-').reverse().join('/'));
    time.setAttribute('datetime', fecha);
    meta.appendChild(time);
    meta.appendChild(document.createTextNode(
      ' · ' + productos.length + ' productos en datos.xml (versión ' + (catalogo.getAttribute('version') || '1.0') + ')'
    ));
    wrapper.appendChild(meta);

    var grid = el('div', 'catalog-grid');
    Array.prototype.forEach.call(productos, function (producto) {
      grid.appendChild(buildCard(producto));
    });
    wrapper.appendChild(grid);
    fragment.appendChild(wrapper);
    return fragment;
  }

  /* ===================== Filtros y ordenación ===================== */

  function normalize(value) {
    return (value || '').toString().toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function initControls() {
    var grid = output.querySelector('.catalog-grid');
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.product-card'));
    var originalOrder = cards.slice();

    // Mensaje para "sin resultados"
    var empty = el('p', 'catalog-empty', 'No hay productos que coincidan con la búsqueda. Prueba con otro término o categoría.');
    empty.hidden = true;
    grid.parentNode.appendChild(empty);

    // Rellenar categorías a partir de los datos
    if (categorySelect) {
      var categories = [];
      cards.forEach(function (card) {
        if (categories.indexOf(card.dataset.category) === -1) categories.push(card.dataset.category);
      });
      categories.sort(function (a, b) { return a.localeCompare(b, 'es'); });
      categories.forEach(function (cat) {
        var option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categorySelect.appendChild(option);
      });
    }

    function apply() {
      var term = normalize(searchInput ? searchInput.value.trim() : '');
      var category = categorySelect ? categorySelect.value : '';
      var sort = sortSelect ? sortSelect.value : 'relevancia';

      // Ordenar
      var sorted = originalOrder.slice();
      if (sort === 'precio-asc') sorted.sort(function (a, b) { return a.dataset.price - b.dataset.price; });
      if (sort === 'precio-desc') sorted.sort(function (a, b) { return b.dataset.price - a.dataset.price; });
      if (sort === 'nombre') sorted.sort(function (a, b) { return a.dataset.name.localeCompare(b.dataset.name, 'es'); });
      if (sort === 'valoracion') sorted.sort(function (a, b) { return b.dataset.rating - a.dataset.rating; });
      sorted.forEach(function (card) { grid.appendChild(card); });

      // Filtrar
      var visible = 0;
      cards.forEach(function (card) {
        var haystack = normalize([card.dataset.name, card.dataset.brand, card.dataset.category, card.dataset.id,
          card.querySelector('.product-card__desc') ? card.querySelector('.product-card__desc').textContent : ''].join(' '));
        var match = (!term || haystack.indexOf(term) !== -1) && (!category || card.dataset.category === category);
        card.hidden = !match;
        if (match) visible++;
      });

      empty.hidden = visible !== 0;
      if (countBox) {
        countBox.textContent = 'Mostrando ' + visible + ' de ' + cards.length + ' productos';
      }
    }

    var debounceId;
    if (searchInput) {
      searchInput.disabled = false;
      searchInput.addEventListener('input', function () {
        clearTimeout(debounceId);
        debounceId = setTimeout(apply, 200);
      });
    }
    if (categorySelect) {
      categorySelect.disabled = false;
      categorySelect.addEventListener('change', apply);
    }
    if (sortSelect) {
      sortSelect.disabled = false;
      sortSelect.addEventListener('change', apply);
    }

    apply();
  }

  /* ===================== Arranque ===================== */

  function fileProtocolHelp() {
    return '<p>Los navegadores bloquean la lectura de archivos XML cuando la página se abre ' +
      'directamente desde el disco (<code>file://</code>). Abre el sitio desde un servidor:</p>' +
      '<ul><li>Publicado en GitHub Pages (HTTPS), o</li>' +
      '<li>En local: ejecuta <code>python -m http.server 8000</code> en la carpeta del proyecto y visita ' +
      '<code>http://localhost:8000/catalog.html</code> (o usa la extensión «Live Server» de VS Code).</li></ul>' +
      '<p>También puedes consultar los datos en bruto: <a href="xml/datos.xml">xml/datos.xml</a>.</p>';
  }

  var nativeXslt = hasXsltProcessor();

  // Si no hay XSLT nativo, el polyfill se descarga en paralelo con los XML.
  // Un fallo del polyfill no detiene la carga: se resuelve con el motivo.
  var polyfillPromise = nativeXslt
    ? Promise.resolve('')
    : loadXsltPolyfill().then(function () { return ''; }, function (error) { return error.message; });

  Promise.all([fetchXmlDocument(XML_URL), fetchXmlDocument(XSL_URL), polyfillPromise])
    .then(function (results) {
      var xmlDoc = results[0];
      var xslDoc = results[1];
      var polyfillError = results[2];
      var result = transformWithXslt(xmlDoc, xslDoc);

      output.innerHTML = '';
      output.setAttribute('aria-busy', 'false');

      if (result.fragment) {
        output.appendChild(result.fragment);
        output.dataset.engine = nativeXslt ? 'xslt-nativo' : 'xslt-polyfill';
        showStatus('success',
          nativeXslt ? 'Catálogo generado con XSLT nativo' : 'Catálogo generado con XSLT (polyfill)',
          nativeXslt
            ? '<p>Los productos se han transformado en el navegador a partir de <code>datos.xml</code> ' +
              'y <code>catalogo.xsl</code> mediante <code>XSLTProcessor</code>.</p>'
            : '<p>Este navegador ya no incluye XSLT nativo, así que se ha cargado un <code>XSLTProcessor</code> ' +
              'compatible (libxslt en WebAssembly) que ha aplicado <code>catalogo.xsl</code> a <code>datos.xml</code>.</p>');
      } else {
        output.appendChild(renderWithDom(xmlDoc));
        output.dataset.engine = 'dom';
        var reason = polyfillError ? result.reason + ' ' + polyfillError : result.reason;
        showStatus('warning', 'Catálogo generado con el modo de compatibilidad',
          '<p>' + reason.replace(/</g, '&lt;') + ' Los mismos datos de <code>datos.xml</code> se han ' +
          'representado con JavaScript (API DOM), reproduciendo el marcado de <code>catalogo.xsl</code>.</p>');
      }

      initControls();
    })
    .catch(function (error) {
      output.innerHTML = '';
      output.setAttribute('aria-busy', 'false');
      var isFile = window.location.protocol === 'file:';
      showStatus('error', isFile ? 'No se puede cargar el catálogo desde file://' : 'No se pudo cargar el catálogo',
        (isFile ? '' : '<p>' + String(error.message).replace(/</g, '&lt;') + '</p>') + fileProtocolHelp());
      if (countBox) countBox.textContent = 'Catálogo no disponible';
      if (statusBox) statusBox.focus();
    });
})();
