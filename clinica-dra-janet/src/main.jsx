/* CLÍNICA DRA. JANET · interfaz en React
   Código fuente. Se compila a js/app.bundle.js (ver README). Datos: js/contenido.js · Ajustes: js/config.js */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { I } from './ui.jsx';
import { Inicio } from './inicio.jsx';
import { Burbujas, useEfectosGlobales } from './efectos.jsx';
import { Servicios, Casos, Nosotros, Contacto, Legal } from './vistas.jsx';

const VISTAS = { inicio: Inicio, servicios: Servicios, casos: Casos, nosotros: Nosotros, contacto: Contacto, legal: Legal };
const ENLACES = [['inicio', 'Inicio'], ['servicios', 'Servicios'], ['casos', 'Casos clínicos'], ['nosotros', 'Nosotros'], ['contacto', 'Contacto']];

const useHash = () => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return hash;
};

// Barra fina que avanza con el scroll
function Progreso() {
  const ref = useRef(null);
  useEffect(() => {
    const f = () => { const d = document.documentElement; ref.current.style.transform = `scaleX(${d.scrollTop / ((d.scrollHeight - d.clientHeight) || 1)})`; };
    f(); addEventListener('scroll', f, { passive: true }); addEventListener('resize', f);
    return () => { removeEventListener('scroll', f); removeEventListener('resize', f); };
  }, []);
  return <div className="progreso" ref={ref} />;
}

function Cabecera() {
  const [logo, setLogo] = useState(true);
  return (
    <header className="header">
      <div className="logo-box">
        {logo ? <img src="assets/img/logo.jpg" alt="Logo" onError={() => setLogo(false)} /> : <span>LOGO</span>}
      </div>
      <div className="brand-info"><div className="brand-name">CLÍNICA DRA. JANET</div><p className="slogan">Odontología Integral Estética</p></div>
    </header>
  );
}

// Menú con una "píldora" que se desliza hacia la sección activa
function Nav({ vista }) {
  const ref = useRef(null); const [ind, setInd] = useState(null);
  const medir = () => { const a = ref.current && ref.current.querySelector('a.on'); if (a) setInd({ x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight }); };
  useLayoutEffect(medir, [vista]);
  useEffect(() => { const ro = new ResizeObserver(medir); ro.observe(ref.current); if (document.fonts) document.fonts.ready.then(medir); return () => ro.disconnect(); }, []);
  return (
    <nav className="main-nav" ref={ref}>
      <span className="nav-ind" style={ind ? { transform: `translate(${ind.x}px, ${ind.y}px)`, width: ind.w, height: ind.h } : { opacity: 0 }} />
      {ENLACES.map(([k, t]) => <a key={k} href={`#/${k}`} className={vista === k ? 'on' : ''}>{t}</a>)}
    </nav>
  );
}

const Pie = () => (
  <footer className="footer">
    <div><h4>CLÍNICA DRA. JANET</h4><p>Oaxaca de Juárez, Oaxaca</p><p>Teléfono · Correo electrónico</p></div>
    <div><h4>Enlaces</h4><p><a href="#/legal/privacidad">Aviso de privacidad</a> | <a href="#/legal/terminos">Términos y condiciones</a> | <a href="#/legal/cookies">Cookies</a></p></div>
    <div><h4>Redes sociales</h4><div className="social">{['fb', 'ig', 'yt', 'wa'].map(n => <span key={n}><I n={n} s={20} /></span>)}</div></div>
  </footer>
);

// Botón de modo claro/oscuro (esquina inferior derecha). Recuerda la elección.
function BotonTema() {
  const [oscuro, setOscuro] = useState(() => document.documentElement.dataset.tema === 'dark');
  const cambiar = () => {
    const r = document.documentElement, nuevo = !oscuro; r.classList.add('cambiando');
    if (nuevo) r.dataset.tema = 'dark'; else delete r.dataset.tema;
    setOscuro(nuevo); try { localStorage.setItem('tema', nuevo ? 'dark' : 'light'); } catch (e) {}
    setTimeout(() => r.classList.remove('cambiando'), 700);
  };
  return (
    <button className="tema-btn" onClick={cambiar} title={oscuro ? 'Modo claro' : 'Modo oscuro'} aria-label="Cambiar entre modo claro y oscuro">
      {oscuro
        ? <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7" /></svg>
        : <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" /></svg>}
    </button>
  );
}

// Orden de las pantallas: sirve para saber hacia qué lado se desliza el cambio
const orden = h => { const [, v = 'inicio', id] = h.split('/'); const i = ENLACES.findIndex(([k]) => k === v); return (i < 0 ? 9 : i) * 10 + (id ? 1 : 0); };

function App() {
  const hash = useHash();
  const [mostrado, setMostrado] = useState(hash);      // pantalla que se ve ahora
  const [fase, setFase] = useState('in');              // 'out' = saliendo · 'in' = entrando
  const dir = useRef(1);
  useEffect(() => {
    if (hash === mostrado) return;
    dir.current = orden(hash) >= orden(mostrado) ? 1 : -1;
    if (window.speechSynthesis) speechSynthesis.cancel();
    setFase('out');
    const lejos = scrollY > 40;
    if (lejos) window.scrollTo({ top: 0, behavior: 'smooth' });   // sube deslizando mientras la pantalla se desvanece
    const t = setTimeout(() => { window.scrollTo({ top: 0, behavior: 'instant' }); setMostrado(hash); setFase('in'); }, lejos ? 380 : 300);
    return () => clearTimeout(t);
  }, [hash]);
  const [, vista = 'inicio', id] = mostrado.split('/');
  const Vista = VISTAS[vista] || Inicio;
  const [, vivo = 'inicio'] = hash.split('/');
  useEfectosGlobales(mostrado);
  return (
    <>
      <div className="fondo" aria-hidden="true"><span /><span /><span /><Burbujas /></div>
      <div className="luz" aria-hidden="true" />
      <Progreso />
      <BotonTema />
      <div className="pagina">
        <div className="vela arriba" aria-hidden="true" /><div className="vela abajo" aria-hidden="true" />
        <Cabecera />
        <Nav vista={VISTAS[vivo] ? vivo : 'inicio'} />
        <main key={mostrado} className={fase} style={{ '--dir': dir.current }}><Vista id={id} /></main>
        <Pie />
      </div>
    </>
  );
}

try { if (localStorage.getItem('tema') === 'dark') document.documentElement.dataset.tema = 'dark'; } catch (e) {}
createRoot(document.getElementById('root')).render(<App />);
