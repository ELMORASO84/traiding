/* ===================================================================
 * A. CONFIGURACIÓN
 * =================================================================== */
var CONFIG = {
  VERSION_MOTOR: '1.3.0',
  ZONA_HORARIA: 'America/Bogota',
  HOJAS: {
    PARAM: 'Parametros',
    CARTERA: 'Cartera',
    APPS: 'Apps_Inversion',
    NOTICIAS: 'Noticias',
    LOG: 'Log_Auditoría',
    HIST: 'Historial_Precios'
  },
  CARTERA_PRIMERA_FILA: 2,
  CARTERA_ULTIMA_FILA: 21,          // 20 activos como máximo
  TOL_SUMA_PESOS: 0.0001,
  BANDA_ABSOLUTA: 0.05,             // regla 5/25: 5 puntos porcentuales...
  BANDA_RELATIVA: 0.25,             // ...o 25% del peso objetivo, el menor
  UMBRAL_CAIDA_PERFIL: { CONSERVADOR: -0.10, MODERADO: -0.20, CRECIMIENTO: -0.30 },
  UMBRAL_VOL_PERFIL: { CONSERVADOR: 0.15, MODERADO: 0.25, CRECIMIENTO: 0.35 },
  Z_EXTREMO: 2,
  DIAS_SMA: 200,
  DIAS_VOL: 60,
  DIAS_52S: 252,
  MAX_SERIE: 300,
  PROP_HISTERESIS: 'HISTERESIS_V1',
  PROP_ULTIMO_HASH: 'LOG_ULTIMO_HASH_CADENA',
  PROP_FIRMA_SENALES: 'ULTIMA_FIRMA_SENALES',
  PROP_ULTIMA_FECHA_HIST: 'ULTIMA_FECHA_HISTORIAL',
  HASH_GENESIS: 'GENESIS',
  HORA_DISPARADOR: 17,              // 5 p. m. Bogotá (después del cierre de EE. UU.)
  HORA_CORREO_MANANA: 7,            // 7 a. m. Bogotá: resumen diario por correo
  URL_APP: 'https://claude.ai/artifact/5s6pTxA7Z8DjjBQG6RgiPh',
  COLUMNAS_LOG: ['Fecha_Hora_Bogota', 'ID_Ejecucion', 'Tipo', 'Resultado', 'Version_Motor',
    'Hash_Estado', 'Hash_Anterior', 'Hash_Cadena', 'Tasa_USDCOP', 'Precios_Usados',
    'Senales', 'Motivos']
};

/** Claves de la pestaña Parametros (columna A) -> nombre interno. */
var CLAVES_PARAMETROS = {
  Fondo_Emergencia_Completo: 'fondoEmergencia',
  Horizonte_Anios: 'horizonteAnios',
  Perfil_Caidas: 'perfil',
  Aporte_Mensual_COP: 'aporteMensualCOP',
  Efectivo_Pendiente_COP: 'efectivoPendienteCOP',
  USDCOP_Live: 'usdcopLive',
  USDCOP_Respaldo: 'usdcopRespaldo',
  USDCOP_Usada: 'usdcopUsadaHoja',
  USDCOP_Min: 'usdcopMin',
  USDCOP_Max: 'usdcopMax',
  Comision_Fija_COP: 'comisionFijaCOP',
  Comision_Pct: 'comisionPct',
  Spread_Cambiario_Pct: 'spreadPct',
  Impuesto_Ganancia_Pct: 'impuestoPct',
  Umbral_Friccion_Pct: 'umbralFriccionPct',
  Dias_Histeresis: 'diasHisteresis',
  Correo_Destino: 'correo'
};

/* ===================================================================
 * B. UTILIDADES PURAS
 * =================================================================== */

/** true si x es un número real finito (descarta NaN, Infinity, texto). */
function esFinito(x) {
  return typeof x === 'number' && isFinite(x);
}

/** Convierte un valor de celda a número. Texto vacío, "N/D" o "#N/A" => NaN. */
function aNumero(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean' || v === null || v === undefined) return NaN;
  var s = String(v).trim();
  if (s === '' || s.charAt(0) === '#' || s.toUpperCase() === 'N/D') return NaN;
  s = s.replace(/\s/g, '').replace(/[$%]/g, '');
  if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) {
    s = s.replace(/\./g, '').replace(',', '.');      // 1.234,56 -> 1234.56
  } else if (s.indexOf(',') >= 0) {
    s = s.replace(',', '.');                          // 0,05 -> 0.05
  }
  var n = Number(s);
  return n;
}

/** Escapa texto para insertarlo en HTML (correos). */
function escaparHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function suma(arr) {
  var t = 0;
  for (var i = 0; i < arr.length; i++) t += arr[i];
  return t;
}

function promedio(arr) {
  return arr.length ? suma(arr) / arr.length : NaN;
}

/** Desviación estándar MUESTRAL (equivale a DESVEST / STDEV). */
function desvestMuestral(arr) {
  var n = arr.length;
  if (n < 2) return NaN;
  var m = promedio(arr);
  var acc = 0;
  for (var i = 0; i < n; i++) acc += (arr[i] - m) * (arr[i] - m);
  return Math.sqrt(acc / (n - 1));
}

function pad2(n) {
  return (n < 10 ? '0' : '') + n;
}

/** 'YYYY-MM-DD' -> milisegundos UTC (medianoche). Lanza error si es inválida. */
function parseISO(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) throw new Error('Fecha inválida: ' + s);
  var ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isoDesdeMs(ms) !== s) throw new Error('Fecha inexistente: ' + s);
  return ms;
}

function isoDesdeMs(ms) {
  var d = new Date(ms);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}

/** Día hábil = lunes a viernes (no descuenta festivos; ver supuestos). */
function esDiaHabil(fechaISO) {
  var dow = new Date(parseISO(fechaISO)).getUTCDay();
  return dow !== 0 && dow !== 6;
}

function diaHabilAnterior(fechaISO) {
  var ms = parseISO(fechaISO);
  do {
    ms -= 86400000;
  } while (!esDiaHabil(isoDesdeMs(ms)));
  return isoDesdeMs(ms);
}

function esPrimerDiaHabilDelMes(fechaISO) {
  return esDiaHabil(fechaISO) && diaHabilAnterior(fechaISO).slice(0, 7) !== fechaISO.slice(0, 7);
}

