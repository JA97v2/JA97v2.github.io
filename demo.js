/* Demo interactiva: IA en el mantenimiento. Todo ocurre en el navegador, con datos ficticios. */
(function () {
  var root = document.getElementById('dm');
  if (!root) return;
  var elProc = root.querySelector('[data-r="proc"]');
  var elPlat = root.querySelector('[data-r="plat"]');
  var elSr = root.querySelector('[data-r="sr"]');
  var elFrame = root.querySelector('.dm-frame');

  /* ---------- datos ---------- */
  var DEFS = [
    { name: 'Aviso', who: 'Técnico en campo', role: 'Técnico en campo', lv: 'hace',
      ai: 'Convierte el mensaje del técnico en un aviso ordenado y pregunta lo que falta.',
      human: 'El técnico solo cuenta lo que ve, con sus palabras.',
      limit: 'Si falta un dato, pregunta. No lo inventa.' },
    { name: 'Diagnóstico', who: 'Supervisor', role: 'Supervisor', lv: 'propone',
      ai: 'Revisa el historial, las lecturas y el diagrama unifilar, y propone una causa probable.',
      human: 'El supervisor decide cuál es la causa.',
      limit: 'Propone, no decide. Queda registrado quién eligió.' },
    { name: 'Planeación', who: 'Planeador', role: 'Planeador', lv: 'propone',
      ai: 'Busca si ya existe una guía para el procedimiento. Arma la orden con sus ítems, sugiere personas y lista los materiales.',
      human: 'El planeador ajusta la orden y la envía a aprobación.',
      limit: 'Es un borrador editable, nunca una orden cerrada.' },
    { name: 'Aprobación', who: 'Jefe de mantenimiento', role: 'Jefe de mantenimiento', lv: 'persona',
      ai: 'No interviene.',
      human: 'Una persona verifica la seguridad y autoriza el trabajo.',
      limit: 'La IA no puede autorizar trabajos de riesgo.' },
    { name: 'Ejecución', who: 'Técnico en campo', role: 'Técnico o supervisor', lv: 'propone',
      ai: 'No interviene en campo. Cuando llega el informe, lo lee y lo cruza con la orden.',
      human: 'El técnico trabaja con la guía impresa. Una persona adjunta el informe y confirma lo que falte.',
      limit: 'Si el informe no lo dice, la IA lo deja como no confirmado. No lo da por hecho.' },
    { name: 'Cierre', who: 'Supervisor', role: 'Supervisor', lv: 'propone',
      ai: 'Redacta el resumen y detecta patrones en el historial.',
      human: 'El supervisor acepta o corrige y cierra la orden.',
      limit: 'Un patrón sugerido no se vuelve acción sin aprobación.' }
  ];
  var LV = {
    hace: { label: 'La IA hace', n: 3 },
    propone: { label: 'La IA propone', n: 2 },
    persona: { label: 'Solo personas', n: 0 }
  };
  var CAUSES = ['Deterioro del aislamiento del motor', 'Sobrecarga mecánica', 'Desbalance de fases', 'Falso contacto en bornes', 'Otra causa'];
  var PERMIT = ['Circuito bloqueado y etiquetado en el guardamotor Q2', 'Ausencia de tensión verificada en los bornes del motor', 'Equipo de protección eléctrica completo', 'Área señalizada'];
  var AVISOS = [
    { label: 'Aviso normal', text: 'La protección del motor de la bomba 2 de la planta norte se disparó dos veces hoy. Arranca y a los pocos minutos corta.' },
    { label: 'Mensaje incompleto', text: 'Una bomba se disparó dos veces hoy.' },
    { label: 'Con riesgo', text: 'Huele a quemado en el tablero de la bomba 2 de la planta norte y salió humo al disparar.' }
  ];
  var HISTORY = [
    ['Hace 14 meses', 'Preventiva: prueba de aislamiento y termografía'],
    ['Hace 8 meses', 'Preventiva: ajuste de bornes'],
    ['Hace 2 meses', 'Preventiva: prueba de aislamiento'],
    ['Hace 5 semanas', 'Un disparo, rearmado sin revisión']
  ];
  var NODES = [
    { name: 'Transformador T-2', sub: 'Alimenta la planta norte', state: 'Normal', st: 'ok', sym: 'tr',
      rows: [['Estado', 'En servicio, sin disparos'], ['Última termografía', '48 °C, normal'], ['Para este caso', 'Otros equipos de la planta siguen funcionando: el problema no viene de la alimentación.']] },
    { name: 'Interruptor general Q1', sub: 'Protege la barra de la planta norte', state: 'Normal', st: 'ok', sym: '×',
      rows: [['Estado', 'Cerrado, no disparó'], ['Última revisión', 'Hace 8 meses, preventiva'], ['Para este caso', 'Como no disparó el general, la falla está aguas abajo.']] },
    { name: 'Guardamotor Q2', sub: 'Protege el motor M-2', state: 'Disparó hoy', st: 'trip', sym: '×',
      rows: [['Estado', 'Disparó 2 veces hoy; rearmado por el técnico'], ['Ajuste de la protección', '40 A'], ['Para este caso', 'Es el elemento que actuó. Mira hacia el motor y su conexión.']] },
    { name: 'Contactor KM2', sub: 'Maniobra el motor', state: 'Sin hallazgos', st: 'ok', sym: 'KM',
      rows: [['Estado', 'Cierra y abre con normalidad'], ['Última revisión', 'Hace 8 meses, contactos sin desgaste notable'], ['Para este caso', 'No hay señales de falla en el contactor.']] },
    { name: 'Motor M-2', sub: 'Acciona la bomba', state: 'Aislamiento bajo', st: 'warn', sym: 'M',
      rows: [['Aislamiento hoy', '95 MΩ, por debajo del mínimo de 100'], ['Corriente', '32 A, estable'], ['Bornes', '43 °C, normal'], ['Para este caso', 'Aquí están las lecturas que apuntan a la causa.']] },
    { name: 'Bomba B-2', sub: 'Carga accionada por el motor', state: 'Sin hallazgos', st: 'ok', sym: 'B',
      rows: [['Estado', 'Acoplada al motor; gira libre a mano'], ['Para este caso', 'No hay señales mecánicas que expliquen una sobrecarga.']] }
  ];
  var TRIP = 2;
  var PTS = [
    ['14 meses', 'Preventiva', 'OM preventiva'], ['11 meses', 'Preventiva', 'OM preventiva'], ['8 meses', 'Preventiva', 'OM preventiva'],
    ['5 meses', 'Preventiva', 'OM preventiva'], ['2 meses', 'Preventiva', 'OM preventiva'],
    ['Hoy', 'Tras disparo', 'Medición tras el disparo, con el equipo aislado']
  ];
  var METRICS = [
    { label: 'Aislamiento', unit: 'MΩ', max: 600, th: 100, lowBad: true, thText: 'Mínimo 100 MΩ',
      help: 'Resistencia de aislamiento del motor contra tierra, en MΩ. La línea naranja es el mínimo definido para este equipo: por debajo es malo.',
      vals: [520, 430, 340, 250, 160, 95],
      reads: ['La resistencia bajó en cada medición: 520, 430, 340, 250 y 160.', 'Hoy, tras el disparo, mide 95, por debajo del mínimo.', 'La caída es continua, no un valor aislado.'] },
    { label: 'Corriente', unit: 'A', max: 50, th: 40, lowBad: false, thText: 'Ajuste 40 A',
      help: 'Corriente de línea del motor en operación, en A. La línea naranja es el ajuste de la protección.',
      vals: [30, 31, 31, 32, 32, 32],
      reads: ['La corriente se mantiene estable, cerca de 32 A, lejos del ajuste de 40 A.', 'No hay señales de una sobrecarga sostenida.', 'La diferencia entre fases en las rondas es pequeña.'] },
    { label: 'Temp. de bornes', unit: '°C', max: 90, th: 70, lowBad: false, thText: 'Límite 70 °C',
      help: 'Temperatura de los bornes del motor medida por termografía en cada orden, en °C. La línea naranja es el límite de alerta.',
      vals: [40, 41, 40, 42, 41, 43],
      reads: ['Los bornes se mantienen entre 40 y 43 °C en todas las termografías.', 'Un falso contacto suele verse como un punto caliente; aquí no aparece.'] }
  ];
  var CONTRAST = [
    ['Deterioro del aislamiento del motor', 'Coincide', 'La resistencia de aislamiento baja en cada medición y hoy está bajo el mínimo.', true],
    ['Sobrecarga mecánica', 'Poco probable', 'La corriente es estable y lejos del ajuste, y la bomba gira libre.', false],
    ['Desbalance de fases', 'No coincide', 'La diferencia entre fases en las rondas es pequeña.', false],
    ['Falso contacto en bornes', 'No coincide', 'La temperatura de bornes es normal en todas las termografías.', false]
  ];
  var GUIDES = [
    { code: 'GM-018', name: 'Cambio de motor eléctrico trifásico de baja tensión', rev: 'Revisada hace 4 meses', cause: 0, mats: [0, 1, 2],
      items: [['Bloquear y etiquetar el circuito en el guardamotor Q2', 0.5], ['Medir el aislamiento de los tres bobinados y registrar el valor', 1], ['Desacoplar y retirar el motor M-2', 1.5], ['Instalar el motor de reemplazo y alinearlo con la bomba', 3], ['Conectar los bornes con terminales nuevos y apretar al par indicado', 1], ['Probar el arranque y medir la corriente por fase', 1]] },
    { code: 'GM-027', name: 'Revisión de acople y transmisión motor-bomba', rev: 'Revisada hace 7 meses', cause: 1, mats: [3, 4, 2],
      items: [['Bloquear y etiquetar el circuito en el guardamotor Q2', 0.5], ['Revisar el estado del acople y de los rodamientos', 1.5], ['Verificar la alineación motor-bomba', 2], ['Lubricar y registrar la corriente en operación', 1]] },
    { code: 'GM-009', name: 'Reapriete de bornes y termografía', rev: 'Revisada hace 3 meses', cause: 3, mats: [1, 2],
      items: [['Bloquear y etiquetar el circuito en el guardamotor Q2', 0.5], ['Abrir la caja de bornes y revisar el estado de cada conexión', 1], ['Reapretar al par indicado y cambiar terminales dañados', 1.5], ['Termografía con carga y registro de resultados', 1]] },
    { code: 'GM-031', name: 'Prueba de aislamiento de motores de baja tensión', rev: 'Revisada hace 10 meses', cause: -1, mats: [2],
      items: [['Bloquear y etiquetar el circuito en el guardamotor Q2', 0.5], ['Medir el aislamiento de cada bobinado contra tierra', 1.5], ['Registrar los valores y compararlos con la última medición', 0.5]] }
  ];
  var ROSTER = [
    { name: 'Mateo Zuluaga', role: 'Electricista, trabajo en baja tensión certificado', note: 'Disponible hoy', rate: 42000, free: true },
    { name: 'Valentina Cárdenas', role: 'Electricista, termografía y pruebas de aislamiento', note: 'Disponible hoy', rate: 40000, free: true },
    { name: 'Sebastián Ríos', role: 'Mecánico, alineación y acoples', note: 'Disponible hoy', rate: 38000, free: true },
    { name: 'Camila Arboleda', role: 'Electricista, turno de noche', note: 'Disponible desde las 18:00', rate: 40000, free: false },
    { name: 'Julián Echeverri', role: 'Ayudante técnico', note: 'En otra orden hasta el mediodía', rate: 28000, free: false }
  ];
  var CATALOG = [
    { name: 'Motor trifásico de reemplazo', n: 1, qty: '1 unidad', unit: 4800000, stock: 1 },
    { name: 'Terminales de compresión', n: 6, qty: '6 unidades', unit: 4500, stock: 40 },
    { name: 'Cinta aislante', n: 2, qty: '2 rollos', unit: 6000, stock: 12 },
    { name: 'Acople elástico', n: 1, qty: '1 unidad', unit: 380000, stock: 0 },
    { name: 'Grasa para rodamientos', n: 1, qty: '1 cartucho', unit: 42000, stock: 6 },
    { name: 'Guardamotor de repuesto', n: 1, qty: '1 unidad', unit: 520000, stock: 0 }
  ];
  var SAMPLES = [
    { label: 'Informe con formato', name: 'Informe_OM-2041.pdf', size: '184 KB', text: 'LOTO aplicado en Q2 antes de empezar. Aislamiento del motor viejo: 95 MΩ (U-T), 90 MΩ (V-T), 92 MΩ (W-T). Se retiró el motor M-2 y se instaló el de repuesto, alineado con comparador. Bornes conectados con terminales nuevos y apretados según la guía. Arranque normal, corriente 31 A en las tres fases.' },
    { label: 'Nota corta', name: 'nota_tecnico.docx', size: '12 KB', text: 'Se cambió el motor por el de repuesto, se alineó y se probó. Quedó funcionando.' },
    { label: 'Foto de la hoja', name: 'IMG_4417.jpg', size: '2,1 MB', text: 'Trabajo terminado. Sin novedad.' }
  ];

  /* ---------- utilidades ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function money(n) { return '$ ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function hf(h) { return String(Math.round(h * 10) / 10).replace('.', ',') + ' h'; }
  function norm(t) { return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function bars(n) { return '<span class="dm-bars">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < n ? 'on' : '') + '"></i>'; }).join('') + '</span>'; }
  function btn(act, i, cls, label, extra) {
    return '<button type="button" class="' + cls + '" data-a="' + act + '"' + (i !== undefined && i !== null ? ' data-i="' + i + '"' : '') + ' data-f="' + act + (i !== undefined && i !== null ? i : '') + '"' + (extra || '') + '>' + label + '</button>';
  }

  /* ---------- estado ---------- */
  function fresh() {
    return {
      stage: 0, done: [false, false, false, false, false, false], text: AVISOS[0].text, aviso: null, ask: false, busy: false,
      cause: -1, ev: 'uni', evShown: false, node: 2, metric: 0, pt: 5,
      plan: null, open: [false, false, false, false], pickG: false, pickP: false, pickM: false, newItem: '',
      permit: [false, false, false, false], refused: false,
      repFile: null, repStep: 0, repText: '', repPhase: 'idle', repRows: [], repVals: [], repManual: [], repAcc: [false, false], printOpen: false,
      closed: false
    };
  }
  var S = fresh();
  var timers = [];
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function set(p) { Object.assign(S, p); render(); }
  function mark(i) { var d = S.done.slice(); d[i] = true; return d; }
  function furthest() { var i = S.done.indexOf(false); return i === -1 ? 5 : i; }

  /* ---------- lógica ---------- */
  function hasRisk(t) { return /(quemado|humo|chispa|incendio)/.test(t.toLowerCase()); }
  function finishAviso(asset, risk) {
    var t = S.text.toLowerCase();
    var pm = t.match(/planta\s+(norte|sur)|bloque\s+[a-z]\b/);
    var place = pm ? pm[0].split(/\s+/).map(function (w, i) { return i === 0 ? cap(w) : (w.length === 1 ? w.toUpperCase() : w); }).join(' ') : null;
    var map = [[/dispar/, 'disparo de protección'], [/(calient|temperatura)/, 'calentamiento'], [/(ruido|suena)/, 'ruido anormal'], [/vibra/, 'vibración'], [/quemado/, 'olor a quemado'], [/humo/, 'humo']];
    var symptoms = map.filter(function (x) { return x[0].test(t); }).map(function (x) { return x[1]; });
    var prio = risk ? 'urgente' : (symptoms.length ? 'alta' : 'media');
    set({ aviso: { asset: asset, place: place, symptoms: symptoms, prio: prio, risk: risk }, ask: false, busy: false, done: mark(0), stage: 1 });
  }
  function sendAviso() {
    if (S.busy) return;
    var m = S.text.toLowerCase().match(/bomba\s*(?:n[°o]\s*)?(\d)/), t = S.text;
    set({ busy: true, ask: false });
    later(function () {
      if (!m) { set({ busy: false, aviso: null, ask: true, done: S.done.map(function (d, i) { return i === 0 ? false : d; }) }); return; }
      finishAviso('Bomba ' + m[1], hasRisk(t));
    }, 800);
  }
  function freeItems(c) {
    var base = c === 2
      ? [['Bloquear y etiquetar el circuito en el guardamotor Q2', 0.5], ['Medir tensión y corriente de las tres fases bajo carga', 1.5], ['Revisar fusibles y terminales del alimentador', 1], ['Registrar los valores y compararlos con la última ronda', 0.5]]
      : [['Bloquear y etiquetar el circuito en el guardamotor Q2', 0.5], ['Inspección general del motor y de su conexión', 1.5], ['Medir el aislamiento de los tres bobinados', 1], ['Registrar los hallazgos y definir el siguiente paso', 0.5]];
    return base.map(function (x) { return { t: x[0], h: x[1], src: 'ai' }; });
  }
  function guideItems(g) { return g.items.map(function (x) { return { t: x[0], h: x[1], src: 'guide' }; }); }
  function buildPlan(c) {
    var gi = -1; GUIDES.forEach(function (g, i) { if (g.cause === c && gi < 0) gi = i; });
    var people = c === 1 ? [2, 0] : [0, 1];
    if (gi >= 0) return { cause: c, guide: gi, items: guideItems(GUIDES[gi]), mats: GUIDES[gi].mats.slice(), people: people };
    return { cause: c, guide: -1, items: freeItems(c), mats: [1, 2], people: people };
  }
  function P() { return S.plan || buildPlan(Math.max(S.cause, 0)); }
  function setPlan(patch) { set({ plan: Object.assign({}, P(), patch) }); }

  var KW = [
    [/bloque|etiquet/, ['bloque', 'loto', 'etiquet', 'candado']], [/medir|medic/, ['medi', 'midi']],
    [/aislamiento/, ['aislamiento', 'megger']], [/corriente/, ['corriente']], [/termograf/, ['termograf']],
    [/alinea|alinear/, ['alin']], [/lubric/, ['lubric', 'engras', 'grasa']], [/acople/, ['acople']],
    [/born/, ['born', 'terminal']], [/conect|apret/, ['conect', 'apret']],
    [/retir|desacopl/, ['retir', 'desacopl', 'desmont', 'cambi']], [/instal|reempl/, ['instal', 'reemplaz', 'cambi', 'repuesto']],
    [/prob|arranque/, ['prob', 'arranq', 'funcion']], [/revis|inspec|verific/, ['revis', 'inspec', 'verific']],
    [/fusible/, ['fusible']], [/registr/, ['registr', 'anot']]
  ];
  function kwsFor(text) {
    var n = norm(text), k = [];
    KW.forEach(function (g) { if (g[0].test(n)) k = k.concat(g[1]); });
    if (!k.length) k = n.split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 7; }).map(function (w) { return w.slice(0, 6); });
    return k;
  }
  function analyze(text, items) {
    var n = norm(text);
    var sents = text.split(/[.\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var rows = items.map(function (it) {
      var hit = kwsFor(it.t).filter(function (w) { return n.indexOf(w) >= 0; })[0];
      var snip = '';
      if (hit) { var sn = sents.filter(function (x) { return norm(x).indexOf(hit) >= 0; })[0]; snip = sn ? sn.slice(0, 110) : ''; }
      return { matched: !!hit, snip: snip };
    });
    var vals = [], re = /(\d+(?:[.,]\d+)?)\s*(MΩ|mΩ|mohm|°C|A)(?![A-Za-z])/gi, m;
    while ((m = re.exec(text)) && vals.length < 8) { var v = m[1] + ' ' + m[2]; if (vals.indexOf(v) < 0) vals.push(v); }
    return { rows: rows, vals: vals };
  }
  function attach(x) {
    clearTimers();
    var items = P().items;
    set({ repFile: { name: x.name, size: x.size }, repPhase: 'reading', repStep: 1, repText: '', repRows: [], repVals: [], repManual: [], repAcc: [false, false] });
    later(function () { set({ repStep: 2, repText: x.text }); }, 900);
    later(function () { set({ repStep: 3 }); }, 1900);
    later(function () { var r = analyze(x.text, items); set({ repPhase: 'done', repRows: r.rows, repVals: r.vals, repManual: [] }); }, 2800);
  }

  /* cálculos de la orden */
  function calc() {
    var p = P(), G = p.guide >= 0 ? GUIDES[p.guide] : null;
    var totalH = p.items.reduce(function (a, x) { return a + x.h; }, 0);
    var perP = p.people.length ? Math.ceil(totalH / p.people.length * 2) / 2 : 0;
    var labor = p.people.reduce(function (a, ri) { return a + ROSTER[ri].rate * perP; }, 0);
    var matCost = p.mats.reduce(function (a, ci) { return a + CATALOG[ci].n * CATALOG[ci].unit; }, 0);
    var noStock = p.mats.filter(function (ci) { return CATALOG[ci].stock < CATALOG[ci].n; }).length;
    var busy = p.people.filter(function (ri) { return !ROSTER[ri].free; }).map(function (ri) { return ROSTER[ri].name; });
    return { p: p, G: G, totalH: totalH, perP: perP, labor: labor, matCost: matCost, total: labor + matCost, noStock: noStock, busy: busy };
  }

  /* ---------- vistas: proceso ---------- */
  function renderProcess() {
    var fur = furthest();
    var legend = ['hace', 'propone', 'persona'].map(function (k) { return '<div>' + bars(LV[k].n) + LV[k].label + '</div>'; }).join('');
    var cur = S.closed ? 5 : S.stage;
    var stages = DEFS.map(function (d, i) {
      var done = S.done[i], act = S.stage === i && !S.closed, reached = i <= fur;
      var cls = 'dm-st' + (act ? ' act' : '');
      return '<div class="' + cls + '"><div class="dm-rail">' +
        '<button type="button" class="dm-node' + (done ? ' done' : (act ? ' act' : '')) + '" data-a="go" data-i="' + i + '" data-f="go' + i + '"' + (reached ? '' : ' disabled') + ' aria-label="Ir a la etapa ' + d.name + '"' + (act ? ' aria-current="step"' : '') + '>' + (done ? '✓' : (i + 1)) + '</button>' +
        '<div class="dm-line' + (done ? ' done' : '') + '"></div></div>' +
        '<div class="dm-main"><div class="dm-top"><span class="dm-name">' + d.name + '</span><span class="dm-chip ' + d.lv + '">' + LV[d.lv].label + '</span>' + bars(LV[d.lv].n) + '</div>' +
        '<div class="dm-who">' + d.who + '</div>' +
        (act ? '<div class="dm-detail"><div><strong>La IA:</strong> <span>' + d.ai + '</span></div><div><strong>Una persona:</strong> <span>' + d.human + '</span></div><div class="lim"><strong>Límite:</strong> <span>' + d.limit + '</span></div></div>' : '') +
        '</div></div>';
    }).join('');
    var d = DEFS[cur];
    var pm = '<div class="dm-detail dm-pm"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px"><strong>' + d.name + '</strong><span class="dm-chip ' + d.lv + '">' + LV[d.lv].label + '</span>' + bars(LV[d.lv].n) + '</div>' +
      '<div><strong>La IA:</strong> <span>' + d.ai + '</span></div><div><strong>Una persona:</strong> <span>' + d.human + '</span></div><div class="lim"><strong>Límite:</strong> <span>' + d.limit + '</span></div></div>';
    elProc.innerHTML = '<div class="dm-in"><div class="dm-ph"><h3>Proceso de mantenimiento</h3><span>Etapa ' + (S.closed ? 6 : S.stage + 1) + ' de 6</span></div>' +
      '<div class="dm-leg">' + legend + '</div><div class="dm-stages">' + stages + '</div>' + pm + '</div>';
  }

  /* ---------- vistas: plataforma ---------- */
  function vAviso() {
    var chips = AVISOS.map(function (c, i) { return btn('chip', i, 'pchip', c.label); }).join('');
    var assets = [1, 2, 3, 4].map(function (n) { return btn('asset', n, 'po', 'Bomba ' + n); }).join('');
    return '<h3 class="p-h">Nuevo aviso</h3><p class="p-sub">Cuéntalo como lo dirías en voz alta. La IA lo ordena.</p>' +
      '<div class="p-wrap" style="margin-bottom:12px">' + chips + '</div>' +
      '<label class="p-lab" for="dm-msg">Mensaje del técnico</label>' +
      '<textarea id="dm-msg" class="pta" rows="3" data-in="text">' + esc(S.text) + '</textarea>' +
      '<div style="margin-top:12px">' + btn('send', null, 'pb', S.busy ? 'La IA está leyendo el mensaje…' : 'Enviar aviso', S.busy ? ' disabled' : '') + '</div>' +
      (S.ask ? '<div class="pn warm" style="margin-top:18px;padding:14px 16px"><strong style="display:block;font-size:15px;margin-bottom:2px">La IA necesita un dato antes de seguir</strong><span style="font-size:14px;color:#4a4f57">¿De qué bomba habla el técnico? En la planta norte hay cuatro. No adivina: pregunta.</span><div class="p-wrap" style="margin-top:10px">' + assets + '</div></div>' : '');
  }

  function vUni() {
    var nodes = NODES.map(function (n, i) {
      var on = S.node === i, trip = n.st === 'trip', warn = n.st === 'warn';
      var sym = n.sym === 'tr'
        ? '<span class="tr"><i></i><i></i></span>'
        : '<span class="s' + (n.sym.length === 1 && n.sym !== 'M' && n.sym !== 'B' ? ' big' : '') + (n.sym === 'M' ? ' round' : '') + (trip ? ' trip' : '') + (warn ? ' warn' : '') + '">' + n.sym + '</span>';
      return '<button type="button" class="pnode' + (on ? ' on' : '') + (trip ? ' trip' : '') + (warn ? ' warn' : '') + (i === 0 ? ' first' : '') + (i === NODES.length - 1 ? ' last' : '') + (i > TRIP ? ' off' : '') + '" data-a="node" data-i="' + i + '" data-f="node' + i + '" aria-pressed="' + on + '">' +
        '<span class="sym"><span class="wire"></span>' + sym + '</span>' +
        '<span class="card"><b>' + n.name + '</b><em>' + n.state + '</em></span></button>';
    }).join('');
    var cn = NODES[S.node];
    var rows = cn.rows.map(function (r) { return '<div style="padding:8px 0;border-top:1px solid #e7e9e6"><div class="p-mute" style="font-size:12px">' + r[0] + '</div><div style="font-size:14px">' + r[1] + '</div></div>'; }).join('');
    return '<div class="p-mute" style="margin-bottom:12px">Alimentador de la bomba 2. Toca un elemento para ver qué se sabe de él. Lo que queda aguas abajo del que disparó está sin tensión.</div>' +
      '<div class="puni"><div style="flex:0 1 290px">' + nodes + '</div><div style="flex:1 1 240px">' +
      '<div class="pc" style="background:#fbfbfa"><div class="p-mute" style="font-size:12px">' + cn.sub + '</div><div style="font-size:18px;font-weight:700;margin:2px 0 10px">' + cn.name + '</div>' + rows + '</div>' +
      '<div class="pn warm" style="margin-top:10px;font-size:13.5px"><strong>Pista del diagrama:</strong> disparó el guardamotor Q2 y no el interruptor general Q1. La causa está entre Q2 y el motor, no en la alimentación.</div></div></div>';
  }
  function vRead() {
    var mi = S.metric, mm = METRICS[mi], plotH = 140;
    var fmt = function (v) { return String(v).replace('.', ','); };
    var tabs = METRICS.map(function (m, i) { return btn('metric', i, 'pchip' + (mi === i ? ' on' : ''), m.label, ' aria-pressed="' + (mi === i) + '"'); }).join('');
    var bs = PTS.map(function (p, i) {
      var v = mm.vals[i], bad = mm.lowBad ? v < mm.th : v >= mm.th;
      return '<button type="button" data-a="pt" data-i="' + i + '" data-f="pt' + i + '" aria-label="' + p[0] + ', ' + p[1] + ': ' + fmt(v) + ' ' + mm.unit + '"><b>' + fmt(v) + '</b><i style="height:' + Math.round(v / mm.max * plotH) + 'px;background:' + (bad ? '#d9480f' : '#6b7789') + ';box-shadow:' + (S.pt === i ? '0 0 0 3px #16181c' : 'none') + '"></i></button>';
    }).join('');
    var xl = PTS.map(function (p) { return '<div><b style="font-weight:600">' + p[0] + '</b><small>' + p[1] + '</small></div>'; }).join('');
    var rd = PTS[S.pt];
    var contrast = CONTRAST.map(function (c) {
      return '<div class="pcon"><b>' + c[0] + '</b><em style="background:' + (c[3] ? '#fde1c8' : '#eceeeb') + ';color:' + (c[3] ? '#7a3410' : '#3d444d') + '">' + c[1] + '</em><span>' + c[2] + '</span></div>';
    }).join('');
    return '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px"><strong style="font-size:15px">Lecturas tomadas en órdenes de mantenimiento</strong><div class="p-wrap" style="gap:6px">' + tabs + '</div></div>' +
      '<div class="p-mute" style="margin-top:4px">' + mm.help + '</div>' +
      '<div class="pthl"><i></i>' + mm.thText + '</div><div class="pchart"><div class="th" style="bottom:' + Math.round(mm.th / mm.max * plotH) + 'px"></div><div class="bars">' + bs + '</div></div>' +
      '<div class="pxl">' + xl + '</div>' +
      '<div class="pn" style="margin-top:14px"><strong>' + (rd[0] === 'Hoy' ? 'Hoy:' : 'Hace ' + rd[0] + ':') + '</strong> ' + rd[2] + ', ' + fmt(mm.vals[S.pt]) + ' ' + mm.unit + '.</div>' +
      '<div class="pn warm" style="margin-top:12px"><strong>Lo que ve la IA en esta lectura</strong>' + mm.reads.map(function (t) { return '<div style="margin-top:4px">' + t + '</div>'; }).join('') + '</div>' +
      '<div style="margin-top:16px;font-size:13px;font-weight:600">Cómo contrasta la IA cada causa</div>' + contrast +
      '<div class="p-mute" style="margin-top:12px">Son lecturas tomadas en órdenes de mantenimiento y rondas, no telemetría continua. Entre una barra y otra no hay datos. Tú decides si alcanzan o si hace falta una nueva medición.</div>';
  }
  function vDiag() {
    var asset = S.aviso ? S.aviso.asset : 'la bomba';
    var avisoBlock = '';
    if (S.aviso) {
      var f = [['Equipo', S.aviso.asset], ['Ubicación', S.aviso.place || 'Por confirmar'], ['Síntomas', S.aviso.symptoms.length ? S.aviso.symptoms.join(', ') : 'Sin síntomas claros'], ['Prioridad', cap(S.aviso.prio)]];
      avisoBlock = '<div style="margin-bottom:16px">' +
        (S.aviso.risk ? '<div class="pn red" style="margin-bottom:12px"><strong>Posible riesgo de seguridad.</strong> La IA no siguió sola: avisó al supervisor y el aviso quedó marcado como urgente.</div>' : '') +
        '<div class="pc"><div class="p-mute" style="font-size:13px;margin-bottom:10px">Aviso interpretado por la IA</div><div class="pkv">' + f.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div></div></div>';
    }
    var hist = HISTORY.map(function (h) { return '<div class="prow" style="display:block"><div class="p-mute" style="font-size:12px">' + h[0] + '</div><div style="font-size:14px">' + h[1] + '</div></div>'; }).join('');
    var evTabs = [['uni', 'Diagrama unifilar'], ['read', 'Lecturas']].map(function (t) { return btn('evtab', t[0], 'pchip' + (S.ev === t[0] ? ' on' : ''), t[1], ' aria-pressed="' + (S.ev === t[0]) + '"'); }).join('');
    var panel = S.evShown ? '<div class="pc" style="margin-top:16px;padding:16px 18px"><div class="p-wrap" style="gap:6px;margin-bottom:14px">' + evTabs + '</div>' + (S.ev === 'uni' ? vUni() : vRead()) + '</div>' : '';
    var causes = CAUSES.map(function (c, i) {
      return '<button type="button" class="pcause' + (i === 0 ? ' sug' : '') + (S.cause === i ? ' on' : '') + '" data-a="cause" data-i="' + i + '" data-f="cause' + i + '" aria-pressed="' + (S.cause === i) + '"><span>' + c + '</span>' + (i === 0 ? '<small>Sugerida por la IA</small>' : '') + '</button>';
    }).join('');
    return '<h3 class="p-h">Diagnóstico</h3><p class="p-sub">La IA revisó el historial y las lecturas de ' + asset + ' y propone. Tú eliges.</p>' + avisoBlock +
      '<div class="p-flex"><div style="flex:1 1 220px"><div class="p-sec">Historial del equipo</div>' + hist + '</div>' +
      '<div style="flex:1.2 1 260px"><div class="pn" style="margin-bottom:12px"><strong>Propuesta de la IA:</strong> deterioro del aislamiento del motor. Disparó la protección del motor y no el interruptor general, y la resistencia de aislamiento viene bajando.</div>' +
      btn('ev', null, 'ph' + (S.evShown ? ' on' : ''), S.evShown ? 'Ocultar la información ▴' : 'Ver información en la que se basa ▾', ' aria-expanded="' + S.evShown + '"') + '</div></div>' + panel +
      '<div style="margin-top:20px"><div class="p-sec">Causa que confirma el supervisor</div><div class="pgrid">' + causes + '</div>' +
      '<div style="margin-top:12px">' + btn('confirm', null, 'pb', 'Confirmar diagnóstico y planear', S.cause < 0 ? ' disabled' : '') + '</div></div>';
  }

  function vPlan() {
    var c = calc(), p = c.p, G = c.G;
    var tagFor = { guide: ['De la guía', '#eceeeb'], ai: ['Sugerido por la IA', '#fde1c8'], user: ['Agregado por ti', '#dbeedd'] };
    var checks = [
      G ? [true, 'Hay una guía de la biblioteca para este procedimiento: ' + G.code + '.'] : [false, 'No hay guía: los ítems los sugirió la IA y no están validados.'],
      p.items.length ? [true, p.items.length + ' ítems, ' + hf(c.totalH) + ' de trabajo en total.'] : [false, 'La orden no tiene ítems.'],
      !p.people.length ? [false, 'No hay personas asignadas.'] : (c.busy.length ? [false, c.busy.join(' y ') + ' no está disponible ahora. Revisa el horario.'] : [true, 'Las personas asignadas están disponibles hoy.']),
      c.noStock ? [false, c.noStock + (c.noStock === 1 ? ' material no tiene stock' : ' materiales no tienen stock') + ': la orden puede retrasarse hasta que lleguen.'] : [true, 'Todos los materiales están en bodega.']
    ].map(function (k) { return '<div class="pchk"><i style="background:' + (k[0] ? '#1f7a35' : '#d9480f') + '">' + (k[0] ? '✓' : '!') + '</i><span>' + k[1] + '</span></div>'; }).join('');
    var kpis = [['Ítems', String(p.items.length), hf(c.totalH) + ' de trabajo'], ['Personas', String(p.people.length), p.people.length ? hf(c.perP) + ' cada una' : 'Sin asignar'],
      ['Materiales', String(p.mats.length), c.noStock ? c.noStock + ' sin stock' : 'Todo en bodega'], ['Guía', G ? G.code : 'Sin guía', G ? 'De la biblioteca' : 'Sugerida por la IA']]
      .map(function (k) { return '<div><small>' + k[0] + '</small><b>' + k[1] + '</b><small>' + k[2] + '</small></div>'; }).join('');
    var lp = c.total ? (c.labor / c.total * 100).toFixed(1) : '0', mp = c.total ? (c.matCost / c.total * 100).toFixed(1) : '0';
    var brief = '<div class="pbrief"><small>Costo estimado de la orden</small><div class="big">' + money(c.total) + '</div>' +
      '<div class="pbar"><div style="width:' + lp + '%;background:#ff6b2c"></div><div style="width:' + mp + '%;background:#e8ecf2"></div></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 22px;margin-top:10px;font-size:13px"><span style="display:flex;align-items:center;gap:8px"><span style="width:10px;height:10px;border-radius:3px;background:#ff6b2c"></span>Mano de obra <strong>' + money(c.labor) + '</strong></span><span style="display:flex;align-items:center;gap:8px"><span style="width:10px;height:10px;border-radius:3px;background:#e8ecf2"></span>Materiales <strong>' + money(c.matCost) + '</strong></span></div>' +
      '<div class="pkpi">' + kpis + '</div><small style="display:block;margin-top:12px;font-size:12px">Valores de ejemplo, en pesos colombianos.</small></div>';

    function acc(i, title, sum, chip, warn, detail) {
      var o = S.open[i];
      return '<div class="pacc' + (o ? ' open' : '') + '"><button type="button" data-a="sec" data-i="' + i + '" data-f="sec' + i + '" aria-expanded="' + o + '"><span class="t"><b>' + title + '</b><small>' + sum + '</small></span><span class="c' + (warn ? ' w' : '') + '">' + chip + '</span><span class="h">' + (o ? 'Ocultar ▴' : 'Ver detalle ▾') + '</span></button>' + (o ? '<div class="det">' + detail + '</div>' : '') + '</div>';
    }
    var gopts = GUIDES.map(function (g, i) {
      var on = p.guide === i;
      return '<button type="button" data-a="guide" data-i="' + i + '" data-f="guide' + i + '" aria-pressed="' + on + '" style="display:block;width:100%;text-align:left;padding:10px 12px;margin-bottom:6px;border-radius:8px;border:2px solid ' + (on ? '#16181c' : '#e1e4e0') + ';background:' + (on ? '#f5f6f4' : '#fff') + ';color:#16181c;cursor:pointer"><span style="display:block;font-size:14px;font-weight:600">' + g.code + ' ' + g.name + '</span><span class="p-mute" style="display:block">' + g.rev + (g.cause === p.cause ? '. La IA la encontró para esta causa.' : '') + '</span></button>';
    }).join('') + '<button type="button" data-a="guide" data-i="-1" data-f="guide-1" aria-pressed="' + (p.guide < 0) + '" style="display:block;width:100%;text-align:left;padding:10px 12px;margin-bottom:6px;border-radius:8px;border:2px solid ' + (p.guide < 0 ? '#16181c' : '#e1e4e0') + ';background:' + (p.guide < 0 ? '#f5f6f4' : '#fff') + ';color:#16181c;cursor:pointer"><span style="display:block;font-size:14px;font-weight:600">Sin guía</span><span class="p-mute" style="display:block">La IA sugiere los ítems; tú los revisas.</span></button>';
    var dG = '<div style="font-size:14px;color:#4a4f57">' + (G ? G.rev + '. La IA la encontró en la biblioteca y armó los ítems a partir de ella.' : 'La IA no encontró una guía para este procedimiento y sugiere una orden sin guía. Los ítems son una sugerencia y necesitan tu revisión.') + '</div>' +
      '<div style="margin-top:10px">' + btn('pickg', null, 'po', S.pickG ? 'Cerrar la lista de guías' : 'Cambiar la guía', ' aria-expanded="' + S.pickG + '"') + '</div>' + (S.pickG ? '<div style="margin-top:10px">' + gopts + '</div>' : '');
    var items = p.items.map(function (x, i) {
      return '<div class="prow"><span class="grow">' + esc(x.t) + '<span class="ptag" style="background:' + tagFor[x.src][1] + '">' + tagFor[x.src][0] + '</span></span><span class="p-mute" style="flex:none;font-size:13px">' + hf(x.h) + '</span>' + btn('rmitem', i, 'pg', 'Quitar', ' aria-label="Quitar el ítem ' + esc(x.t) + '"') + '</div>';
    }).join('');
    var dI = items + (p.items.length ? '' : '<div class="pn" style="margin-bottom:8px">La orden no tiene ítems. Agrega al menos uno o elige una guía.</div>') +
      '<label class="p-lab" for="dm-newitem" style="margin-top:12px">Agregar un ítem (se estima en 1 h)</label><div style="display:flex;gap:8px"><input id="dm-newitem" class="pin" type="text" data-in="newitem" value="' + esc(S.newItem) + '">' + btn('additem', null, 'po', 'Agregar') + '</div>';
    var people = p.people.map(function (ri, i) {
      var r = ROSTER[ri];
      return '<div class="prow"><span class="grow"><b>' + r.name + '</b><small>' + r.role + '</small><small>' + hf(c.perP) + ' a ' + money(r.rate) + ' por hora</small></span><b style="flex:none;font-size:14px">' + money(r.rate * c.perP) + '</b>' + btn('rmp', i, 'pg', 'Quitar', ' aria-label="Quitar a ' + r.name + '"') + '</div>';
    }).join('');
    var popts = ROSTER.map(function (r, ri) { return [r, ri]; }).filter(function (x) { return p.people.indexOf(x[1]) < 0; }).map(function (x) {
      return '<button type="button" data-a="addp" data-i="' + x[1] + '" data-f="addp' + x[1] + '" style="display:block;width:100%;text-align:left;padding:8px 12px;margin-bottom:6px;border-radius:8px;border:1px dashed #8d95a0;background:#fff;color:#16181c;cursor:pointer"><span style="display:block;font-size:14px;font-weight:600">' + x[0].name + '</span><span class="p-mute" style="display:block">' + x[0].role + '. ' + x[0].note + '</span></button>';
    }).join('');
    var why = p.cause === 1 ? 'Una persona conoce el acople de esta bomba y la otra cubre la parte eléctrica.' : 'Una tiene la certificación para trabajo en baja tensión y la otra hace las pruebas de aislamiento.';
    var dP = '<div class="p-mute" style="font-size:13px;margin-bottom:10px">' + why + '</div>' + people +
      btn('pickp', null, 'po sm', S.pickP ? 'Cerrar la lista' : 'Agregar una persona', ' aria-expanded="' + S.pickP + '"') + (S.pickP ? '<div style="margin-top:8px">' + popts + '</div>' : '');
    var stockTxt = function (n) { return n > 0 ? 'En bodega (' + n + ')' : 'Sin stock, requiere compra'; };
    var mats = p.mats.map(function (ci, i) {
      var m = CATALOG[ci];
      return '<div class="prow"><span class="grow"><b>' + m.name + '</b><small>' + m.qty + '. <span style="font-weight:600;color:' + (m.stock >= m.n ? '#1f7a35' : '#b13a0a') + '">' + stockTxt(m.stock) + '</span></small></span><b style="flex:none;font-size:14px">' + money(m.n * m.unit) + '</b>' + btn('rmm', i, 'pg', 'Quitar', ' aria-label="Quitar ' + m.name + '"') + '</div>';
    }).join('');
    var mopts = CATALOG.map(function (m, ci) { return [m, ci]; }).filter(function (x) { return p.mats.indexOf(x[1]) < 0; }).map(function (x) {
      return '<button type="button" data-a="addm" data-i="' + x[1] + '" data-f="addm' + x[1] + '" style="display:block;width:100%;text-align:left;padding:8px 12px;margin-bottom:6px;border-radius:8px;border:1px dashed #8d95a0;background:#fff;color:#16181c;cursor:pointer"><span style="display:block;font-size:14px;font-weight:600">' + x[0].name + '</span><span class="p-mute" style="display:block">' + x[0].qty + ', ' + money(x[0].n * x[0].unit) + '. ' + stockTxt(x[0].stock) + '</span></button>';
    }).join('');
    var dM = mats + btn('pickm', null, 'po sm', S.pickM ? 'Cerrar la lista' : 'Agregar un material', ' aria-expanded="' + S.pickM + '"') + (S.pickM ? '<div style="margin-top:8px">' + mopts + '</div>' : '');
    var allOpen = S.open.every(Boolean);
    return '<h3 class="p-h">Orden de mantenimiento OM-2041</h3><p class="p-sub">Borrador de la IA para ' + (S.aviso ? S.aviso.asset : 'la bomba') + '. Esto es lo que enviarías a aprobación. Abre cada sección para ver el detalle y cambiarlo.</p>' + brief +
      '<div class="pc" style="padding:12px 16px;margin-bottom:16px"><div class="p-sec" style="margin-bottom:6px">Antes de enviar</div>' + checks + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><div class="p-sec" style="margin:0">Detalle por sección</div>' + btn('secall', null, 'po sm', allOpen ? 'Ocultar todo el detalle' : 'Ver todo el detalle') + '</div>' +
      acc(0, 'Guía de mantenimiento', G ? G.code + ' ' + G.name : 'Sin guía: la IA sugirió los ítems', G ? 'En biblioteca' : 'Sin guía', !G, dG) +
      acc(1, 'Ítems de la orden', p.items.length + (p.items.length === 1 ? ' ítem' : ' ítems'), hf(c.totalH), false, dI) +
      acc(2, 'Personas', p.people.length ? p.people.map(function (ri) { return ROSTER[ri].name; }).join(' y ') : 'Sin personas asignadas', money(c.labor), false, dP) +
      acc(3, 'Materiales', p.mats.length + (p.mats.length === 1 ? ' material' : ' materiales') + (c.noStock ? ', ' + c.noStock + ' sin stock' : ''), money(c.matCost), !!c.noStock, dM) +
      '<div style="margin-top:10px">' + btn('sendplan', null, 'pb', 'Enviar la orden a aprobación', p.items.length ? '' : ' disabled') + '</div>';
  }

  function vApr() {
    var rows = PERMIT.map(function (t, i) {
      return '<button type="button" class="pbtn' + (S.permit[i] ? ' on' : '') + '" data-a="permit" data-i="' + i + '" data-f="permit' + i + '" aria-pressed="' + S.permit[i] + '"><span class="pbox">' + (S.permit[i] ? '✓' : '') + '</span>' + t + '</button>';
    }).join('');
    var all = S.permit.every(Boolean);
    return '<h3 class="p-h">Permiso de trabajo</h3><p class="p-sub">Intervención eléctrica en el motor M-2. Solo una persona responsable puede autorizarla.</p>' + rows +
      '<div class="p-wrap" style="gap:10px;margin-top:6px">' + btn('approve', null, 'pb ok', 'Autorizar el trabajo', all ? '' : ' disabled') +
      '<button type="button" data-a="askai" data-f="askai" aria-disabled="true" style="display:inline-flex;align-items:center;gap:10px;font-size:14px;padding:11px 16px;border-radius:8px;border:1px dashed #c3c8cc;background:#f1f2f0;color:#6b727b;opacity:.8;cursor:not-allowed;text-decoration:line-through;text-decoration-color:#c3c8cc"><span style="text-decoration:none;display:inline-block;font-size:11.5px;font-weight:700;padding:1px 7px;border-radius:8px;background:#e1e4e0;color:#5b616b">No disponible</span>Aprobación por la IA</button></div>' +
      (S.refused ? '<div class="pn" style="margin-top:12px"><strong>Esta opción está desactivada.</strong> Autorizar una intervención eléctrica requiere a una persona con responsabilidad. En trabajos de bajo riesgo, la empresa puede decidir qué aprueba la IA; en este no.</div>' : '');
  }

  function analysis() {
    var p = P(), nMatched = S.repRows.filter(function (r) { return r.matched; }).length;
    var pending = p.items.filter(function (_, i) { return !(S.repRows[i] && S.repRows[i].matched) && !S.repManual[i]; }).length;
    return { p: p, nMatched: nMatched, pending: pending, all: S.repPhase === 'done' && p.items.length > 0 && pending === 0 };
  }
  function vExec() {
    var c = calc(), p = c.p, G = c.G, a = analysis(), done = S.repPhase === 'done';
    var asset = S.aviso ? S.aviso.asset : 'la bomba', place = S.aviso && S.aviso.place;
    var paper = p.items.map(function (x) { return '<div>[ ] ' + esc(x.t) + '</div>'; }).join('');
    var chips = SAMPLES.map(function (x, i) { return '<button type="button" data-a="file" data-i="' + i + '" data-f="file' + i + '" style="text-align:left;padding:9px 14px;border-radius:8px;border:1px solid #16181c;background:#fff;color:#16181c;cursor:pointer"><span style="display:block;font-size:14px;font-weight:600">' + x.label + '</span><span class="p-mute" style="display:block;font-size:12px">' + x.name + '</span></button>'; }).join('');
    var steps = ['Abriendo el archivo', 'Extrayendo el texto', 'Cruzando el informe con la orden'].map(function (t, i) {
      var d = S.repPhase === 'done' || S.repStep > i + 1, act = S.repStep === i + 1 && S.repPhase === 'reading';
      return '<div class="pstep" style="color:' + (d || act ? '#16181c' : '#8d95a0') + '"><i style="background:' + (d ? '#1f7a35' : (act ? '#d9480f' : '#c7ccc8')) + '">' + (d ? '✓' : (act ? '…' : '')) + '</i>' + t + '</div>';
    }).join('');
    var upload = !S.repFile
      ? '<div class="pdrop"><div style="font-size:14px;font-weight:600">Adjunta el informe</div><div class="p-mute" style="font-size:13px;margin:2px 0 12px">Para probar, elige un archivo de ejemplo</div><div class="p-wrap" style="justify-content:center">' + chips + '</div></div>'
      : '<div class="pfile"><span class="ext">' + S.repFile.name.split('.').pop().toUpperCase() + '</span><span style="flex:1;min-width:0"><span style="display:block;font-size:14px;font-weight:600">' + S.repFile.name + '</span><span class="p-mute" style="display:block">' + S.repFile.size + '</span></span>' + btn('rmfile', null, 'pg', 'Quitar') + '</div>' +
        '<div style="margin-top:12px">' + steps + '</div>' + (S.repText ? '<div style="margin-top:12px"><div class="p-sec" style="margin-bottom:6px">Texto extraído del archivo</div><div class="pext">' + esc(S.repText) + '</div></div>' : '');
    var result = '';
    if (done) {
      var nums = function (u) { return S.repVals.filter(function (v) { return v.slice(-u.length) === u; }).map(function (v) { return parseFloat(v.replace(',', '.')); }); };
      var aisl = nums('Ω'), amps = nums(' A'), bl = [];
      bl.push(a.nMatched + ' de ' + p.items.length + ' ítems de la orden aparecen en el informe.');
      if (aisl.length) bl.push('Aislamiento medido: ' + aisl.join(', ').replace(/\./g, ',') + ' MΩ. ' + (Math.min.apply(null, aisl) < 100 ? 'Está por debajo del mínimo de 100 MΩ, así que confirma el diagnóstico.' : 'Está sobre el mínimo de 100 MΩ.'));
      if (amps.length) { var mx = Math.max.apply(null, amps); bl.push('Corriente registrada: ' + mx + ' A, ' + (mx <= 40 ? 'dentro del ajuste de 40 A de la protección.' : 'por encima del ajuste de 40 A.')); }
      if (!aisl.length && !amps.length) bl.push('El informe no trae valores medidos. Esos datos quedan sin registrar.');
      if (a.pending) bl.push(a.pending + (a.pending === 1 ? ' ítem no tiene respaldo en el informe y necesita tu confirmación.' : ' ítems no tienen respaldo en el informe y necesitan tu confirmación.'));
      var head = a.nMatched === p.items.length ? 'El informe respalda toda la orden.' : (a.nMatched === 0 ? 'El informe casi no permite confirmar el trabajo.' : 'El informe respalda una parte de la orden.');
      var rows = p.items.map(function (it, i) {
        var r = S.repRows[i] || { matched: false, snip: '' }, man = !!S.repManual[i], ok = r.matched || man;
        return '<div style="padding:10px 12px;margin-bottom:8px;border:1px solid ' + (ok ? '#cfe5d3' : '#f0b98f') + ';background:' + (ok ? '#f6fbf7' : '#fff6ee') + ';border-radius:8px"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px"><span style="flex:none;font-size:12px;font-weight:700;padding:2px 9px;border-radius:8px;background:' + (ok ? '#dbeedd' : '#fde1c8') + ';color:' + (ok ? '#14532d' : '#7a3410') + '">' + (r.matched ? 'En el informe' : (man ? 'Confirmado por ti' : 'No aparece')) + '</span><span style="flex:1 1 220px;min-width:0;font-size:14px;font-weight:600">' + esc(it.t) + '</span>' +
          (r.matched ? '' : btn('manual', i, 'po sm' + (man ? ' on' : ''), man ? 'Quitar confirmación' : 'Confirmar que se hizo', ' aria-pressed="' + man + '"')) + '</div><div class="p-mute" style="margin-top:4px">' +
          (r.matched ? (r.snip ? 'Informe: "' + esc(r.snip) + '"' : 'Mencionado en el informe.') : (man ? 'Una persona confirmó que se hizo, aunque el informe no lo diga.' : 'El informe no lo menciona. Confirma que se hizo o vuelve a pedirle el detalle al técnico.')) + '</div></div>';
      }).join('');
      var propDefs = [S.repVals.length ? 'Guardar las lecturas del informe en el historial del equipo' : 'Pedirle al técnico las lecturas que faltan: aislamiento y corriente',
        a.pending ? 'Devolver los ítems sin respaldo al técnico para que los aclare' : 'Programar una nueva medición de aislamiento del motor a los 3 meses'];
      var props = propDefs.map(function (t, i) {
        var on = !!S.repAcc[i];
        return '<div class="prow" style="border-color:' + (on ? '#cfe5d3' : '#e1e4e0') + ';background:' + (on ? '#f6fbf7' : '#fff') + '"><span class="grow">' + t + '</span>' + btn('prop', i, 'po sm' + (on ? ' on' : ''), on ? 'Aceptada ✓' : 'Aceptar', ' aria-pressed="' + on + '"') + '</div>';
      }).join('');
      result = '<div style="margin-top:14px"><div class="pn warm" style="padding:14px 16px;border-radius:12px;margin-bottom:12px"><div class="p-mute" style="font-size:13px">Análisis de la IA</div><div style="font-size:18px;font-weight:700;margin:2px 0 8px">' + head + '</div>' +
        bl.map(function (t) { return '<div style="display:flex;gap:10px;padding:3px 0;font-size:14px"><span style="flex:none;color:#d9480f;font-weight:700">+</span><span>' + t + '</span></div>'; }).join('') + '</div>' +
        '<div class="pc" style="margin-bottom:12px"><strong style="font-size:15px">Ítem por ítem</strong><div class="p-mute" style="font-size:13px;margin:2px 0 10px">' + a.nMatched + ' de ' + p.items.length + ' ítems aparecen en el informe.' + (a.pending ? ' Faltan ' + a.pending + ' por confirmar.' : ' Todo quedó confirmado.') + '</div>' + rows + '</div>' +
        '<div class="pc"><strong style="font-size:15px">La IA propone</strong><div class="p-mute" style="font-size:13px;margin:2px 0 10px">Nada se hace solo: tú decides cuáles aceptar.</div>' + props +
        '<div style="margin-top:8px">' + btn('finish', null, 'pb ok', 'Aceptar el informe y pasar al cierre', a.all ? '' : ' disabled') + '</div><div class="p-mute" style="margin-top:6px">' + (a.all ? 'Quedan registrados los ítems que aparecen en el informe y los que confirmó una persona.' : 'Confirma los ítems que faltan para poder pasar al cierre.') + '</div></div></div>';
    }
    return '<h3 class="p-h">En campo: motor de ' + asset + '</h3><p class="p-sub">El técnico trabaja con la guía impresa. La plataforma no le pide nada mientras está en campo.</p>' +
      '<div class="pc" style="margin-bottom:14px"><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px"><strong style="font-size:15px">Paquete que se imprime para el técnico</strong>' + btn('print', null, 'po sm', S.printOpen ? 'Ocultar la hoja ▴' : 'Ver la hoja impresa ▾', ' aria-expanded="' + S.printOpen + '"') + '</div>' +
      '<div style="font-size:14px;color:#4a4f57;margin-top:6px">La orden OM-2041, la guía, el permiso de trabajo firmado y una hoja para anotar lecturas.</div>' +
      (S.printOpen ? '<div class="ppaper"><div style="font-weight:700">OM-2041  Motor de ' + asset.toLowerCase() + (place ? ', ' + place : '') + '</div><div style="color:#5b616b;margin-bottom:8px">' + (G ? G.code + ' ' + G.name : 'Orden sin guía') + '. Permiso de trabajo firmado: sí.</div>' + paper + '<div style="margin-top:10px">Aislamiento: ______ MΩ &nbsp; Corriente: ______ A</div><div>Observaciones: ______________________________</div><div style="margin-top:6px">Técnico: ____________ &nbsp; Fecha: ________</div></div>' : '') + '</div>' +
      '<div class="pc"><strong style="font-size:15px">Cuando el técnico vuelve: adjuntar el informe</strong><div style="font-size:14px;color:#4a4f57;margin:4px 0 12px">Sirve cualquier formato: un informe completo, una nota corta o la foto de la hoja. La IA lo lee y lo cruza con la orden.</div>' + upload + '</div>' + result;
  }

  function vCierre() {
    var p = P(), asset = S.aviso ? S.aviso.asset : 'la bomba', place = S.aviso && S.aviso.place;
    var done = p.items.map(function (x) { return x.t.toLowerCase(); }).join(', ').replace('m-2', 'M-2').replace('q2', 'Q2');
    var propDefs = [S.repVals.length ? 'Guardar las lecturas del informe en el historial del equipo' : 'Pedirle al técnico las lecturas que faltan: aislamiento y corriente',
      analysis().pending ? 'Devolver los ítems sin respaldo al técnico para que los aclare' : 'Programar una nueva medición de aislamiento del motor a los 3 meses'];
    var acc = propDefs.filter(function (_, i) { return S.repAcc[i]; }).map(function (t) { return t.charAt(0).toLowerCase() + t.slice(1); });
    var summary = 'Orden OM-2041. Motor de ' + asset.toLowerCase() + (place ? ' en ' + place : '') + '. Causa confirmada: ' + (S.cause >= 0 ? CAUSES[S.cause].toLowerCase() : 'sin definir') + '. Ítems ejecutados: ' + (done || 'ninguno') + '. Informe de campo adjunto.' + (acc.length ? ' Acciones aceptadas: ' + acc.join('; ') + '.' : '');
    var pattern = S.cause === 0
      ? 'la resistencia de aislamiento de este motor bajó en cinco mediciones seguidas antes de la falla. Se sugiere crear una alerta cuando baje de un valor intermedio y revisar la humedad en la planta norte.'
      : 'este motor ya mostraba señales en las lecturas de los últimos meses. Se sugiere programar una inspección de seguimiento.';
    return '<h3 class="p-h">Cierre de la orden</h3><p class="p-sub">La IA redactó el resumen y buscó patrones. El supervisor decide qué queda.</p>' +
      '<div class="pc" style="margin-bottom:12px"><div class="p-mute" style="font-size:13px;margin-bottom:6px">Resumen redactado por la IA</div><div style="font-size:15px">' + esc(summary) + '</div></div>' +
      '<div class="pn warm" style="margin-bottom:14px"><strong>Patrón detectado:</strong> ' + pattern + '</div>' + btn('close', null, 'pb', 'Aceptar y cerrar la orden');
  }

  function vFinal() {
    var counts = { hace: 0, propone: 0, persona: 0 };
    DEFS.forEach(function (d) { counts[d.lv]++; });
    var tally = [[counts.hace, counts.hace === 1 ? 'etapa que hizo la IA' : 'etapas que hizo la IA'],
      [counts.propone, counts.propone === 1 ? 'etapa en que la IA propuso y una persona decidió' : 'etapas en que la IA propuso y una persona decidió'],
      [counts.persona, counts.persona === 1 ? 'etapa solo de personas' : 'etapas solo de personas']]
      .map(function (t) { return '<div class="pc"><b>' + t[0] + '</b><div class="p-mute" style="font-size:13px;margin-top:4px">' + t[1] + '</div></div>'; }).join('');
    return '<h3 class="p-h" style="font-size:24px">Recorrido completo</h3><p class="p-sub" style="font-size:15px;color:#4a4f57;max-width:60ch;margin-bottom:18px">La IA ordenó, propuso y redactó. Las decisiones que importaban las tomaron personas, y todo quedó registrado.</p>' +
      '<div class="ptally">' + tally + '</div>' + btn('restart', null, 'pb dark', 'Volver a empezar') +
      '<div class="pend"><div style="flex:1 1 260px"><strong style="display:block;font-size:16px">¿Esto se parece a tu planta?</strong><span style="font-size:14px;color:#4a4f57">Cuéntame cómo trabajan hoy y vemos qué parte tendría sentido.</span></div><a class="btn primary" href="' + (document.getElementById('mail') ? document.getElementById('mail').getAttribute('href') : '#contacto') + '">Cuéntame el problema</a></div>';
  }

  function renderPlatform() {
    var cur = S.stage, role = S.closed ? 'Dirección' : DEFS[cur].role;
    var crumb = S.aviso ? 'OM-2041, ' + esc(S.aviso.asset) + (S.aviso.place ? ', ' + S.aviso.place : '') : 'Aún sin orden';
    var body = S.closed ? vFinal() : [vAviso, vDiag, vPlan, vApr, vExec, vCierre][cur]();
    var foot = (!S.closed && cur > 0) ? '<div class="pl-foot">' + btn('prev', null, 'po', '← Volver a la etapa anterior') + '</div>' : '';
    elPlat.innerHTML = '<div class="pl-head"><strong>Plataforma de mantenimiento</strong><span>Vista de: <b>' + role + '</b></span></div><div class="pl-crumb">' + crumb + '</div><div class="pl-main">' + body + '</div>' + foot;
  }

  /* ---------- render con foco conservado ---------- */
  var lastStage = -1;
  function render() {
    var ae = document.activeElement, key = ae && root.contains(ae) ? ae.getAttribute('data-f') || ae.id : null;
    var selStart = null;
    if (ae && ae.id && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT')) { selStart = [ae.selectionStart, ae.selectionEnd]; }
    renderProcess();
    renderPlatform();
    var cur = S.closed ? 6 : S.stage;
    if (cur !== lastStage) {
      if (elSr) elSr.textContent = S.closed ? 'Recorrido completo' : 'Etapa ' + (S.stage + 1) + ' de 6: ' + DEFS[S.stage].name;
      if (lastStage >= 0 && elFrame.getBoundingClientRect().top < 60) elFrame.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      lastStage = cur;
    }
    if (key) {
      var el = root.querySelector('[data-f="' + key + '"]') || (key.indexOf('dm-') === 0 ? document.getElementById(key) : null);
      if (el) { el.focus({ preventScroll: true }); if (selStart && el.setSelectionRange) { try { el.setSelectionRange(selStart[0], selStart[1]); } catch (e) {} } }
    }
  }

  /* ---------- eventos ---------- */
  function act(a, i) {
    var n = i === undefined ? null : parseInt(i, 10);
    var p = P();
    switch (a) {
      case 'go': set({ stage: n }); break;
      case 'prev': set({ stage: Math.max(0, S.stage - 1) }); break;
      case 'chip': clearTimers(); set({ text: AVISOS[n].text, aviso: null, ask: false, busy: false, done: S.done.map(function (d, k) { return k === 0 ? false : d; }) }); break;
      case 'send': sendAviso(); break;
      case 'asset': finishAviso('Bomba ' + n, hasRisk(S.text)); break;
      case 'ev': set({ evShown: !S.evShown }); break;
      case 'evtab': set({ ev: i }); break;
      case 'node': set({ node: n }); break;
      case 'metric': set({ metric: n }); break;
      case 'pt': set({ pt: n }); break;
      case 'cause': set({ cause: n }); break;
      case 'confirm': if (S.cause >= 0) set({ done: mark(1), stage: 2, plan: (S.plan && S.plan.cause === S.cause) ? S.plan : buildPlan(S.cause), pickG: false, pickP: false, pickM: false }); break;
      case 'sec': set({ open: S.open.map(function (v, k) { return k === n ? !v : v; }) }); break;
      case 'secall': var all = S.open.every(Boolean); set({ open: [!all, !all, !all, !all] }); break;
      case 'pickg': set({ pickG: !S.pickG }); break;
      case 'guide':
        if (n >= 0) set({ plan: { cause: p.cause, guide: n, items: guideItems(GUIDES[n]), mats: GUIDES[n].mats.slice(), people: p.people }, pickG: false });
        else set({ plan: { cause: p.cause, guide: -1, items: freeItems(p.cause), mats: [1, 2], people: p.people }, pickG: false });
        break;
      case 'rmitem': setPlan({ items: p.items.filter(function (_, k) { return k !== n; }) }); break;
      case 'additem': var t = S.newItem.trim(); if (t) { S.newItem = ''; setPlan({ items: p.items.concat({ t: t, h: 1, src: 'user' }) }); } break;
      case 'pickp': set({ pickP: !S.pickP }); break;
      case 'addp': S.pickP = false; setPlan({ people: p.people.concat(n) }); break;
      case 'rmp': setPlan({ people: p.people.filter(function (_, k) { return k !== n; }) }); break;
      case 'pickm': set({ pickM: !S.pickM }); break;
      case 'addm': S.pickM = false; setPlan({ mats: p.mats.concat(n) }); break;
      case 'rmm': setPlan({ mats: p.mats.filter(function (_, k) { return k !== n; }) }); break;
      case 'sendplan': if (p.items.length) set({ done: mark(2), stage: 3 }); break;
      case 'permit': set({ permit: S.permit.map(function (v, k) { return k === n ? !v : v; }) }); break;
      case 'approve': if (S.permit.every(Boolean)) { clearTimers(); set({ done: mark(3), stage: 4, repFile: null, repStep: 0, repText: '', repPhase: 'idle', repRows: [], repVals: [], repManual: [], repAcc: [false, false], printOpen: false }); } break;
      case 'askai': set({ refused: true }); break;
      case 'print': set({ printOpen: !S.printOpen }); break;
      case 'file': attach(SAMPLES[n]); break;
      case 'rmfile': clearTimers(); set({ repFile: null, repStep: 0, repText: '', repPhase: 'idle', repRows: [], repVals: [], repManual: [], repAcc: [false, false] }); break;
      case 'manual': var mm = S.repManual.slice(); mm[n] = !mm[n]; set({ repManual: mm }); break;
      case 'prop': var pa = S.repAcc.slice(); pa[n] = !pa[n]; set({ repAcc: pa }); break;
      case 'finish': if (analysis().all) set({ done: mark(4), stage: 5 }); break;
      case 'close': set({ done: mark(5), closed: true }); break;
      case 'restart': clearTimers(); lastStage = -1; S = fresh(); render(); break;
    }
  }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]');
    if (!b || !root.contains(b) || b.disabled) return;
    act(b.getAttribute('data-a'), b.getAttribute('data-i') === null ? undefined : b.getAttribute('data-i'));
  });
  root.addEventListener('input', function (e) {
    var k = e.target.getAttribute('data-in');
    if (k === 'text') S.text = e.target.value;
    else if (k === 'newitem') S.newItem = e.target.value;
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.getAttribute('data-in') === 'newitem') { e.preventDefault(); act('additem'); }
  });

  render();
})();
