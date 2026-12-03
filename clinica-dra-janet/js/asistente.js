/* ============================================================
   ASISTENTE · entiende la pregunta y decide qué mostrar
   ENTENDER (palabras) -> DECIDIR (tema) -> ACTUAR (la página muestra la respuesta)
   Usa las "claves" de js/contenido.js. Más adelante puede reemplazarse por un modelo de IA.
   ============================================================ */
const OTRO_TEMA = 'Eso queda fuera de lo que puedo responder, pero con gusto te ayudo con la clínica: servicios, casos clínicos, información de la doctora y de las instalaciones, contacto y citas, o el aviso de privacidad. ¿Qué te interesa?';
// palabras de uso diario → servicio de la página
const SINON = { chueco: 'ortodoncia', chuecos: 'ortodoncia', chueca: 'ortodoncia', chuecas: 'ortodoncia', torcido: 'ortodoncia', torcidos: 'ortodoncia', enderezar: 'ortodoncia', apinados: 'ortodoncia', apinamiento: 'ortodoncia', alineadores: 'ortodoncia', separados: 'ortodoncia',
  sangran: 'periodoncia', sangrado: 'periodoncia', sangra: 'periodoncia', aliento: 'periodoncia', inflamadas: 'periodoncia', amarillos: 'rehabilitacion', amarillentos: 'rehabilitacion', manchados: 'rehabilitacion', blanquear: 'rehabilitacion',
  falta: 'implantes', faltan: 'implantes', perdi: 'implantes', hueco: 'implantes', bruxismo: 'rehabilitacion', rechino: 'rehabilitacion', sensibilidad: 'operatoria', picado: 'operatoria', picada: 'operatoria', empaste: 'operatoria', empastes: 'operatoria', conducto: 'otros', conductos: 'otros', extraer: 'otros', extraccion: 'otros', muelas: 'otros' };