/** Formato de pesos colombianos sin depender de la configuración regional: $ 1.234.567 */
function formatoCOP(n) {
  if (!esFinito(n)) return 'N/D';
  var neg = n < 0;
  var entero = String(Math.round(Math.abs(n)));
  var out = '';
  for (var i = 0; i < entero.length; i++) {
    if (i > 0 && (entero.length - i) % 3 === 0) out += '.';
    out += entero.charAt(i);
  }
  return (neg ? '-' : '') + '$ ' + out;
}

/** 0.1234 -> "12,3 %" (coma decimal, estilo Colombia). */
function formatoPct(x, decimales) {
  if (!esFinito(x)) return 'N/D';
  var d = decimales === undefined ? 1 : decimales;
  return formatoNum(x * 100, d) + ' %';
}

/** 1234.5 -> "1.234,50": punto para miles y coma para decimales (Colombia). */
function formatoNum(x, decimales) {
  if (!esFinito(x)) return 'N/D';
  var d = decimales === undefined ? 2 : decimales;
  var partes = Math.abs(x).toFixed(d).split('.');
  var entero = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (x < 0 ? '-' : '') + entero + (partes[1] ? ',' + partes[1] : '');
}

/** JSON con claves ordenadas: misma información => mismo texto => mismo hash. */
function jsonCanonico(valor) {
  if (valor === null || valor === undefined) return 'null';
  if (typeof valor === 'number') return esFinito(valor) ? JSON.stringify(valor) : 'null';
  if (typeof valor === 'string' || typeof valor === 'boolean') return JSON.stringify(valor);
  if (Array.isArray(valor)) {
    return '[' + valor.map(jsonCanonico).join(',') + ']';
  }
  if (typeof valor === 'object') {
    var claves = Object.keys(valor).sort();
    return '{' + claves.filter(function (k) { return valor[k] !== undefined; })
      .map(function (k) { return JSON.stringify(k) + ':' + jsonCanonico(valor[k]); }).join(',') + '}';
  }
  return 'null';
}

/* ===================================================================
 * C. MOTOR CUANTITATIVO PURO
 * =================================================================== */

/** Regla híbrida 5/25: tolerancia = MIN(5 pp ; 25% del peso objetivo). */
function toleranciaHibrida(wObj) {
  return Math.min(CONFIG.BANDA_ABSOLUTA, CONFIG.BANDA_RELATIVA * wObj);
}

/** Zona según bandas. Comparaciones estrictas, como en la especificación. */
function clasificarZona(wActual, wObj, tol) {
  if (wActual > wObj + tol) return 'SOBREPESO';
  if (wActual < wObj - tol) return 'SUBPESO';
  return 'EN_BANDA';
}

/* ---------------- CAPA 0: INTEGRIDAD DE DATOS ---------------- */

/**
 * Valida parámetros y cartera. Devuelve {ok, errores[], advertencias[], tasa, fuenteTasa}.
 * Cualquier error aborta las sugerencias del día.
 */
function validarIntegridad(p, activos) {
  var errores = [];
  var advertencias = [];
  var tasa = NaN;
  var fuenteTasa = null;

  if (!p) {
    return { ok: false, errores: ['No se pudieron leer los parámetros.'], advertencias: [], tasa: NaN, fuenteTasa: null };
  }
  Object.keys(CLAVES_PARAMETROS).forEach(function (clave) {
    var interno = CLAVES_PARAMETROS[clave];
    if (!(interno in p) && interno !== 'usdcopUsadaHoja' && interno !== 'correo' && interno !== 'usdcopLive') {
      errores.push('Falta el parámetro "' + clave + '" en la pestaña Parametros.');
    }
  });

  if (p.fondoEmergencia !== 'SI' && p.fondoEmergencia !== 'NO') {
    errores.push('Fondo_Emergencia_Completo debe ser SI o NO (valor: "' + p.fondoEmergencia + '").');
  }
  if (!(p.perfil in CONFIG.UMBRAL_CAIDA_PERFIL)) {
    errores.push('Perfil_Caidas debe ser CONSERVADOR, MODERADO o CRECIMIENTO (valor: "' + p.perfil + '").');
  }
  if (!esFinito(p.horizonteAnios) || p.horizonteAnios <= 0 || p.horizonteAnios > 80) {
    errores.push('Horizonte_Anios debe ser un número entre 0 y 80.');
  }
  ['aporteMensualCOP', 'efectivoPendienteCOP', 'comisionFijaCOP'].forEach(function (k) {
    if (!esFinito(p[k]) || p[k] < 0) errores.push('El parámetro ' + k + ' debe ser un número >= 0 (valor: ' + p[k] + ').');
  });
  ['comisionPct', 'spreadPct', 'impuestoPct'].forEach(function (k) {
    if (!esFinito(p[k]) || p[k] < 0 || p[k] >= 1) errores.push('El parámetro ' + k + ' debe estar entre 0 % y 99,99 % (valor: ' + p[k] + ').');
  });
  if (!esFinito(p.umbralFriccionPct) || p.umbralFriccionPct <= 0 || p.umbralFriccionPct >= 1) {
    errores.push('Umbral_Friccion_Pct debe estar entre 0 % y 100 % sin incluirlos.');
  }
  if (!esFinito(p.diasHisteresis) || Math.floor(p.diasHisteresis) !== p.diasHisteresis ||
      p.diasHisteresis < 1 || p.diasHisteresis > 30) {
    errores.push('Dias_Histeresis debe ser un entero entre 1 y 30.');
  }

  // Tasa USD/COP: la tasa en vivo, si existe, DEBE estar en rango; si no existe se usa el respaldo.
  var min = p.usdcopMin, max = p.usdcopMax;
  if (!esFinito(min) || !esFinito(max) || min <= 0 || max <= min) {
    errores.push('USDCOP_Min y USDCOP_Max deben ser números positivos con Min < Max.');
  } else if (esFinito(p.usdcopLive)) {
    if (p.usdcopLive < min || p.usdcopLive > max) {
      errores.push('La tasa USD/COP en vivo (' + p.usdcopLive + ') está fuera del rango razonable [' + min + ' ; ' + max + ']. Posible dato corrupto.');
    } else {
      tasa = p.usdcopLive;
      fuenteTasa = 'LIVE';
    }
  } else if (esFinito(p.usdcopRespaldo) && p.usdcopRespaldo >= min && p.usdcopRespaldo <= max) {
    tasa = p.usdcopRespaldo;
    fuenteTasa = 'MANUAL';
    advertencias.push('GOOGLEFINANCE no entregó la tasa USD/COP; se usa la tasa manual de respaldo (' + p.usdcopRespaldo + '). Actualízala si es vieja.');
  } else {
    errores.push('No hay tasa USD/COP válida: falló la tasa en vivo y la de respaldo está vacía o fuera de rango.');
  }

  // Cartera
  if (!activos || activos.length === 0) {
    errores.push('La pestaña Cartera no tiene activos.');
  } else {
    var vistos = {};
    var sumaW = 0;
    activos.forEach(function (a) {
      var id = 'Fila ' + a.fila + ' (' + (a.simbolo || 'sin símbolo') + ')';
      if (!a.simbolo) errores.push(id + ': falta el símbolo.');
      if (vistos[a.simbolo]) errores.push(id + ': símbolo repetido.');
      vistos[a.simbolo] = true;
      if (a.moneda !== 'USD' && a.moneda !== 'COP') errores.push(id + ': la moneda debe ser USD o COP.');
      if (!esFinito(a.unidades) || a.unidades < 0) errores.push(id + ': unidades inválidas (NaN o negativas).');
      if (!esFinito(a.precio) || a.precio <= 0) errores.push(id + ': precio actual inválido (' + a.precio + '). Debe ser > 0.');
      if (a.unidades > 0 && (!esFinito(a.precioPromedio) || a.precioPromedio <= 0)) {
        errores.push(id + ': tienes unidades pero el precio promedio de compra no es > 0.');
      }
      if (!esFinito(a.wObj) || a.wObj < 0 || a.wObj > 1) errores.push(id + ': peso objetivo inválido (debe estar entre 0 % y 100 %).');
      else sumaW += a.wObj;
      if (a.fuente === 'MANUAL') advertencias.push(id + ': se usa precio MANUAL de respaldo. Verifica que esté actualizado.');
    });
    if (Math.abs(sumaW - 1) > CONFIG.TOL_SUMA_PESOS) {
      errores.push('Los pesos objetivo suman ' + formatoPct(sumaW, 4) + ' y deben sumar 100 % (tolerancia 0,01 %).');
    }
  }
  return { ok: errores.length === 0, errores: errores, advertencias: advertencias, tasa: tasa, fuenteTasa: fuenteTasa };
}

