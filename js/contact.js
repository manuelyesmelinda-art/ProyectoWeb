/**
 * contact.js — Validación accesible del formulario de contacto
 * NexusTech Hardware & Cloud
 *
 *  - Usa la API de validación de restricciones HTML5 (required, type, pattern,
 *    minlength...) y la complementa con mensajes personalizados en español.
 *  - Marca cada campo con aria-invalid y enlaza el error con aria-describedby.
 *  - Valida al salir de cada campo y en vivo una vez que el campo se ha tocado.
 *  - Al enviar con errores muestra un resumen enlazado y mueve el foco a él.
 *  - Simula el envío (estado de carga + mensaje de éxito), sin backend.
 */
(function () {
  'use strict';

  var form = document.getElementById('contact-form');
  if (!form) return;

  // Con JavaScript activo tomamos el control de los mensajes
  form.setAttribute('novalidate', '');

  var summary = document.getElementById('form-summary');
  var success = document.getElementById('form-success');
  var submitBtn = form.querySelector('[type="submit"]');
  var submitLabel = submitBtn ? submitBtn.querySelector('.btn__label') : null;
  var messageField = document.getElementById('mensaje');
  var counter = document.getElementById('mensaje-counter');

  var LABELS = {
    nombre: 'Nombre completo',
    email: 'Correo electrónico',
    telefono: 'Teléfono',
    empresa: 'Empresa',
    asunto: 'Asunto',
    interes: 'Área de interés',
    mensaje: 'Mensaje',
    privacidad: 'Política de privacidad'
  };

  /** Devuelve el mensaje de error de un campo o '' si es válido. */
  function getErrorMessage(field) {
    var v = field.validity;
    var value = (field.value || '').trim();

    // Grupo de radio buttons: se valida a través de su primer elemento
    if (field.type === 'radio') {
      var group = form.querySelectorAll('input[name="' + field.name + '"]');
      var checked = Array.prototype.some.call(group, function (r) { return r.checked; });
      return checked ? '' : 'Selecciona una opción.';
    }

    if (field.type === 'checkbox' && field.required && !field.checked) {
      return 'Debes aceptar la política de privacidad para continuar.';
    }

    if (field.required && value === '') {
      if (field.tagName === 'SELECT') return 'Selecciona una opción de la lista.';
      return 'Este campo es obligatorio.';
    }

    if (value === '') return '';

    if (field.name === 'nombre') {
      if (value.length < 3) return 'Escribe al menos 3 caracteres.';
      if (!/^[A-Za-zÀ-ÖØ-öø-ÿ' .-]+$/.test(value)) return 'Usa solo letras, espacios, apóstrofos o guiones.';
    }

    if (field.name === 'email') {
      // Más estricto que type="email": exige dominio con punto
      if (v.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        return 'Introduce un correo válido, por ejemplo: nombre@empresa.com';
      }
    }

    if (field.name === 'telefono' && (v.patternMismatch || value.replace(/\D/g, '').length < 7)) {
      return 'Introduce un teléfono válido (7 a 15 dígitos; puede empezar por +).';
    }

    if (field.name === 'mensaje' && value.length < 20) {
      return 'El mensaje debe tener al menos 20 caracteres (llevas ' + value.length + ').';
    }

    if (v.tooLong) return 'El texto supera el máximo permitido.';
    if (v.patternMismatch) return 'El formato no es válido.';
    if (!field.checkValidity()) return field.validationMessage || 'Revisa este campo.';
    return '';
  }

  function errorElementFor(field) {
    return document.getElementById(field.name + '-error');
  }

  /** Muestra u oculta el error de un campo. Devuelve true si es válido. */
  function validateField(field) {
    var message = getErrorMessage(field);
    var errorEl = errorElementFor(field);
    var targets = field.type === 'radio'
      ? form.querySelectorAll('input[name="' + field.name + '"]')
      : [field];

    Array.prototype.forEach.call(targets, function (t) {
      if (message) {
        t.setAttribute('aria-invalid', 'true');
        t.classList.remove('is-valid');
      } else {
        t.removeAttribute('aria-invalid');
        if (t.type !== 'radio' && t.type !== 'checkbox' && t.value.trim() !== '') {
          t.classList.add('is-valid');
        } else {
          t.classList.remove('is-valid');
        }
      }
    });

    if (field.type === 'radio') {
      var fieldset = field.closest('fieldset');
      if (fieldset) fieldset.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    if (errorEl) errorEl.textContent = message;
    return !message;
  }

  function getFields() {
    var seenRadio = {};
    return Array.prototype.filter.call(form.elements, function (f) {
      if (!f.name || f.type === 'submit' || f.type === 'reset' || f.disabled) return false;
      if (f.type === 'radio') {
        if (seenRadio[f.name]) return false;
        seenRadio[f.name] = true;
      }
      return true;
    });
  }

  /* --- Validación en vivo --- */
  var touched = {};

  form.addEventListener('focusout', function (e) {
    var f = e.target;
    if (!f.name || f.type === 'radio') return;
    touched[f.name] = true;
    validateField(f);
  });

  form.addEventListener('input', function (e) {
    var f = e.target;
    if (f.name && touched[f.name]) validateField(f);
  });

  form.addEventListener('change', function (e) {
    var f = e.target;
    if (f.type === 'radio' || f.type === 'checkbox' || f.tagName === 'SELECT') {
      touched[f.name] = true;
      validateField(f);
    }
  });

  /* --- Contador de caracteres --- */
  function updateCounter() {
    if (!messageField || !counter) return;
    var max = Number(messageField.getAttribute('maxlength')) || 1000;
    var len = messageField.value.length;
    counter.textContent = len + ' / ' + max + ' caracteres';
    counter.classList.toggle('is-near-limit', len > max * 0.9);
  }
  if (messageField) {
    messageField.addEventListener('input', updateCounter);
    updateCounter();
  }

  /* --- Resumen de errores --- */
  function showSummary(invalidFields) {
    if (!summary) return;
    summary.className = 'alert alert--error';
    summary.innerHTML = '';
    var wrap = document.createElement('div');
    var title = document.createElement('strong');
    title.className = 'alert__title';
    title.textContent = invalidFields.length === 1
      ? 'Hay 1 campo que necesita revisión:'
      : 'Hay ' + invalidFields.length + ' campos que necesitan revisión:';
    wrap.appendChild(title);
    var list = document.createElement('ul');
    invalidFields.forEach(function (f) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + f.id;
      a.textContent = (LABELS[f.name] || f.name) + ': ' + getErrorMessage(f);
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        f.focus();
      });
      li.appendChild(a);
      list.appendChild(li);
    });
    wrap.appendChild(list);
    summary.appendChild(wrap);
    summary.hidden = false;
    summary.focus();
  }

  function hideSummary() {
    if (!summary) return;
    summary.hidden = true;
    summary.innerHTML = '';
  }

  /* --- Envío simulado --- */
  function setLoading(loading) {
    if (!submitBtn) return;
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    submitBtn.setAttribute('aria-busy', String(loading));
    if (submitLabel) submitLabel.textContent = loading ? 'Enviando…' : 'Enviar mensaje';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (success) success.hidden = true;

    var fields = getFields();
    var invalid = fields.filter(function (f) {
      touched[f.name] = true;
      return !validateField(f);
    });

    if (invalid.length) {
      showSummary(invalid);
      return;
    }

    hideSummary();
    setLoading(true);

    var nombre = form.elements.nombre.value.trim().split(' ')[0];

    // Simulación de petición al servidor (1,5 s)
    window.setTimeout(function () {
      setLoading(false);
      form.reset();

      if (success) {
        var ticket = 'NX-' + Date.now().toString(36).toUpperCase().slice(-6);
        success.querySelector('[data-success-name]').textContent = nombre;
        success.querySelector('[data-success-ticket]').textContent = ticket;
        success.hidden = false;
        success.focus();
      }
    }, 1500);
  });

  /* --- Limpiar estados al restablecer (botón «Borrar» o tras el envío) --- */
  form.addEventListener('reset', function () {
    hideSummary();
    touched = {};
    getFields().forEach(function (f) {
      var targets = f.type === 'radio' ? form.querySelectorAll('input[name="' + f.name + '"]') : [f];
      Array.prototype.forEach.call(targets, function (t) {
        t.removeAttribute('aria-invalid');
        t.classList.remove('is-valid');
      });
      var fieldset = f.closest('fieldset');
      if (fieldset) fieldset.removeAttribute('aria-invalid');
      var err = errorElementFor(f);
      if (err) err.textContent = '';
    });
    // El navegador vacía los campos después del evento: actualizar en el siguiente ciclo
    window.setTimeout(updateCounter, 0);
  });
})();
