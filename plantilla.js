/* Plantilla de la hoja "Mi Cartera" para usuarios nuevos (generada desde Code.gs; no editar a mano). */
var PLANTILLA_CARTERA = (function () {
  var D = {"P":[["Fondo_Emergencia_Completo","NO","¿Ya tienes ahorrados de 3 a 6 meses de gastos aparte? SI o NO. Con NO, el sistema no sugiere compras."],["Horizonte_Anios",10,"¿En cuántos años podrías necesitar este dinero? Menos de 3 años = no debería estar en acciones."],["Perfil_Caidas","MODERADO","Cuánta caída aguantas sin vender por miedo: CONSERVADOR (~10 %), MODERADO (~20 %), CRECIMIENTO (~30 %)."],["Aporte_Mensual_COP",200000,"Cuánto piensas invertir cada mes, en pesos."],["Efectivo_Pendiente_COP",0,"Dinero de meses anteriores que el sistema te dijo esperar. Se suma al aporte."],["USDCOP_Live","=GOOGLEFINANCE(\"CURRENCY:USDCOP\")","Tasa del dólar en vivo (Google Finance)."],["USDCOP_Respaldo",3400,"Tasa manual de respaldo si Google Finance falla. Actualízala de vez en cuando."],["USDCOP_Usada","=IFERROR(IF(AND(B7>=B10;B7<=B11);B7;B8);B8)","Tasa que usan las fórmulas de la hoja (en vivo si es válida; si no, la de respaldo)."],["USDCOP_Min",2500,"Tasa mínima razonable. Si la tasa en vivo sale de este rango, el sistema se detiene por seguridad."],["USDCOP_Max",8000,"Tasa máxima razonable."],["Comision_Fija_COP",4000,"Comisión fija por orden, en pesos (ej.: IBKR cobra mínimo ~USD 1 ≈ $4.000)."],["Comision_Pct",0,"Comisión porcentual por orden (ej.: 0,25 % = 0,0025)."],["Spread_Cambiario_Pct",0.003,"Lo que pierdes al cambiar pesos a dólares (diferencia entre compra y venta)."],["Impuesto_Ganancia_Pct",0.15,"Impuesto estimado sobre la ganancia cuando vendes. Estimado: confírmalo con un contador."],["Umbral_Friccion_Pct",0.01,"Costo máximo aceptable por operación (1 % = 0,01). Si cuesta más, el sistema dice esperar."],["Dias_Histeresis",3,"Días hábiles seguidos que un desbalance debe durar antes de avisarte."],["Correo_Destino","","Correo para avisos. Si lo dejas vacío, se usa el de tu cuenta de Google."]],"C":[["NASDAQ:QQQM","USD",0,0,278,0.5],["NASDAQ:QQQ","USD",0,0,677,0.2],["BVC:ICOLCAP","COP",0,0,16000,0.3]],"A":[["trii","Colombia","Superintendencia Financiera de Colombia (SFC), vía Acciones & Valores S.A. Comisionista de Bolsa","Custodia de valores en Deceval","BVC: $12.500 + IVA hasta $5.000.000 o 0,25 % + IVA en montos mayores. EE. UU.: 0,2 % estándar o $0 con trii Pro ($34.900/mes)","Verificar en la app","Para que la comisión fija BVC ($14.875 con IVA) sea <= 1 %, la orden debe ser de al menos $1.487.500","COP","https://www.superfinanciera.gov.co/","Verifica tarifas vigentes antes de operar; en órdenes pequeñas de la BVC la comisión fija pesa mucho."],["Hapi","Estados Unidos","SEC / FINRA (Hapi Securities LLC, CRD 311868)","SIPC hasta USD 500.000","$0 comisión de bróker + cargos de ejecución/clearing aprox. USD 0,10-0,15 por orden en horario regular","Retiro bancario USD 4,99","Con USD 0,15 por orden, el costo es <= 1 % desde órdenes de USD 15 (~$60.000)","USD","https://brokercheck.finra.org/firm/summary/311868","Cuenta en EE. UU.: protección SIPC cubre quiebra del bróker, no pérdidas del mercado. Revisa costo de cambio COP-USD."],["Interactive Brokers","Estados Unidos","SEC / FINRA","SIPC hasta USD 500.000","Comisiones bajas por acción (plan fijo: USD 0,005/acción, mínimo USD 1, tope 1 % del valor de la orden); +175 mercados","Depósito en COP posible vía SafetyPay; revisa costos de giro y conversión","Cuenta efectivo sin mínimo; con órdenes < USD 100 la comisión ronda el 1 %","USD","https://brokercheck.finra.org/","Plataforma compleja para principiantes. No uses margen ni opciones."],["Charles Schwab International","Estados Unidos","SEC / FINRA","SIPC + cobertura de exceso","USD 0 en línea para acciones y ETFs de EE. UU.","Revisar costo de giro internacional (cobro del banco de origen y del intermediario)","Verificar el depósito mínimo de apertura para cuentas internacionales (históricamente alto, del orden de USD 25.000)","USD","https://brokercheck.finra.org/","Puede no ser práctico para montos pequeños por el mínimo de apertura y el costo de giro."]],"F":{"F":"=IF(A{r}=\"\";\"\";LET(p;IFERROR(GOOGLEFINANCE(A{r};\"price\");\"\");IF(AND(ISNUMBER(p);N(p)>0);p;E{r})))","G":"=IF(A{r}=\"\";\"\";LET(p;IFERROR(GOOGLEFINANCE(A{r};\"price\");\"\");IF(AND(ISNUMBER(p);N(p)>0);\"LIVE\";\"MANUAL\")))","H":"=IF(A{r}=\"\";\"\";IF(B{r}=\"USD\";C{r}*F{r}*Parametros!$B$9;C{r}*F{r}))","I":"=IF(A{r}=\"\";\"\";IF(SUM($H$2:$H$21)>0;H{r}/SUM($H$2:$H$21);0))","K":"=IF(A{r}=\"\";\"\";MIN(0,05;0,25*J{r}))","L":"=IF(A{r}=\"\";\"\";I{r}-J{r})","M":"=IF(A{r}=\"\";\"\";IFERROR(LET(h;GOOGLEFINANCE(A{r};\"close\";TODAY()-400;TODAY());c;FILTER(INDEX(h;0;2);ISNUMBER(INDEX(h;0;2)));IF(ROWS(c)<200;\"N/D\";AVERAGE(CHOOSEROWS(c;SEQUENCE(200;1;ROWS(c)-199)))));\"N/D\"))","N":"=IF(A{r}=\"\";\"\";IFERROR(MAX(GOOGLEFINANCE(A{r};\"high52\");F{r});\"N/D\"))","O":"=IF(A{r}=\"\";\"\";IF(ISNUMBER(N{r});F{r}/N{r}-1;\"N/D\"))","P":"=IF(A{r}=\"\";\"\";IFERROR(ARRAYFORMULA(LET(h;GOOGLEFINANCE(A{r};\"close\";TODAY()-120;TODAY());c;FILTER(INDEX(h;0;2);ISNUMBER(INDEX(h;0;2)));n;ROWS(c);IF(n<61;\"N/D\";STDEV(LN(CHOOSEROWS(c;SEQUENCE(60;1;n-59))/CHOOSEROWS(c;SEQUENCE(60;1;n-60))))*SQRT(252))));\"N/D\"))","Q":"=IF(A{r}=\"\";\"\";IFERROR(LET(h;GOOGLEFINANCE(A{r};\"close\";TODAY()-400;TODAY());c;FILTER(INDEX(h;0;2);ISNUMBER(INDEX(h;0;2)));n;ROWS(c);IF(n<200;\"N/D\";LET(u;CHOOSEROWS(c;SEQUENCE(200;1;n-199));(F{r}-AVERAGE(u))/STDEV(u))));\"N/D\"))"},"L":["Fecha_Hora_Bogota","ID_Ejecucion","Tipo","Resultado","Version_Motor","Hash_Estado","Hash_Anterior","Hash_Cadena","Tasa_USDCOP","Precios_Usados","Senales","Motivos"]};
  var IDS = { Parametros: 0, Cartera: 1, Graficos: 2, Apps_Inversion: 3, Noticias: 4, 'Log_Auditoría': 5, Mercado: 6 };
  var SLOTS = 10, COLS_GRAF = 56;
  var MERCADO = [['CURRENCY:USDCOP', 'Dólar'], ['CURRENCY:EURCOP', 'Euro'], ['NYSEARCA:SPY', 'S&P 500'], ['NASDAQ:QQQ', 'Nasdaq 100'], ['NYSEARCA:DIA', 'Dow Jones'], ['NYSEARCA:VT', 'Todo el mundo'], ['NYSEARCA:GLD', 'Oro']];
  /** Graficos v2: 10 espacios que siguen a Cartera filas 2-11 + mercado. Fila 1 = símbolo, fila 2 = fórmula. */
  function graficos() {
    var f1 = [], f2 = [];
    for (var k = 0; k < COLS_GRAF; k++) { f1.push(''); f2.push(''); }
    for (var i = 0; i < SLOTS; i++) {
      var c0 = col(i * 3);
      f1[i * 3] = '=IF(Cartera!A' + (i + 2) + '="";"";Cartera!A' + (i + 2) + ')';
      f2[i * 3] = '=IF(OR(' + c0 + '1="";LEFT(' + c0 + '1;4)="BVC:");"";IFERROR(GOOGLEFINANCE(' + c0 + '1;"close";TODAY()-400;TODAY());""))';
    }
    MERCADO.forEach(function (m, j) {
      var k = (SLOTS + j) * 3;
      f1[k] = m[0];
      f2[k] = '=IFERROR(GOOGLEFINANCE("' + m[0] + '";"close";TODAY()-400;TODAY());"")';
    });
    return { range: 'Graficos!A1:' + col(COLS_GRAF - 1) + '2', values: [f1, f2] };
  }
  /** Mercado: precio y cambio del día para la cinta. */
  function mercado() {
    var v = [['Simbolo', 'Nombre', 'Precio', 'Cambio_Dia']];
    MERCADO.forEach(function (m, j) {
      var r = j + 2;
      v.push([m[0], m[1], '=IFERROR(GOOGLEFINANCE(A' + r + ');"")', '=IFERROR(GOOGLEFINANCE(A' + r + ';"changepct")/100;"")']);
    });
    return { range: 'Mercado!A1:D' + (MERCADO.length + 1), values: v };
  }
  /** Precios de la lista de ETF (para calcular unidades de ETF que aún no tienes). */
  var LISTA = ['NYSEARCA:VOO', 'NYSEARCA:SPY', 'NYSEARCA:IVV', 'NASDAQ:QQQM', 'NASDAQ:QQQ', 'NYSEARCA:VTI', 'NYSEARCA:VT', 'NASDAQ:VXUS', 'NYSEARCA:EFA', 'NYSEARCA:EEM', 'NYSEARCA:SCHD', 'NYSEARCA:VUG', 'NYSEARCA:IWM', 'NYSEARCA:VNQ', 'NASDAQ:BND', 'NYSEARCA:GLD', 'NYSEARCA:IAU'];
  function lista() {
    var v = [['Simbolo_Lista', 'Precio_Lista']];
    LISTA.forEach(function (s, j) { v.push([s, '=IFERROR(GOOGLEFINANCE(G' + (j + 2) + ');"")']); });
    return { range: 'Mercado!G1:H' + (LISTA.length + 1), values: v };
  }
  function col(n) { var s = ''; n++; while (n) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function pestanas() {
    var r = [{ updateSpreadsheetProperties: { properties: { locale: 'es_CO', timeZone: 'America/Bogota', title: 'Mi Cartera' }, fields: 'locale,timeZone,title' } },
      { updateSheetProperties: { properties: { sheetId: 0, title: 'Parametros', gridProperties: { frozenRowCount: 1 } }, fields: 'title,gridProperties.frozenRowCount' } }];
    Object.keys(IDS).forEach(function (t) { if (IDS[t]) r.push({ addSheet: { properties: { sheetId: IDS[t], title: t, gridProperties: { frozenRowCount: 1, rowCount: t === 'Graficos' ? 450 : 1000, columnCount: t === 'Graficos' ? COLS_GRAF : 26 } } } }); });
    return r;
  }
  function valores() {
    var par = [['Clave', 'Valor', 'Qué significa (en sencillo)']].concat(D.P);
    var enc = ['Simbolo', 'Moneda', 'Unidades', 'Precio_Promedio_Compra', 'Precio_Manual_Respaldo', 'Precio_Actual', 'Fuente_Precio', 'Valor_COP', 'w_actual', 'w_obj', 'Tolerancia_5_25', 'Desviacion', 'SMA_200', 'Max_52_Semanas', 'Drawdown', 'Volatilidad_60', 'Z_Score_SMA200', 'Estado_Final'];
    var car = [enc];
    for (var r = 2; r <= 21; r++) {
      var fila = new Array(17).fill('');
      var ini = D.C[r - 2];
      if (ini) { fila[0] = ini[0]; fila[1] = ini[1]; fila[2] = ini[2]; fila[3] = ini[3]; fila[4] = ini[4]; fila[9] = String(ini[5]).replace('.', ','); }
      Object.keys(D.F).forEach(function (c) { fila[c.charCodeAt(0) - 65] = D.F[c].replace(/\{r\}/g, String(r)); });
      car.push(fila);
    }
    var g = graficos();
    return [
      { range: 'Parametros!A1:C' + par.length, values: par.map(function (f) { return f.map(function (v) { return typeof v === 'number' ? String(v).replace('.', ',') : v; }); }) },
      { range: 'Cartera!A1:R21', values: car.map(function (f) { while (f.length < 18) f.push(''); return f; }) },
      g, mercado(), lista(),
      { range: 'Apps_Inversion!A1:J' + (D.A.length + 1), values: [['Nombre', 'Jurisdiccion', 'Regulador', 'Proteccion_Custodia', 'Comision_Referencia', 'Costo_Fondeo_Retiro', 'Monto_Tipico_COP', 'Moneda_Principal', 'Enlace_Verificacion', 'Nota_Riesgo']].concat(D.A) },
      { range: 'Noticias!A1:F1', values: [['Fecha', 'Tema', 'Titular', 'Fuente', 'Enlace', 'Hace']] },
      { range: "'Log_Auditoría'!A1:L1", values: [D.L] }
    ];
  }
  function fmt(sheetId, r0, r1, c0, c1, tipo, patron) {
    return { repeatCell: { range: { sheetId: sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 }, cell: { userEnteredFormat: { numberFormat: { type: tipo, pattern: patron } } }, fields: 'userEnteredFormat.numberFormat' } };
  }
  function formatos() {
    return [
      fmt(0, 4, 6, 1, 2, 'CURRENCY', '"$"#,##0'), fmt(0, 6, 11, 1, 2, 'NUMBER', '#,##0.00'), fmt(0, 11, 12, 1, 2, 'CURRENCY', '"$"#,##0'), fmt(0, 12, 16, 1, 2, 'PERCENT', '0.00%'),
      fmt(1, 1, 21, 2, 3, 'NUMBER', '0.000000'), fmt(1, 1, 21, 3, 6, 'NUMBER', '#,##0.00'), fmt(1, 1, 21, 7, 8, 'CURRENCY', '"$"#,##0'),
      fmt(1, 1, 21, 8, 12, 'PERCENT', '0.00%'), fmt(1, 1, 21, 12, 14, 'NUMBER', '#,##0.00'), fmt(1, 1, 21, 14, 16, 'PERCENT', '0.00%'), fmt(1, 1, 21, 16, 17, 'NUMBER', '0.00'),
      fmt(2, 0, 450, 0, COLS_GRAF, 'NUMBER', '0.#####'), fmt(6, 1, 20, 2, 3, 'NUMBER', '#,##0.00'), fmt(6, 1, 20, 3, 4, 'PERCENT', '0.00%'), fmt(6, 1, 40, 7, 8, 'NUMBER', '#,##0.00'),
      fmt(5, 1, 1000, 0, 12, 'TEXT', '@')
    ];
  }
  /** Para hojas creadas antes de la v2: agrega Mercado y amplía Graficos. ids = {titulo: sheetId}. */
  function migracionV2(ids) {
    var req = [];
    if (ids.Mercado === undefined) req.push({ addSheet: { properties: { title: 'Mercado', gridProperties: { rowCount: 50, columnCount: 26 } } } });
    else req.push({ updateSheetProperties: { properties: { sheetId: ids.Mercado, gridProperties: { rowCount: 50, columnCount: 26 } }, fields: 'gridProperties.rowCount,gridProperties.columnCount' } });
    req.push({ updateSheetProperties: { properties: { sheetId: ids.Graficos, gridProperties: { rowCount: 450, columnCount: COLS_GRAF } }, fields: 'gridProperties.rowCount,gridProperties.columnCount' } });
    req.push(fmt(ids.Graficos, 0, 450, 0, COLS_GRAF, 'NUMBER', '0.#####'));
    return { requests: req, data: [graficos(), mercado(), lista()] };
  }
  return { pestanas: pestanas, valores: valores, formatos: formatos, migracionV2: migracionV2, graficos: graficos, mercado: mercado, lista: lista, LISTA: LISTA, MERCADO: MERCADO, SLOTS: SLOTS, COLS_GRAF: COLS_GRAF, VERSION: 3 };
})();