/** Valor en COP y pesos actuales. Cartera vacía (V=0) => todos los pesos en 0. */
function calcularValores(activos, tasa) {
  var conValor = activos.map(function (a) {
    var fx = a.moneda === 'USD' ? tasa : 1;
    return { a: a, valorCOP: a.unidades * a.precio * fx };
  });
  var vTotal = suma(conValor.map(function (x) { return x.valorCOP; }));
  return {
    vTotal: vTotal,
    filas: conValor.map(function (x) {
      return { valorCOP: x.valorCOP, wActual: vTotal > 0 ? x.valorCOP / vTotal : 0 };
    })
  };
}

/* ---------------- CAPA 2: BANDAS + HISTÉRESIS ---------------- */

function estadoPorHisteresis(s, N) {
  if (s.zona !== 'EN_BANDA' && s.contador >= N) {
    return s.zona === 'SOBREPESO' ? 'REVISAR_RECORTE' : 'REVISAR_APORTE';
  }
  return 'MANTENER';
}

/**
 * Actualiza el contador de persistencia de un activo.
 * prev = {zona, contador, ultimaFecha, anterior} o null.
 * - Fines de semana: no cambia nada.
 * - Varias ejecuciones el mismo día: se recalcula desde el estado de ayer (idempotente: la última manda).
 * - Solo cuenta días hábiles CONSECUTIVOS: si se saltó un día hábil, el contador reinicia en 1.
 */
function actualizarHisteresis(prev, zona, fechaISO, N) {
  var vacio = { zona: 'EN_BANDA', contador: 0, ultimaFecha: null };
  var base = prev ? { zona: prev.zona, contador: prev.contador, ultimaFecha: prev.ultimaFecha, anterior: prev.anterior || null } : vacio;

  if (!esDiaHabil(fechaISO)) {
    var igual = { zona: base.zona, contador: base.contador, ultimaFecha: base.ultimaFecha, anterior: base.anterior || null };
    return { estado: igual, senal: estadoPorHisteresis(igual, N), motivo: 'Hoy no es día hábil: el contador no avanza.' };
  }
  if (base.ultimaFecha === fechaISO) {
    base = base.anterior ? { zona: base.anterior.zona, contador: base.anterior.contador, ultimaFecha: base.anterior.ultimaFecha } : vacio;
  }
  var anterior = { zona: base.zona, contador: base.contador, ultimaFecha: base.ultimaFecha };
  var nuevo;
  var motivo;
  if (zona === 'EN_BANDA') {
    nuevo = { zona: 'EN_BANDA', contador: 0, ultimaFecha: fechaISO, anterior: anterior };
    motivo = 'Dentro de la banda: contador en 0.';
  } else {
    var consecutivo = base.zona === zona && base.contador > 0 && base.ultimaFecha === diaHabilAnterior(fechaISO);
    var c = consecutivo ? base.contador + 1 : 1;
    nuevo = { zona: zona, contador: c, ultimaFecha: fechaISO, anterior: anterior };
    motivo = zona + ' día ' + c + ' de ' + N + (consecutivo ? '' : ' (inicia o reinicia conteo)') + '.';
  }
  return { estado: nuevo, senal: estadoPorHisteresis(nuevo, N), motivo: motivo };
}

/* ---------------- CAPA 3: REPARTO EXACTO DEL APORTE (SIN VENTAS) ---------------- */

/**
 * d_i = MAX(0 ; w_obj_i * (V_total + C) - V_i); a_i = C * d_i / SUM(d_j).
 * Trabaja en pesos enteros: piso de cada a_i y el residuo va al MAYOR déficit
 * (empate: el primero en la lista). Garantiza SUM(a_i) == C exactamente.
 * permitidos: objeto {simbolo:true} para limitar a quién se asigna (capa 4), o null.
 */