const Asistente = {
  // minúsculas, sin acentos ni signos
  normalizar(t) {
    return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
  },

  // Corrige faltas de ortografía comunes (kiero ajendar una sita → quiero agendar una cita) comparando con las palabras que conoce el sitio y el modelo
  corregir(texto) {
    const extras = ['quiero', 'agendar', 'cita', 'citas', 'precio', 'precios', 'costo', 'costos', 'consulta', 'valoracion', 'reprogramar', 'cancelar', 'apartar', 'reservar', 'doctora', 'consultorio', 'instalaciones', 'ortodoncia', 'implantes', 'limpieza', 'blanqueamiento', 'carillas', 'resinas', 'brackets'];
    if (!this._lex) {
      const claves = [...SITIO.servicios, ...SITIO.casos, SITIO.doctora, SITIO.contacto].flatMap(x => x.claves || []);
      this._lex = new Set([...extras, ...claves]);
    }
    const lex = new Set([...this._lex, ...((window.Clasificador && Clasificador.vocabulario) || [])]);
    const dist = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return max + 1; let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[b.length]; };
    const variantes = w => [...new Set([w, w.replace(/^k(?=[ie])/, 'qu').replace(/k/g, 'c'), w.replace(/j(?=[ei])/g, 'g'), w.replace(/s(?=[ei])/g, 'c'), w.replace(/z(?=[ei])/g, 'c'), w.replace(/v/g, 'b'), w.replace(/b/g, 'v'), w.replace(/^k(?=[ie])/, 'qu').replace(/j(?=[ei])/g, 'g').replace(/s(?=[ei])/g, 'c')])];
    const base = this.normalizar(texto).replace(/\ben (que|cuales) casos?\b/g, 'cuando');   // "en qué casos se usa X" no es pedir casos clínicos
    return base.split(' ').filter(Boolean).map(w => {
      if (lex.has(w) || w.length < 4) return w;
      const vs = variantes(w); const hit = vs.find(v => lex.has(v)); if (hit) return hit;
      const max = w.length >= 7 ? 2 : 1; let mejor = null, d0 = max + 1;
      for (const v of vs) for (const c of lex) { if (c[0] !== v[0] && c[0] !== w[0]) continue; const d = dist(v, c, max); if (d < d0) { d0 = d; mejor = c; } }
      return mejor && d0 <= max ? mejor : w;
    }).join(' ');
  },

  // Busca un elemento del sitio por su id y dice a qué área pertenece
  buscar(id) {
    let item = SITIO.servicios.find(x => x.id === id);   if (item) return { area: 'servicios', item };
    item = SITIO.casos.find(x => x.id === id);           if (item) return { area: 'casos', item };
    if (id === 'doctora')  return { area: 'nosotros', item: SITIO.doctora };
    if (id === 'contacto') return { area: 'contacto', item: SITIO.contacto };
    return null;
  },

  // Devuelve { area, item?, todos?, texto }  ·  Siempre contesta algo.
  // "pista" (opcional) = resultado de la red neuronal { dominio, confianza }: se usa cuando las palabras clave no bastan.
  responder(texto, pista) {
    const q = this.corregir(texto).split(' ').filter(Boolean);
    const tiene = (...palabras) => palabras.some(p => q.includes(p));
    const puntos = it => it.claves.reduce((n, c) => n + (q.includes(c) ? 2 : 0), 0);
    const mejor = lista => lista.map(l => ({ ...l, p: puntos(l.item) })).filter(l => l.p > 0).sort((a, b) => b.p - a.p)[0];
    const dominio = pista && pista.dominio && pista.confianza >= .5 ? pista.dominio : null;
    const tema = pista && pista.tema && pista.temaConfianza >= .5 ? pista.tema : null;
    // el modelo de tema dice "de qué trata"; aquí se traduce al servicio de la página que corresponde
    const TEMA_SERVICIO = { implantes: 'implantes', ortodoncia: 'ortodoncia', periodoncia: 'periodoncia', rehabilitacion: 'rehabilitacion', protesis: 'protesis', operatoria: 'operatoria', resinas: 'operatoria',
      blanqueamiento: 'rehabilitacion', limpieza: 'rehabilitacion', carillas: 'estetica', diseno_sonrisa: 'estetica', endodoncia: 'otros' };
    const legal = { area: 'legal', item: SITIO.legal, texto: 'Puedes consultar el aviso de privacidad, los términos y condiciones y la política de cookies en la sección Legal. Por ahora esos textos están pendientes de publicación.' };

    if (tiene('hola', 'buenas', 'buenos', 'gracias', 'adios', 'hasta') && q.length <= 4)
      return { area: 'otro', texto: tiene('gracias') ? '¡Con gusto! Si necesitas algo más sobre nuestros servicios, casos clínicos, la doctora o cómo contactarnos, aquí estoy.' : tiene('adios', 'hasta') ? '¡Hasta pronto! Aquí estaré cuando quieras volver a preguntar.' : '¡Hola! Soy el asistente de la Clínica Dra. Janet. ¿Sobre qué servicio te gustaría saber?' };

    // aviso de privacidad, términos y cookies (por palabras clave y por el modelo)
    if (tiene('privacidad', 'cookies', 'terminos', 'condiciones', 'aviso', 'legal') || dominio === 'legal') return legal;
    // quiere agendar: palabras clave (más fiables que la red para esto) o el modelo de intención
    const quiereCita = (tiene('cita', 'citas', 'agendar', 'agenda', 'apartar', 'reservar', 'reservacion', 'programar', 'reprogramar', 'cancelar', 'turno') && !tiene('precio', 'costo', 'cuesta')) || (tiene('valoracion', 'consulta', 'revision') && tiene('quiero', 'necesito', 'quisiera', 'apartar', 'reservar', 'agendar', 'programar', 'puedo', 'deseo'));
    if (quiereCita) return { area: 'contacto', item: SITIO.contacto, texto: 'Con gusto. Para agendar, reprogramar o cancelar tu cita, aquí tienes los datos de contacto de la clínica.' };
    if (pista && pista.intencion === 'solicitar_cita' && pista.intencionConfianza >= .5) return { area: 'contacto', item: SITIO.contacto, texto: SITIO.contacto.respuesta };

    // palabras que sí son propias de la clínica (si no aparece ninguna y la frase es rara, es otro tema)
    const GENERICAS = new Set(['quien', 'donde', 'estudio', 'led', 'cafe', 'puente', 'espacios', 'mordida']);
    const PROPIAS = new Set([...SITIO.servicios, ...SITIO.casos, SITIO.doctora, SITIO.contacto].flatMap(x => x.claves || []).filter(c => !GENERICAS.has(c)));
    ['precio', 'precios', 'costo', 'costos', 'cuesta', 'cuanto', 'presupuesto', 'consultorio', 'instalaciones', 'dentista', 'diente', 'dientes', 'muela', 'muelas', 'dental', 'dentales', 'doctora', 'clinica', 'sonrisa', 'tratamiento', 'tratamientos', 'servicios', 'servicio', 'caso', 'casos', 'datos', 'rampa', 'sala', 'rayos', 'escaner'].forEach(x => PROPIAS.add(x));
    const propia = q.some(w => PROPIAS.has(w) || SINON[w]);
    if (pista && pista.fueraDeTema && !propia) return { area: 'servicios', todosServicios: true, texto: OTRO_TEMA };
    if (!propia && !dominio && !tema && pista && pista.confianza < .6) return { area: 'servicios', todosServicios: true, texto: OTRO_TEMA };

    // instalaciones: se muestran las fotos de la clínica
    const pideLugar = tiene('donde', 'ubicacion', 'ubicados', 'direccion', 'llego', 'llegar', 'horario', 'abren');
    if (!pideLugar && (tiene('consultorio', 'instalaciones', 'instalacion', 'rampa', 'ruedas', 'recepcion', 'espera', 'escaner', 'rayos', 'sillon', 'esterilizacion', 'tecnologia') || (pista && pista.dominioModelo === 'instalaciones_tecnologia' && pista.confianza >= .6)))
      return { area: 'nosotros', instalaciones: true, item: SITIO.doctora, texto: 'Así es nuestra clínica: recepción, consultorio, equipo e instalaciones. En la sección Nosotros puedes verlas con más detalle.' };

    // síntomas o palabras de uso diario que equivalen a un servicio
    const sin = q.map(w => SINON[w]).find(Boolean);
    if (sin) { const sv = SITIO.servicios.find(x => x.id === sin); if (sv) return { area: 'servicios', item: sv, texto: sv.respuesta }; }

    const casosItems = SITIO.casos.map(item => ({ area: 'casos', item }));
    // 1) palabras clave muy específicas (un servicio, un caso, la doctora, el contacto)
    if (dominio === 'casos' || tiene('caso', 'casos', 'antes', 'despues', 'fotos', 'resultados')) {
      const c = mejor(casosItems);
      if (c) return { area: 'casos', item: c.item, texto: c.item.respuesta };
      if (dominio === 'casos' || tiene('caso', 'casos', 'antes', 'despues', 'fotos', 'resultados')) return { area: 'casos', todos: true, texto: 'Aquí tienes nuestros casos clínicos con su antes y después. Toca el que te interese para ver las fases del tratamiento.' };
    }
    const candidatos = [
      ...SITIO.servicios.map(item => ({ area: 'servicios', item })),
      { area: 'nosotros', item: SITIO.doctora }, { area: 'contacto', item: SITIO.contacto }
    ];
    const enDominio = dominio ? candidatos.filter(c => c.area === dominio) : candidatos;
    const r = mejor(enDominio) || mejor(candidatos);
    if (r) return { area: r.area, item: r.item, texto: r.item.respuesta };

    // precios: no hay tarifas publicadas, se orienta a la valoración
    if (tiene('precio', 'precios', 'costo', 'costos', 'cuesta', 'cuestan', 'presupuesto', 'cotizacion', 'tarifa', 'tarifas'))
      return { area: 'contacto', item: SITIO.contacto, texto: 'El costo depende de cada caso y se define en la valoración, para darte un presupuesto claro. Te muestro cómo contactarnos para agendarla.' };

    // 2) sin palabras clave: se contesta según lo que detectó la red neuronal (tema y dominio)
    if (dominio === 'servicios' && tema && TEMA_SERVICIO[tema]) { const s = SITIO.servicios.find(x => x.id === TEMA_SERVICIO[tema]); if (s) return { area: 'servicios', item: s, texto: s.respuesta }; }
    const lista = SITIO.servicios.map(s => s.titulo.toLowerCase()).join(', ');
    const porDominio = {
      servicios: { area: 'servicios', todosServicios: true, texto: `Estos son nuestros servicios: ${lista}. ¿Sobre cuál te gustaría saber más?` },
      casos: { area: 'casos', todos: true, texto: 'Aquí tienes nuestros casos clínicos con su antes y después.' },
      nosotros: { area: 'nosotros', item: SITIO.doctora, texto: pista && pista.dominioModelo === 'instalaciones_tecnologia' ? 'En la sección Nosotros puedes conocer nuestras instalaciones, el consultorio y a la doctora que te atenderá.' : SITIO.doctora.respuesta },
      contacto: { area: 'contacto', item: SITIO.contacto, texto: SITIO.contacto.respuesta }
    };
    if (tiene('servicios', 'servicio', 'tratamientos', 'tratamiento', 'procedimientos', 'ofrecen')) return porDominio.servicios;
    if (dominio && porDominio[dominio]) return porDominio[dominio];

    // 3) no se entendió (o es de otro tema): igual se contesta y se orienta
    if (pista && pista.fueraDeTema) return { area: 'servicios', todosServicios: true, texto: OTRO_TEMA };
    return { area: 'servicios', todosServicios: true, texto: `No tengo ese dato exacto, pero con gusto te ayudo con otra cosa. Puedo hablarte de nuestros servicios (${lista}), mostrarte casos clínicos, contarte sobre la doctora o darte los datos para agendar tu cita. ¿Qué te interesa?` };
  }
};
