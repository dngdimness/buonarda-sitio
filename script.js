(function () {
  'use strict';

  var PRODUCTS = [
    {
      id: 'institucion',
      nombre: 'Institución',
      tramos: [
        { min: 1, max: 3, precio: 4318, etiqueta: 'x1' },
        { min: 4, max: 7, precio: 4048, etiqueta: 'x4' },
        { min: 8, max: 11, precio: 3779, etiqueta: 'x8' },
        { min: 12, max: 23, precio: 3509, etiqueta: 'x12' },
        { min: 24, max: null, precio: 3239, etiqueta: 'x24' }
      ]
    },
    {
      id: 'institucion_con_ajo',
      nombre: 'Institución con ajo',
      tramos: [
        { min: 1, max: 3, precio: 4387, etiqueta: 'x1' },
        { min: 4, max: 7, precio: 4113, etiqueta: 'x4' },
        { min: 8, max: 11, precio: 3839, etiqueta: 'x8' },
        { min: 12, max: 23, precio: 3565, etiqueta: 'x12' },
        { min: 24, max: null, precio: 3291, etiqueta: 'x24' }
      ]
    },
    {
      id: 'corruptella',
      nombre: 'Corruptella',
      tramos: [
        { min: 1, max: 3, precio: 6023, etiqueta: 'x1' },
        { min: 4, max: 7, precio: 5647, etiqueta: 'x4' },
        { min: 8, max: 11, precio: 5270, etiqueta: 'x8' },
        { min: 12, max: 23, precio: 4894, etiqueta: 'x12' },
        { min: 24, max: null, precio: 4517, etiqueta: 'x24' }
      ]
    }
  ];

  function getTramo(producto, unidades) {
    var u = unidades > 0 ? unidades : 1;
    for (var i = 0; i < producto.tramos.length; i++) {
      var t = producto.tramos[i];
      if (u >= t.min && (t.max === null || u <= t.max)) return t;
    }
    return producto.tramos[producto.tramos.length - 1];
  }

  function getSiguienteTramoHint(producto, unidades) {
    if (!unidades || unidades <= 0) return null;
    var actual = getTramo(producto, unidades);
    var idx = -1;
    for (var i = 0; i < producto.tramos.length; i++) {
      if (producto.tramos[i].etiqueta === actual.etiqueta) { idx = i; break; }
    }
    var siguiente = producto.tramos[idx + 1];
    if (!siguiente) return null;
    return 'Llevando ' + siguiente.min + ', baja a ' + formatARS(siguiente.precio) + ' c/u';
  }

  function formatARS(n) {
    return '$' + n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function buildWhatsAppUrl(detalle, total) {
    var lineas = detalle.map(function (d) {
      return '- ' + d.cantidad + 'x ' + d.nombre + ' (tramo ' + d.etiqueta + ') — ' + formatARS(d.subtotal);
    }).join('\n');
    var msg = '¡Hola! Quiero hacer este pedido a Buonarda:\n\n' + lineas + '\n\nTotal: ' + formatARS(total) + '\n\n¿Me confirmás horario de retiro?';
    return 'https://wa.me/5492616013534?text=' + encodeURIComponent(msg);
  }

  function cargarCarrito() {
    try {
      var raw = window.localStorage.getItem('buonarda_cart');
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {};
  }

  function guardarCarrito(cantidades) {
    try { window.localStorage.setItem('buonarda_cart', JSON.stringify(cantidades)); } catch (e) {}
  }

  var guardado = cargarCarrito();
  var cantidades = {
    institucion: guardado.institucion || 0,
    institucion_con_ajo: guardado.institucion_con_ajo || 0,
    corruptella: guardado.corruptella || 0
  };

  var cartEl = {};
  PRODUCTS.forEach(function (p) {
    cartEl[p.id] = document.querySelector('.card[data-product="' + p.id + '"]');
  });

  var elCarritoVacio = document.getElementById('carrito-vacio');
  var elCarritoLleno = document.getElementById('carrito-lleno');
  var elCarritoLista = document.getElementById('carrito-lista');
  var elCarritoTotal = document.getElementById('carrito-total-monto');
  var elStickyVacio = document.getElementById('sticky-vacio');
  var elStickyLleno = document.getElementById('sticky-lleno');
  var elStickyInfo = document.getElementById('sticky-info');
  var btnPedido = document.getElementById('btn-pedido');
  var btnPedidoSticky = document.getElementById('btn-pedido-sticky');

  var mensajeUrlActual = null;

  function render() {
    var total = 0;
    var detalle = [];
    var totalUnidades = 0;

    PRODUCTS.forEach(function (p) {
      var qty = cantidades[p.id] || 0;
      totalUnidades += qty;
      var tramo = getTramo(p, qty);
      var subtotal = qty * tramo.precio;
      total += subtotal;
      if (qty > 0) {
        detalle.push({
          nombre: p.nombre,
          cantidad: qty,
          etiqueta: tramo.etiqueta,
          subtotal: subtotal,
          subtotalFormateado: formatARS(subtotal)
        });
      }

      var card = cartEl[p.id];
      if (!card) return;
      card.querySelector('[data-field="precio"]').textContent = formatARS(tramo.precio);
      card.querySelector('[data-field="tramo"]').textContent = tramo.etiqueta;
      card.querySelector('[data-field="cantidad"]').textContent = qty;

      var hintEl = card.querySelector('[data-field="hint"]');
      var hint = getSiguienteTramoHint(p, qty);
      if (hint) {
        hintEl.textContent = hint;
        hintEl.hidden = false;
      } else {
        hintEl.hidden = true;
      }

      var subtotalEl = card.querySelector('[data-field="subtotal"]');
      if (qty > 0) {
        subtotalEl.textContent = formatARS(subtotal);
        subtotalEl.hidden = false;
      } else {
        subtotalEl.hidden = true;
      }
    });

    var hayItems = detalle.length > 0;

    if (hayItems) {
      elCarritoVacio.hidden = true;
      elCarritoLleno.hidden = false;

      elCarritoLista.innerHTML = detalle.map(function (d) {
        return '<div class="carrito-linea">' +
          '<span>' + d.cantidad + 'x ' + d.nombre + ' <small>(tramo ' + d.etiqueta + ')</small></span>' +
          '<span class="estructural">' + d.subtotalFormateado + '</span>' +
        '</div>';
      }).join('');

      elCarritoTotal.textContent = formatARS(total);

      elStickyVacio.hidden = true;
      elStickyLleno.hidden = false;
      elStickyInfo.textContent = totalUnidades + ' un. · ' + formatARS(total);

      mensajeUrlActual = buildWhatsAppUrl(detalle, total);
    } else {
      elCarritoVacio.hidden = false;
      elCarritoLleno.hidden = true;
      elStickyVacio.hidden = false;
      elStickyLleno.hidden = true;
      mensajeUrlActual = null;
    }

    guardarCarrito(cantidades);
  }

  function cambiarCantidad(id, delta) {
    var actual = cantidades[id] || 0;
    var nueva = actual + delta;
    if (nueva < 0) nueva = 0;
    cantidades[id] = nueva;
    render();
  }

  PRODUCTS.forEach(function (p) {
    var card = cartEl[p.id];
    if (!card) return;
    card.querySelectorAll('.stepper-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var delta = btn.getAttribute('data-action') === 'inc' ? 1 : -1;
        cambiarCantidad(p.id, delta);
      });
    });
  });

  function abrirWhatsapp() {
    if (mensajeUrlActual) window.open(mensajeUrlActual, '_blank');
  }

  btnPedido.addEventListener('click', abrirWhatsapp);
  btnPedidoSticky.addEventListener('click', abrirWhatsapp);

  render();
})();