function repartirAporte(items, C, permitidos) {
  var Cint = Math.round(C);
  var vTotal = suma(items.map(function (it) { return it.valorCOP; }));
  var deficits = items.map(function (it) {
    return Math.max(0, it.wObj * (vTotal + Cint) - it.valorCOP);
  });
  var elegible = items.map(function (it, i) {
    return deficits[i] > 0 && (!permitidos || permitidos[it.simbolo] === true);
  });
  var D = 0;
  for (var i = 0; i < items.length; i++) if (elegible[i]) D += deficits[i];
  var montos = items.map(function () { return 0; });
  if (Cint <= 0 || D <= 0) {
    return { montos: montos, deficits: deficits, C: Cint, asignado: 0, sinDestino: Math.max(0, Cint), residuo: 0, indiceResiduo: -1 };
  }
  for (var j = 0; j < items.length; j++) {
    if (elegible[j]) montos[j] = Math.floor(Cint * deficits[j] / D);
  }
  var residuo = Cint - suma(montos);
  var idx = -1;
  for (var k = 0; k < items.length; k++) {
    if (elegible[k] && (idx < 0 || deficits[k] > deficits[idx])) idx = k;
  }
  montos[idx] += residuo;
  // Guarda contra errores de coma flotante extremos (residuo negativo mayor que el monto).
  if (montos[idx] < 0) {
    var falta = -montos[idx];
    montos[idx] = 0;
    for (var m = 0; m < items.length && falta > 0; m++) {
      var quita = Math.min(falta, montos[m]);
      montos[m] -= quita;
      falta -= quita;
    }
  }
  return { montos: montos, deficits: deficits, C: Cint, asignado: suma(montos), sinDestino: 0, residuo: residuo, indiceResiduo: idx };
}

/* ---------------- CAPA 4: FRICCIÓN (COSTOS) ---------------- */

/** Costo estimado de una compra de `monto` COP. El spread solo aplica a activos en USD. */
function costoCompra(monto, moneda, p) {
  var fija = p.comisionFijaCOP;
  var pct = monto * p.comisionPct;
  var spread = moneda === 'USD' ? monto * p.spreadPct : 0;
  var total = fija + pct + spread;
  return { fija: fija, porcentual: pct, spread: spread, total: total, ratio: monto > 0 ? total / monto : Infinity };
}

/**
 * Reparte el aporte y descarta, uno a la vez, el activo cuya compra tenga la peor
 * fricción por encima del umbral; redistribuye entre los que quedan. Determinista.
 */
function repartirConFriccion(items, C, p) {
  var permitidos = {};
  items.forEach(function (it) { permitidos[it.simbolo] = true; });
  var excluidos = [];
  var r;
  for (var vuelta = 0; vuelta <= items.length; vuelta++) {
    r = repartirAporte(items, C, permitidos);
    var peor = -1;
    var peorRatio = -1;
    for (var i = 0; i < items.length; i++) {
      if (r.montos[i] <= 0) continue;
      var cst = costoCompra(r.montos[i], items[i].moneda, p);
      if (cst.ratio > p.umbralFriccionPct && cst.ratio > peorRatio) {
        peor = i;
        peorRatio = cst.ratio;
      }
    }
    if (peor < 0) break;
    excluidos.push({ simbolo: items[peor].simbolo, montoPropuesto: r.montos[peor], ratio: peorRatio });
    permitidos[items[peor].simbolo] = false;
  }
  return { reparto: r, excluidos: excluidos };
}

/** Evalúa si vender el exceso de un activo en sobrepeso vale la pena después de costos e impuestos. */
function evaluarRecorte(a, valorCOP, wActual, vTotal, tasa, p) {
  var fx = a.moneda === 'USD' ? tasa : 1;
  var exceso = Math.max(0, (wActual - a.wObj) * vTotal);
  var unidadesVenta = a.precio > 0 ? Math.min(a.unidades, exceso / (a.precio * fx)) : 0;
  var gananciaCOP = Math.max(0, unidadesVenta * (a.precio - a.precioPromedio) * fx);
  var impuesto = gananciaCOP * p.impuestoPct;
  var comision = exceso > 0 ? p.comisionFijaCOP + exceso * p.comisionPct : 0;
  var spread = a.moneda === 'USD' ? exceso * p.spreadPct : 0;
  var total = impuesto + comision + spread;
  var ratio = exceso > 0 ? total / exceso : Infinity;
  return {
    montoVentaCOP: exceso, unidadesVenta: unidadesVenta, gananciaRealizadaCOP: gananciaCOP,
    impuestoCOP: impuesto, comisionCOP: comision, spreadCOP: spread, costoTotalCOP: total,
    ratio: ratio, viable: exceso > 0 && ratio <= p.umbralFriccionPct
  };
}

/* ---------------- CAPA 5: CONTEXTO DE RIESGO (INFORMATIVO) ---------------- */

/** Indicadores desde una serie de cierres propia (orden cronológico). null = datos insuficientes. */
function indicadoresDesdeSerie(cierres, precioActual) {
  var c = cierres.filter(function (x) { return esFinito(x) && x > 0; });
  var n = c.length;
  var out = { sma200: null, max52: null, vol60: null, z: null, n: n };
  if (n >= CONFIG.DIAS_SMA) {
    var u = c.slice(n - CONFIG.DIAS_SMA);
    out.sma200 = promedio(u);
    var sd = desvestMuestral(u);
    if (sd > 0 && esFinito(precioActual)) out.z = (precioActual - out.sma200) / sd;
  }
  if (n >= CONFIG.DIAS_52S) {
    out.max52 = Math.max.apply(null, c.slice(n - CONFIG.DIAS_52S));
  }
  if (n >= CONFIG.DIAS_VOL + 1) {
    var w = c.slice(n - (CONFIG.DIAS_VOL + 1));
    var r = [];
    for (var i = 1; i < w.length; i++) r.push(Math.log(w[i] / w[i - 1]));
    out.vol60 = desvestMuestral(r) * Math.sqrt(252);
  }
  return out;
}

/** Prefiere el valor de la hoja; si no es numérico usa el de la serie propia. */
function elegirIndicadores(a, serie) {
  var propio = indicadoresDesdeSerie(serie || [], a.precio);
  function elegir(hoja, propioVal) {
    if (esFinito(hoja)) return { valor: hoja, fuente: 'HOJA' };
    if (esFinito(propioVal)) return { valor: propioVal, fuente: 'HISTORIAL_PROPIO' };
    return { valor: null, fuente: 'N/D' };
  }
  var sma = elegir(a.sma200Hoja, propio.sma200);
  var max = elegir(a.max52Hoja, propio.max52);
  var maxValor = max.valor !== null ? Math.max(max.valor, a.precio) : null;
  var dd = maxValor !== null ? a.precio / maxValor - 1 : null;
  var vol = elegir(a.vol60Hoja, propio.vol60);
  var z = elegir(a.zHoja, propio.z);
  return {
    sma200: sma.valor, max52: maxValor, drawdown: dd, vol60: vol.valor, z: z.valor,
    fuentes: { sma200: sma.fuente, max52: max.fuente, vol60: vol.fuente, z: z.fuente }
  };
}

