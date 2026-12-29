/* Mi Cartera · Modo "Empezar con Google"
 * Cada persona entra con su cuenta y la app crea SU PROPIA hoja en SU Google Drive.
 * Permiso pedido: drive.file (solo los archivos que crea esta app). Nadie más ve esos datos.
 * La llave pública de Google (ID de cliente) va en GOOGLE_CLIENT_ID; no es secreta.
 */
var GOOGLE_CLIENT_ID = '987829074534-4h290ut1p73nej60ku5hdfj2uc2ind70.apps.googleusercontent.com';
function crearMiGoogle(CLAVE, ALCANCE, conMigrar) {
  var MARCA = { key: 'miCartera', value: 'v1' };
  var cliente = null;

  function cargarGis() {
    if (window.__gisListo) return window.__gisListo;
    var gisListo;
    gisListo = new Promise(function (ok, mal) {
      if (window.google && google.accounts && google.accounts.oauth2) return ok();
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = function () { ok(); }; s.onerror = function () { window.__gisListo = null; mal(new Error('No se pudo abrir el inicio de sesión de Google. Revisa tu internet.')); };
      document.head.appendChild(s);
    });
    window.__gisListo = gisListo;
    return gisListo;
  }
  function estado() { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { return null; } }
  function guardarEstado(e) { localStorage.setItem(CLAVE, JSON.stringify(e)); }
  function activo() { var e = estado(); return !!(e && e.id); }
  function disponible() { return /\.apps\.googleusercontent\.com$/.test(GOOGLE_CLIENT_ID); }
  function tokenVigente() { var e = estado(); return e && e.token && e.vence > Date.now() + 60000 ? e.token : null; }

  /** Debe llamarse desde un toque del usuario (abre la ventana de Google). */
  function entrar(primeraVez) {
    return cargarGis().then(function () {
      return new Promise(function (ok, mal) {
        cliente = google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID, scope: ALCANCE,
          callback: function (r) {
            if (r.error || !r.access_token) return mal(new Error('Google no dio permiso (' + (r.error || 'sin respuesta') + ').'));
            if (google.accounts.oauth2.hasGrantedAllScopes && !google.accounts.oauth2.hasGrantedAllScopes(r, ALCANCE)) return mal(new Error('Falta marcar la casilla de permiso de Google. Vuelve a intentar y márcala.'));
            var e = estado() || {};
            e.token = r.access_token; e.vence = Date.now() + (Number(r.expires_in) || 3600) * 1000;
            guardarEstado(e); ok(e.token);
          },
          error_callback: function (err) { mal(new Error(err && err.type === 'popup_closed' ? 'Cerraste la ventana de Google antes de terminar.' : 'No se pudo abrir la ventana de Google. Permite ventanas emergentes e intenta de nuevo.')); }
        });
        cliente.requestAccessToken({ prompt: primeraVez ? 'consent' : '' });
      });
    });
  }

  function pedir(url, opciones) {
    var t = tokenVigente();
    if (!t) { var x = new Error('Tu sesión de Google terminó.'); x.code = 'google_sesion'; return Promise.reject(x); }
    opciones = opciones || {};
    opciones.headers = Object.assign({ Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, opciones.headers || {});
    return fetch(url, opciones).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401) { var e = estado(); if (e) { e.token = null; guardarEstado(e); } var x = new Error('Tu sesión de Google terminó.'); x.code = 'google_sesion'; throw x; }
        if (!r.ok) { var y = new Error((j.error && j.error.message) || ('Google respondió ' + r.status)); y.code = r.status === 404 ? 'google_sin_hoja' : 'google'; throw y; }
        return j;
      });
    });
  }
  var SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets/';
  function rangoUrl(r) { return encodeURIComponent(r); }

  /** Busca la hoja que esta app creó antes (sirve para otro celular de la misma persona). */
  function buscarHoja() {
    var q = "appProperties has { key='" + MARCA.key + "' and value='" + MARCA.value + "' } and trashed=false";
    return pedir('https://www.googleapis.com/drive/v3/files?pageSize=5&orderBy=createdTime&fields=files(id,name)&q=' + encodeURIComponent(q))
      .then(function (j) { return (j.files || [])[0] || null; });
  }

  function crearHoja(avance) {
    var P = window.PLANTILLA_CARTERA, id;
    avance('Creando tu hoja en tu Google Drive…');
    return pedir('https://www.googleapis.com/drive/v3/files?fields=id', {
      method: 'POST', body: JSON.stringify({ name: 'Mi Cartera', mimeType: 'application/vnd.google-apps.spreadsheet', appProperties: { miCartera: 'v1' } })
    }).then(function (f) {
      id = f.id;
      avance('Preparando las pestañas…');
      return pedir(SHEETS + id + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: P.pestanas() }) });
    }).then(function () {
      avance('Escribiendo fórmulas y precios…');
      return pedir(SHEETS + id + '/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: P.valores() }) });
    }).then(function () {
      return pedir(SHEETS + id + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: P.formatos() }) });
    }).then(function () { localStorage.setItem('miCartera.plantilla.' + id, String(P.VERSION)); return id; });
  }

  /** Flujo completo del botón "Empezar con Google". */
  function empezar(avance) {
    var primera = !estado();
    return entrar(primera).then(function () {
      var e = estado();
      if (e.id) return e.id;
      avance('Buscando si ya tienes una hoja de Mi Cartera…');
      return buscarHoja().then(function (h) { return h ? h.id : crearHoja(avance); }).then(function (id) {
        var e2 = estado(); e2.id = id; guardarEstado(e2); return id;
      });
    });
  }

  /** Hojas creadas con la plantilla 1: agrega Mercado y gráficos para 10 activos. */
  function migrar(id) {
    var P = window.PLANTILLA_CARTERA, k = 'miCartera.plantilla.' + id;
    if (Number(localStorage.getItem(k) || 1) >= P.VERSION) return Promise.resolve();
    return pedir(SHEETS + id + '?fields=sheets.properties(sheetId,title)').then(function (j) {
      var ids = {}; (j.sheets || []).forEach(function (h) { ids[h.properties.title] = h.properties.sheetId; });
      if (ids.Graficos === undefined) return;
      var m = P.migracionV2(ids);
      return pedir(SHEETS + id + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: m.requests }) })
        .then(function () { return pedir(SHEETS + id + '/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: m.data }) }); });
    }).then(function () { localStorage.setItem(k, String(P.VERSION)); });
  }

  function leer(rangos) {
    var id = estado().id;
    return (conMigrar ? migrar(id) : Promise.resolve()).then(function () { return leer2(id, rangos); });
  }
  function leer2(id, rangos) {
    return leer3(id, rangos).catch(function (e) {
      // Hojas sin la pestaña Compras (creadas antes): leer lo demás y devolver Compras vacía.
      if (!rangos.some(function (r) { return /^Compras!/.test(r); })) throw e;
      var otros = rangos.filter(function (r) { return !/^Compras!/.test(r); });
      return leer3(id, otros).then(function (j) { var k = 0; j.valores = rangos.map(function (r) { return /^Compras!/.test(r) ? [] : j.valores[k++]; }); return j; });
    });
  }
  function leer3(id, rangos) {
    var reales = rangos.map(function (r) { return r === '@log8' ? "'Log_Auditoría'!A2:L" : r; });
    var url = SHEETS + id + '/values:batchGet?valueRenderOption=FORMATTED_VALUE&' + reales.map(function (r) { return 'ranges=' + rangoUrl(r); }).join('&');
    return pedir(url).then(function (j) {
      var vs = (j.valueRanges || []).map(function (v) { return v.values || []; });
      return {
        valores: vs.map(function (v, i) { return rangos[i] === '@log8' ? v.slice(-8) : v; }),
        hoja: 'https://docs.google.com/spreadsheets/d/' + id + '/edit',
        logCompleto: vs[rangos.indexOf('@log8')] || []
      };
    });
  }

  function guardar(d) {
    var id = estado().id, data = [];
    d.param.forEach(function (v, i) { if (v !== null && v !== undefined) data.push({ range: 'Parametros!B' + (i + 2), values: [[v]] }); });
    (d.pos || []).forEach(function (x) {
      if (x.simbolo !== undefined) data.push({ range: 'Cartera!A' + x.fila + ':B' + x.fila, values: [[x.simbolo, x.simbolo ? x.moneda : '']] });
      if (x.simbolo === '') { data.push({ range: 'Cartera!C' + x.fila + ':E' + x.fila, values: [['', '', '']] }); data.push({ range: 'Cartera!J' + x.fila, values: [['']] }); return; }
      data.push({ range: 'Cartera!C' + x.fila + ':E' + x.fila, values: [x.valores.slice(0, 3)] });
      data.push({ range: 'Cartera!J' + x.fila, values: [[x.valores[3]]] });
    });
    var hecho = data.length ? pedir(SHEETS + id + '/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: data }) }) : Promise.resolve();
    if (!d.compra) return hecho;
    return hecho.then(function () { return agregarCompra(id, d.compra); });
  }
  /** Historial de compras reales: pestaña Compras (se crea si no existe). */
  function agregarCompra(id, c) {
    var fx = c.moneda === 'USD' ? Number(c.dolar) || 1 : 1;
    var fila = [c.fecha, c.simbolo, c.unidades, c.precio, c.moneda, fx, Math.round(c.unidades * c.precio * fx), c.nota || ''];
    var anexar = function () { return pedir(SHEETS + id + '/values/' + rangoUrl('Compras!A:H') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ values: [fila] }) }); };
    return anexar().catch(function () {
      return pedir(SHEETS + id + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addSheet: { properties: { title: 'Compras', gridProperties: { frozenRowCount: 1 } } } }] }) })
        .then(function () { return pedir(SHEETS + id + '/values/' + rangoUrl('Compras!A1:H1') + '?valueInputOption=RAW', { method: 'PUT', body: JSON.stringify({ values: [['Fecha', 'Simbolo', 'Unidades', 'Precio_Unidad', 'Moneda', 'Dolar_COP', 'Monto_COP', 'Nota']] }) }); })
        .then(anexar);
    });
  }

  function agregarLog(fila) {
    var id = estado().id;
    return pedir(SHEETS + id + '/values/' + rangoUrl("'Log_Auditoría'!A:L") + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',
      { method: 'POST', body: JSON.stringify({ values: [fila] }) });
  }

  function salir() { var e = estado(); if (e && e.token && window.google && google.accounts) { try { google.accounts.oauth2.revoke(e.token, function () { }); } catch (x) { } } localStorage.removeItem(CLAVE); }

  function fijarHoja(id) { var e = estado() || {}; e.id = id; guardarEstado(e); }
  function idHoja() { var e = estado(); return e && e.id; }
  return { disponible: disponible, activo: activo, tokenVigente: tokenVigente, entrar: entrar, empezar: empezar, leer: leer, guardar: guardar, agregarLog: agregarLog, salir: salir, fijarHoja: fijarHoja, idHoja: idHoja, leerRangos: function (r) { return leer2(estado().id, r); } };
}
var MiGoogle = crearMiGoogle('miCartera.google.v1', 'https://www.googleapis.com/auth/drive.file', true);
/* Camino de respaldo para quien ya tiene su hoja (modo enlace): si el enlace deja de responder,
 * la persona entra con Google y la app lee/escribe su hoja directamente. Permiso: solo hojas de cálculo. */
MiGoogle.respaldo = crearMiGoogle('miCartera.respaldo.v1', 'https://www.googleapis.com/auth/spreadsheets', false);