function alertasContexto(ind, precio, perfil) {
  var al = [];
  if (ind.drawdown !== null && ind.drawdown <= CONFIG.UMBRAL_CAIDA_PERFIL[perfil]) al.push('CAIDA_FUERTE');
  if (ind.z !== null && ind.z >= CONFIG.Z_EXTREMO) al.push('PRECIO_MUY_ALTO_VS_PROMEDIO');
  if (ind.z !== null && ind.z <= -CONFIG.Z_EXTREMO) al.push('PRECIO_MUY_BAJO_VS_PROMEDIO');
  if (ind.sma200 !== null && precio < ind.sma200) al.push('BAJO_PROMEDIO_200');
  if (ind.vol60 !== null && ind.vol60 > CONFIG.UMBRAL_VOL_PERFIL[perfil]) al.push('MUY_VOLATIL');
  return al;
}

/* ---------------- MOTOR COMPLETO (CAPAS 0-6) ---------------- */

/**
 * entrada = {params, activos, histPrev, series, fechaISO}
 *   activos[i] = {fila, simbolo, moneda, unidades, precioPromedio, precio, fuente, wObj,
 *                 sma200Hoja, max52Hoja, vol60Hoja, zHoja}
 * Devuelve un objeto serializable con todo el resultado. No toca Google.
 */
function motorPuro(entrada) {
  var p = entrada.params;
  var fechaISO = entrada.fechaISO;
  var histPrev = entrada.histPrev || {};
  var series = entrada.series || {};
  var salida = {
    ok: false, version: CONFIG.VERSION_MOTOR, fechaISO: fechaISO, errores: [], advertencias: [],
    mensajesGlobales: [], tasa: null, fuenteTasa: null, vTotal: 0, activos: [], aporte: null,
    histNuevo: histPrev, resumen: null
  };

  // ---- CAPA 0: integridad ----
  var v = validarIntegridad(p, entrada.activos);
  salida.advertencias = v.advertencias;
  if (!v.ok) {
    salida.errores = v.errores;
    salida.activos = (entrada.activos || []).map(function (a) {
      return { fila: a.fila, simbolo: a.simbolo, estadoFinal: 'ERROR_DATOS', explicacion: 'Hoy no hay sugerencias: hay un problema con los datos.' };
    });
    salida.resumen = resumenGlobal(salida, p);
    return salida;
  }
  var tasa = v.tasa;
  salida.tasa = tasa;
  salida.fuenteTasa = v.fuenteTasa;
  var activos = entrada.activos;
  var N = p.diasHisteresis;

  var val = calcularValores(activos, tasa);
  salida.vTotal = val.vTotal;
  var C = Math.round(p.aporteMensualCOP + p.efectivoPendienteCOP);

  // ---- CAPA 1: liquidez ----
  var bloqueoLiquidez = p.fondoEmergencia === 'NO';

  // ---- CAPA 3 + 4: reparto del aporte con filtro de fricción ----
  var items = activos.map(function (a, i) {
    return { simbolo: a.simbolo, moneda: a.moneda, valorCOP: val.filas[i].valorCOP, wObj: a.wObj };
  });
  var repartoBase = repartirAporte(items, C, null);
  var conFriccion = bloqueoLiquidez ? null : repartirConFriccion(items, C, p);
  var montosFinales = bloqueoLiquidez ? items.map(function () { return 0; }) : conFriccion.reparto.montos;
  salida.aporte = {
    C: C,
    bloqueado: bloqueoLiquidez,
    asignaciones: items.map(function (it, i) {
      var m = montosFinales[i];
      return {
        simbolo: it.simbolo, deficitCOP: repartoBase.deficits[i], montoSinFriccion: repartoBase.montos[i],
        montoCOP: m, costo: m > 0 ? costoCompra(m, it.moneda, p) : null
      };
    }),
    excluidosPorFriccion: bloqueoLiquidez ? [] : conFriccion.excluidos,
    efectivoSinInvertir: bloqueoLiquidez ? C : C - suma(montosFinales),
    sumaAsignada: suma(montosFinales),
    residuoRedondeoAl: (!bloqueoLiquidez && conFriccion.reparto.indiceResiduo >= 0) ? items[conFriccion.reparto.indiceResiduo].simbolo : null
  };

  // ---- CAPA 2 + 5 + decisión por activo ----
  var histNuevo = {};
  Object.keys(histPrev).forEach(function (k) { histNuevo[k] = histPrev[k]; });
  salida.activos = activos.map(function (a, i) {
    var f = val.filas[i];
    var tol = toleranciaHibrida(a.wObj);
    var zona = clasificarZona(f.wActual, a.wObj, tol);
    var h = actualizarHisteresis(histPrev[a.simbolo] || null, zona, fechaISO, N);
    histNuevo[a.simbolo] = h.estado;
    var recorte = zona === 'SOBREPESO' ? evaluarRecorte(a, f.valorCOP, f.wActual, val.vTotal, tasa, p) : null;
    var ind = elegirIndicadores(a, series[a.simbolo]);
    var alertas = alertasContexto(ind, a.precio, p.perfil);

    var estadoFinal;
    var motivo;
    if (h.senal === 'REVISAR_RECORTE') {
      if (recorte && recorte.viable) {
        estadoFinal = 'REVISAR_RECORTE';
        motivo = 'Sobrepeso confirmado ' + h.estado.contador + '/' + N + ' días; costo de vender ' + formatoPct(recorte.ratio, 2) + ' <= umbral ' + formatoPct(p.umbralFriccionPct, 2) + '.';
      } else {
        estadoFinal = bloqueoLiquidez ? 'BLOQUEADO_LIQUIDEZ' : 'MANTENER';
        motivo = 'Sobrepeso confirmado, pero vender cuesta ' + (recorte ? formatoPct(recorte.ratio, 2) : 'N/D') + ' > umbral ' + formatoPct(p.umbralFriccionPct, 2) + ': se corrige con aportes.';
      }
    } else if (bloqueoLiquidez) {
      estadoFinal = 'BLOQUEADO_LIQUIDEZ';
      motivo = 'Fondo de emergencia = NO: compras bloqueadas. ' + h.motivo;
    } else if (h.senal === 'REVISAR_APORTE') {
      estadoFinal = 'REVISAR_APORTE';
      motivo = 'Subpeso confirmado ' + h.estado.contador + '/' + N + ' días hábiles consecutivos.';
    } else {
      estadoFinal = 'MANTENER';
      motivo = h.motivo;
    }

    var r = {
      fila: a.fila, simbolo: a.simbolo, moneda: a.moneda, unidades: a.unidades, precio: a.precio, fuente: a.fuente,
      valorCOP: f.valorCOP, wActual: f.wActual, wObj: a.wObj, tolerancia: tol, desviacion: f.wActual - a.wObj,
      zona: zona, contador: h.estado.contador, diasRequeridos: N, senalHisteresis: h.senal,
      estadoFinal: estadoFinal, motivo: motivo, recorte: recorte, indicadores: ind, alertas: alertas,
      compraCOP: salida.aporte.asignaciones[i].montoCOP,
      excluidoPorFriccion: salida.aporte.excluidosPorFriccion.filter(function (e) { return e.simbolo === a.simbolo; })[0] || null
    };
    r.explicacion = explicarActivo(r, p, bloqueoLiquidez);
    return r;
  });
  salida.histNuevo = histNuevo;
  salida.ok = true;

  // ---- Mensajes globales ----
  if (val.vTotal === 0) {
    salida.mensajesGlobales.push('Aún no tienes inversiones registradas. Cuando compres, anota las unidades y el precio de compra en la app (sección Ajustes) o en tu hoja.');
  }
  if (bloqueoLiquidez) salida.mensajesGlobales.push(textoLiquidez());
  if (p.horizonteAnios < 3) {
    salida.mensajesGlobales.push('Tu horizonte es de ' + formatoNum(p.horizonteAnios, 1) + ' años. Las acciones pueden tardar varios años en recuperarse de una caída; el dinero que necesitarás pronto no debería estar aquí.');
  }
  if (salida.aporte.efectivoSinInvertir > 0 && !bloqueoLiquidez) {
    salida.mensajesGlobales.push('Este mes quedan ' + formatoCOP(salida.aporte.efectivoSinInvertir) + ' sin invertir porque las comisiones serían demasiado altas para montos tan pequeños. Guárdalos y súmalos en "Efectivo_Pendiente_COP" el próximo mes.');
  }
  salida.resumen = resumenGlobal(salida, p);
  return salida;
}

/* ===================================================================
 * D. EXPLICACIONES EN LENGUAJE SENCILLO (puras)
 * =================================================================== */

function textoLiquidez() {
  return 'Compras en pausa: primero completa tu fondo de emergencia (entre 3 y 6 meses de tus gastos, en una cuenta segura y disponible). ' +
    'Si inviertes ese dinero y te llega un imprevisto, podrías verte obligado a vender justo cuando la bolsa está abajo y perder plata. ' +
    'Cuando lo tengas completo, cambia "Fondo_Emergencia_Completo" a SI.';
}

function explicarActivo(r, p, bloqueo) {
  var partes = [];
  var nombre = r.simbolo;
  partes.push(nombre + ' es el ' + formatoPct(r.wActual) + ' de tu cartera; tu meta es ' + formatoPct(r.wObj) +
    ' (margen permitido: ±' + formatoPct(r.tolerancia) + ').');

  if (r.zona === 'EN_BANDA') {
    partes.push('Está dentro del margen. No hay que hacer nada con lo que ya tienes.');
  } else {
    var dir = r.zona === 'SUBPESO' ? 'por debajo' : 'por encima';
    if (r.senalHisteresis === 'MANTENER') {
      partes.push('Está ' + dir + ' del margen, pero esperamos ' + r.diasRequeridos + ' días hábiles seguidos para confirmar (van ' + r.contador +
        '). Así no reaccionamos al ruido de un solo día.');
    }
  }

  if (r.estadoFinal === 'REVISAR_APORTE') {
    partes.push('Lleva ' + r.contador + ' días hábiles por debajo de la meta. La forma más barata de corregirlo es poner aquí tu próximo aporte, sin vender nada.');
  }
  if (r.recorte && r.senalHisteresis === 'REVISAR_RECORTE') {
    if (r.estadoFinal === 'REVISAR_RECORTE') {
      partes.push('Lleva ' + r.contador + ' días pesando demasiado. Vender cerca de ' + formatoCOP(r.recorte.montoVentaCOP) +
        ' lo devolvería a la meta. Costo estimado (comisiones, cambio e impuestos): ' + formatoCOP(r.recorte.costoTotalCOP) +
        ' (' + formatoPct(r.recorte.ratio, 2) + '). Es solo algo para revisar: tú decides y lo haces en tu app.');
    } else {
      partes.push('Pesa más que la meta, pero vender costaría ' + formatoPct(r.recorte.ratio, 2) + ' (tu límite es ' + formatoPct(p.umbralFriccionPct, 2) +
        '). Es mejor corregirlo poco a poco poniendo tus próximos aportes en los otros activos.');
    }
  }

  if (bloqueo) {
    partes.push('Este mes no compres: primero tu fondo de emergencia.');
  } else if (r.compraCOP > 0) {
    var costo = costoCompra(r.compraCOP, r.moneda, p);
    partes.push('Plan de este mes: compra aproximadamente ' + formatoCOP(r.compraCOP) + ' (costo estimado ' + formatoCOP(costo.total) + ', ' + formatoPct(costo.ratio, 2) + ').');
  } else if (r.excluidoPorFriccion) {
    partes.push('Este mes no compres aquí: con ' + formatoCOP(r.excluidoPorFriccion.montoPropuesto) + ' la comisión se llevaría el ' +
      formatoPct(r.excluidoPorFriccion.ratio, 2) + ' (tu límite es ' + formatoPct(p.umbralFriccionPct, 2) + '). Junta más y compra luego.');
  } else {
    partes.push('Este mes no le toca compra: ya está en su meta o por encima.');
  }

  var ctx = r.alertas.map(function (a) { return textoAlerta(a, r, p); });
  if (ctx.length) partes.push('Contexto (no es una señal de compra ni de venta): ' + ctx.join(' '));
  return partes.join(' ');
}

function textoAlerta(codigo, r, p) {
  var ind = r.indicadores;
  switch (codigo) {
    case 'CAIDA_FUERTE':
      return 'Está ' + formatoPct(-ind.drawdown) + ' por debajo de su máximo del último año, una caída grande para un perfil ' + p.perfil.toLowerCase() +
        '. Que haya caído no significa que vaya a seguir cayendo ni que vaya a subir.';
    case 'PRECIO_MUY_ALTO_VS_PROMEDIO':
      return 'El precio está inusualmente por encima de su promedio de 200 días (puntaje Z ' + formatoNum(ind.z, 2) + ').';
    case 'PRECIO_MUY_BAJO_VS_PROMEDIO':
      return 'El precio está inusualmente por debajo de su promedio de 200 días (puntaje Z ' + formatoNum(ind.z, 2) + ').';
    case 'BAJO_PROMEDIO_200':
      return 'Cotiza por debajo de su promedio de los últimos 200 días.';
    case 'MUY_VOLATIL':
      return 'Se ha movido mucho últimamente (volatilidad anual ' + formatoPct(ind.vol60) + '); espera subidas y bajadas fuertes.';
    default:
      return '';
  }
}

function resumenGlobal(salida, p) {
  if (!salida.ok) {
    return {
      nivel: 'ROJO', titulo: 'Fallo técnico: hoy no hay sugerencias',
      texto: 'Algún dato no pasó los controles de calidad, así que el sistema prefiere no sugerir nada. Revisa la lista de errores y corrige la hoja.'
    };
  }
  if (p.fondoEmergencia === 'NO') {
    return { nivel: 'ROJO', titulo: 'Primero tu colchón de emergencia', texto: textoLiquidez() };
  }
  var revisar = salida.activos.filter(function (a) { return a.estadoFinal === 'REVISAR_APORTE' || a.estadoFinal === 'REVISAR_RECORTE'; });
  var plan = 'Tu aporte de ' + formatoCOP(salida.aporte.C) + ' se reparte así: ' +
    salida.aporte.asignaciones.filter(function (x) { return x.montoCOP > 0; })
      .map(function (x) { return x.simbolo + ' ' + formatoCOP(x.montoCOP); }).join(', ') + '.';
  if (salida.aporte.sumaAsignada === 0) plan = 'Este mes no se recomienda comprar: los montos son muy pequeños frente a las comisiones.';
  if (revisar.length) {
    return {
      nivel: 'AMARILLO', titulo: 'Hay ' + revisar.length + (revisar.length === 1 ? ' cosa' : ' cosas') + ' para revisar con calma',
      texto: revisar.map(function (a) { return a.simbolo + ': ' + a.estadoFinal; }).join(' · ') + '. ' + plan
    };
  }
  return { nivel: 'VERDE', titulo: 'Todo en orden: no hay desbalances que corregir', texto: plan };
}

/** Apps del catálogo (pestaña Apps_Inversion) donde se opera un activo según su moneda. */
function dondeOperar(moneda, apps) {
  var lista = (apps || []).filter(function (a) { return a.nombre && a.moneda === moneda; }).map(function (a) { return a.nombre; });
  if (!lista.length) return moneda === 'COP' ? 'una comisionista de la Bolsa de Colombia' : 'un bróker con acceso a Estados Unidos';
  return lista.join(', ');
}

/** Temas de búsqueda de noticias según tus activos (sin repetir). */
function temasNoticias(activos) {
  var temas = [];
  function agregar(t) { if (temas.indexOf(t) < 0) temas.push(t); }
  (activos || []).forEach(function (a) {
    var t = String(a.simbolo).split(':').pop().toUpperCase();
    if (t.indexOf('QQQ') === 0) agregar('Nasdaq 100');
    else if (t.indexOf('COLCAP') >= 0) agregar('MSCI COLCAP bolsa de Colombia');
    else agregar(t);
  });
  agregar('dólar peso colombiano');
  agregar('Reserva Federal tasas de interés');
  return temas;
}

/**
 * Deja solo noticias recientes, sin titulares repetidos, máximo porTema por tema y maxTotal en total.
 * items: [{tema, titulo, fuente, enlace, fechaMs}]
 */
function filtrarNoticias(items, ahoraMs, maxHoras, porTema, maxTotal) {
  var vistos = {}, cuenta = {}, out = [];
  items.slice().sort(function (a, b) { return b.fechaMs - a.fechaMs; }).forEach(function (n) {
    if (!n.titulo || !/^https:\/\//.test(n.enlace || '')) return;
    if (!esFinito(n.fechaMs) || ahoraMs - n.fechaMs > maxHoras * 3600000) return;
    var clave = n.titulo.toLowerCase().replace(/[^a-z0-9áéíóúñ]/g, '').slice(0, 60);
    if (vistos[clave]) return;
    if ((cuenta[n.tema] || 0) >= porTema || out.length >= maxTotal) return;
    vistos[clave] = true;
    cuenta[n.tema] = (cuenta[n.tema] || 0) + 1;
    out.push(n);
  });
  return out;
}

/** Alerta principal de un activo en palabras sencillas: compra, venta o ninguna. */
function alertaPrincipal(a) {
  if (a.estadoFinal === 'REVISAR_APORTE') return { tipo: 'COMPRA', texto: 'Alerta de compra: lleva ' + a.contador + ' días hábiles por debajo de tu meta. Pon aquí tu próximo aporte.' };
  if (a.estadoFinal === 'REVISAR_RECORTE') return { tipo: 'VENTA', texto: 'Alerta de venta parcial: pesa demasiado desde hace ' + a.contador + ' días. Revisa vender cerca de ' + formatoCOP(a.recorte.montoVentaCOP) + '.' };
  if (a.estadoFinal === 'BLOQUEADO_LIQUIDEZ') return { tipo: 'PAUSA', texto: 'Compras en pausa hasta completar tu fondo de emergencia.' };
  if (a.compraCOP > 0) return { tipo: 'APORTE', texto: 'Sin alertas. Plan del mes: comprar cerca de ' + formatoCOP(a.compraCOP) + '.' };
  return { tipo: 'NINGUNA', texto: 'Sin alertas: mantener.' };
}

/**
 * HTML del correo matutino (puro: no toca Google).
 * cambios: {simbolo: variación desde el último cierre guardado}; apps: catálogo [{nombre, moneda}].
 */
function htmlResumenDiario(res, p, cambios, apps, fechaTexto, urlApp, noticias) {
  var e = escaparHtml;
  var azul = '#0a1930', oro = '#d4a72c', verde = '#0e9f8e', rojo = '#d93b45';
  var colorNivel = { VERDE: verde, AMARILLO: oro, ROJO: rojo };
  var h = [];
  h.push('<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#0b1424">');
  h.push('<div style="background:' + azul + ';color:#fff;padding:20px;border-radius:14px 14px 0 0">');
  h.push('<div style="font-size:13px;color:#b9c7e6">Resumen de la mañana · ' + e(fechaTexto) + '</div>');
  h.push('<div style="font-size:26px;font-weight:bold;margin:6px 0">' + e(res.ok ? formatoCOP(res.vTotal) : 'Sin datos confiables') + '</div>');
  h.push('<div style="font-size:13px;color:#b9c7e6">Valor de tu cartera' + (res.ok ? ' · Dólar ' + e(formatoCOP(res.tasa)) : '') + '</div></div>');
  h.push('<div style="background:#fff4dc;color:#6b4a00;padding:10px 16px;font-size:12px">Nadie puede predecir el futuro. Esto es educativo y cuantitativo: no es asesoría financiera y no compra ni vende por ti.</div>');
  h.push('<div style="border-left:6px solid ' + (colorNivel[res.resumen.nivel] || oro) + ';background:#f4f6fa;padding:14px 16px;margin:14px 0">');
  h.push('<div style="font-size:18px;font-weight:bold">' + e(res.resumen.titulo) + '</div>');
  h.push('<div style="font-size:14px;margin-top:6px">' + e(res.resumen.texto) + '</div></div>');
  (res.errores || []).concat(res.mensajesGlobales || []).forEach(function (m) {
    h.push('<div style="background:#fff4dc;border-radius:10px;padding:10px 14px;margin:8px 0;font-size:14px">' + e(m) + '</div>');
  });
  if (res.ok) {
    var alertas = res.activos.map(function (a) { return [a, alertaPrincipal(a)]; });
    var hay = alertas.filter(function (x) { return x[1].tipo === 'COMPRA' || x[1].tipo === 'VENTA'; });
    h.push('<h2 style="font-size:17px;margin:18px 0 8px">Alertas de compra y venta</h2>');
    if (!hay.length) h.push('<div style="font-size:14px;color:#5a6579">Hoy no hay alertas confirmadas de compra ni de venta.</div>');
    hay.forEach(function (x) {
      var c = x[1].tipo === 'COMPRA' ? verde : rojo;
      h.push('<div style="border:1px solid ' + c + ';border-radius:10px;padding:10px 14px;margin:8px 0;font-size:14px"><b style="color:' + c + '">' +
        e(x[0].simbolo) + '</b>: ' + e(x[1].texto) + ' Dónde: ' + e(dondeOperar(x[0].moneda, apps)) + '.</div>');
    });
    h.push('<h2 style="font-size:17px;margin:18px 0 8px">Tus inversiones e indicadores</h2>');
    res.activos.forEach(function (a) {
      var i = a.indicadores, ch = cambios[a.simbolo];
      var chTxt = esFinito(ch) ? '<span style="color:' + (ch >= 0 ? verde : rojo) + ';font-weight:bold">' + (ch >= 0 ? '▲ ' : '▼ ') + e(formatoPct(Math.abs(ch), 2)) + '</span>' : '';
      h.push('<div style="border:1px solid #dfe5ef;border-radius:12px;padding:12px 14px;margin:10px 0">');
      h.push('<div style="font-size:16px;font-weight:bold">' + e(a.simbolo) + ' <span style="font-weight:normal;color:#5a6579">' +
        e((a.moneda === 'USD' ? 'US$ ' : '$ ') + formatoNum(a.precio)) + '</span> ' + chTxt + '</div>');
      h.push('<div style="font-size:14px;margin:6px 0">' + e(alertaPrincipal(a).texto) + '</div>');
      h.push('<table style="width:100%;font-size:13px;border-collapse:collapse;color:#33415a">');
      var filas = [
        ['Tienes', a.unidades > 0 ? formatoNum(a.unidades, 4) + ' unidades (' + formatoCOP(a.valorCOP) + ')' : 'Aún no inviertes aquí'],
        ['Peso hoy / meta', formatoPct(a.wActual) + ' / ' + formatoPct(a.wObj)],
        ['Caída desde el máximo del año', i.drawdown === null ? 'N/D' : formatoPct(i.drawdown)],
        ['Volatilidad (60 sesiones)', i.vol60 === null ? 'N/D' : formatoPct(i.vol60)],
        ['Promedio 200 días', i.sma200 === null ? 'N/D' : formatoNum(i.sma200)],
        ['Puntaje Z', i.z === null ? 'N/D' : formatoNum(i.z)],
        ['Dónde se compra o vende', dondeOperar(a.moneda, apps)]
      ];
      filas.forEach(function (f) {
        h.push('<tr><td style="padding:3px 0;color:#5a6579">' + e(f[0]) + '</td><td style="padding:3px 0;text-align:right">' + e(f[1]) + '</td></tr>');
      });
      h.push('</table>');
      var ctx = a.alertas.map(function (x) { return textoAlerta(x, a, p); }).filter(String);
      if (ctx.length) h.push('<div style="font-size:12px;color:#5a6579;margin-top:6px">Contexto (no es señal): ' + e(ctx.join(' ')) + '</div>');
      h.push('</div>');
    });
    if (!res.aporte.bloqueado && res.aporte.C > 0) {
      h.push('<h2 style="font-size:17px;margin:18px 0 8px">Plan para tu aporte de ' + e(formatoCOP(res.aporte.C)) + '</h2><ul style="font-size:14px;padding-left:18px">');
      res.aporte.asignaciones.forEach(function (x) {
        if (x.montoCOP > 0) h.push('<li>' + e(x.simbolo) + ': ' + e(formatoCOP(x.montoCOP)) + '</li>');
      });
      if (res.aporte.efectivoSinInvertir > 0) h.push('<li>Guardar sin invertir: ' + e(formatoCOP(res.aporte.efectivoSinInvertir)) + '</li>');
      h.push('</ul>');
    }
  }
  if (noticias && noticias.length) {
    h.push('<h2 style="font-size:17px;margin:18px 0 4px">Noticias para tener en cuenta</h2>');
    h.push('<div style="font-size:12px;color:#5a6579;margin-bottom:8px">Contexto, no señal: cuando una noticia sale, el precio casi siempre ya la refleja. Ninguna noticia dice por sí sola cuándo comprar o vender.</div>');
    noticias.forEach(function (n) {
      h.push('<div style="border-bottom:1px solid #dfe5ef;padding:8px 0;font-size:14px"><a href="' + e(n.enlace) + '" style="color:#2453d6;text-decoration:none;font-weight:bold">' +
        e(n.titulo) + '</a><div style="font-size:12px;color:#5a6579">' + e(n.fuente || 'Fuente sin nombre') + ' · ' + e(n.tema) + '</div></div>');
    });
  }
  if (urlApp) h.push('<div style="text-align:center;margin:20px 0"><a href="' + e(urlApp) + '" style="background:' + azul + ';color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Abrir mi app</a></div>');
  h.push('<div style="font-size:11px;color:#8a94a8;text-align:center">"Dónde" lista las apps de tu pestaña Apps_Inversion según la moneda del activo. Verifica tarifas antes de operar.</div></div>');
  return h.join('');
}

