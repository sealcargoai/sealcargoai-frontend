// dic 2026 — «SEAL Market Entry Risk Intelligence» en /riesgo-entrada (módulo aparte: no cambia /risk, el
// clasificador ni la búsqueda de proveedores). Solo español; textos al cliente en «usted».
// Pasos: presentación → acceso (correo verificado con código) → mis evaluaciones / nueva (con consentimiento)
// → preguntas por pilar → tablero. /riesgo-entrada/ejemplo muestra el caso ficticio sin datos del cliente.
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, ClipboardCheck, ExternalLink, Info, Loader2, MessageCircle, Scale, Search, ShieldCheck } from "lucide-react";
import logo from "../../imports/seal-logo.webp";
import { RiskDashboard } from "./RiskDashboard";
import { startVerification, confirmVerification, verifiedSessionFor } from "../../utils/verifiedEmail";
import { riskApi, RiskApiError, waLink, evaluacionAbierta, partidaDevuelta, correoRecordado, type Catalogo, type Tablero, type Pregunta } from "../../utils/riskApi";

type Vista = "intro" | "acceso" | "lista" | "nueva" | "preguntas" | "tablero";

const input = "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B3C5D]/40";
const label = "block text-sm font-medium text-slate-700 mb-1";
const card = "bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B3C5D] px-6 py-3 font-semibold text-white hover:bg-[#0a3350] disabled:opacity-60";
const secondary = "inline-flex items-center justify-center gap-2 rounded-lg border border-[#0B3C5D] px-6 py-3 font-semibold text-[#0B3C5D] hover:bg-blue-50";

function useNoIndex() {
  useEffect(() => {
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
    const t = document.title;
    document.title = "Diagnóstico de riesgos de entrada a Guatemala | SEAL";
    return () => {
      m.remove();
      document.title = t;
    };
  }, []);
}

export function RiskEntry({ ejemplo = false }: { ejemplo?: boolean }) {
  useNoIndex();
  const navigate = useNavigate();
  const location = useLocation();
  const top = useRef<HTMLDivElement>(null);
  const [vista, setVista] = useState<Vista>(ejemplo ? "tablero" : "intro");
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [tablero, setTablero] = useState<Tablero | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // acceso
  const [email, setEmail] = useState(correoRecordado.leer());
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const session = () => verifiedSessionFor(email);

  // mis evaluaciones / nueva
  const [lista, setLista] = useState<{ id: string; empresa: string; tipoMercancia: string; actualizada: string }[]>([]);
  const [empresa, setEmpresa] = useState("");
  const [responsable, setResponsable] = useState("");
  const [tipo, setTipo] = useState("");
  const [consent, setConsent] = useState(false);

  // preguntas
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});

  useEffect(() => {
    top.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [vista]);

  useEffect(() => {
    riskApi.catalogo().then(setCatalogo).catch(() => setError("No pudimos cargar la evaluación. Intente de nuevo en unos minutos."));
    if (ejemplo) {
      riskApi.ejemplo().then(setTablero).catch((e) => setError(e.message));
      return;
    }
    // regreso del clasificador: retomar la evaluación abierta y guardar la partida
    const id = evaluacionAbierta.leer();
    const s = verifiedSessionFor(correoRecordado.leer());
    if (id && s) {
      const p = partidaDevuelta();
      setBusy(true);
      (p ? riskApi.responder(correoRecordado.leer(), s, id, {}, p) : riskApi.tablero(correoRecordado.leer(), s, id))
        .then((t) => {
          setTablero(t);
          setRespuestas(t.respuestas || {});
          setVista(location.state?.desdeClasificador || p ? "preguntas" : "intro");
        })
        .catch(() => undefined)
        .finally(() => setBusy(false));
    }
  }, [ejemplo]); // eslint-disable-line react-hooks/exhaustive-deps

  const falla = (e: unknown) => {
    if (e instanceof RiskApiError && e.code === "sesion_invalida") {
      setCodeSent(false);
      setVista("acceso");
    }
    setError(e instanceof Error ? e.message : "No se pudo completar la operación.");
  };

  async function entrar() {
    setError("");
    if (session()) return cargarLista();
    setVista("acceso");
  }

  async function enviarCodigo(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Escriba un correo válido.");
    correoRecordado.guardar(email);
    if (session()) return cargarLista();
    setBusy(true);
    const r = await startVerification(email.trim(), "es");
    setBusy(false);
    if (r === "sent") return setCodeSent(true);
    setError(r === "limit" ? "Se pidieron muchos códigos para este correo. Espere unos minutos; los códigos ya enviados siguen sirviendo." : r === "not_supported" || r === "invalid" ? "Ese correo no se puede usar. Escriba otro." : "No pudimos enviar el código. Intente de nuevo en unos minutos.");
  }

  async function confirmarCodigo(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const r = await confirmVerification(email.trim(), code);
    setBusy(false);
    if (r.ok === true) return cargarLista();
    const reason = (r as { reason: string }).reason;
    setError(reason === "wrong" ? "El código no es correcto o ya venció. Revise su correo o pida uno nuevo." : reason === "format" ? "El código tiene 10 letras y números." : reason === "limit" ? "Demasiados intentos. Espere unos minutos." : "No pudimos verificar el código. Intente de nuevo.");
  }

  async function cargarLista() {
    setBusy(true);
    try {
      const r = await riskApi.listar(email.trim(), session());
      setLista(r.evaluaciones);
      setVista(r.evaluaciones.length ? "lista" : "nueva");
    } catch (e) {
      falla(e);
    } finally {
      setBusy(false);
    }
  }

  async function abrir(id: string, destino: Vista = "tablero") {
    setBusy(true);
    setError("");
    try {
      const t = await riskApi.tablero(email.trim(), session(), id);
      evaluacionAbierta.guardar(t.id);
      setTablero(t);
      setRespuestas(t.respuestas || {});
      setVista(destino);
    } catch (e) {
      falla(e);
    } finally {
      setBusy(false);
    }
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (empresa.trim().length < 2) return setError("Indique el nombre de la empresa.");
    if (!tipo) return setError("Elija el tipo de mercancía.");
    if (!consent) return setError("Para guardar la evaluación necesitamos su autorización.");
    setBusy(true);
    try {
      const t = await riskApi.crear(email.trim(), session(), { empresa: empresa.trim(), responsable: responsable.trim(), tipoMercancia: tipo, consentimiento: true });
      evaluacionAbierta.guardar(t.id);
      setTablero(t);
      setRespuestas({});
      setVista("preguntas");
    } catch (err) {
      falla(err);
    } finally {
      setBusy(false);
    }
  }

  async function guardar(ver: boolean) {
    if (!tablero) return;
    setBusy(true);
    setError("");
    try {
      const t = await riskApi.responder(email.trim(), session(), tablero.id, respuestas);
      setTablero(t);
      setRespuestas(t.respuestas || {});
      if (ver) setVista("tablero");
    } catch (e) {
      falla(e);
    } finally {
      setBusy(false);
    }
  }

  async function irAlClasificador(p: Pregunta) {
    if (!tablero) return;
    // guardar lo respondido antes de salir
    try {
      await riskApi.responder(email.trim(), session(), tablero.id, { ...respuestas, [p.id]: respuestas[p.id] || "propia" });
    } catch {
      /* se intenta de nuevo al volver */
    }
    evaluacionAbierta.guardar(tablero.id);
    navigate("/clasificador", { state: { desdeRiesgo: true, volverA: "/riesgo-entrada", empresa: tablero.empresa } });
  }

  const preguntas = useMemo(() => (catalogo && tablero ? catalogo.preguntas[tablero.tipoMercancia] || [] : []), [catalogo, tablero]);
  const porPilar = useMemo(() => {
    const m = new Map<string, Pregunta[]>();
    for (const p of preguntas) m.set(p.pilar, [...(m.get(p.pilar) || []), p]);
    return [...m.entries()];
  }, [preguntas]);
  const nombrePilar = (id: string) => catalogo?.pilares.find((p) => p.id === id)?.nombre || id;
  const respondidas = preguntas.filter((p) => respuestas[p.id]).length;

  return (
    <div className="min-h-screen" ref={top}>
      <nav className="border-b border-slate-200 bg-white/90 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-1.5 flex items-center justify-between">
          <a href="https://seal.com.gt" target="_blank" rel="noopener noreferrer">
            <img src={logo} alt="SEAL – Agencia de aduanas y carga" className="h-12 sm:h-14" />
          </a>
          <a href={waLink("Hola, quiero información sobre el diagnóstico de riesgos para entrar a Guatemala.")} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-[#0B3C5D] font-medium">
            <MessageCircle className="w-4 h-4" /> <span className="hidden sm:inline">Hablar con SEAL</span>
          </a>
        </div>
      </nav>

      {vista === "intro" && (
        <>
          <section className="bg-gradient-to-br from-[#0B3C5D] via-[#0B3C5D] to-blue-900 text-white">
            <div className="max-w-5xl mx-auto px-6 py-16 sm:py-20 text-center space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/25 px-4 py-1.5 text-sm">
                <ShieldCheck className="w-4 h-4" /> SEAL Market Entry Risk Intelligence · Guatemala
              </span>
              <h1 className="text-3xl sm:text-5xl font-bold leading-tight">
                ¿Qué riesgos tiene su empresa al entrar a Guatemala
                <span className="block text-cyan-200 mt-2">y qué hacer en los próximos 90 días?</span>
              </h1>
              <p className="text-lg text-blue-50 max-w-3xl mx-auto">
                Responda una evaluación guiada sobre permisos, aduanas, inventarios, transporte, sistemas y continuidad. Recibirá un tablero con cada riesgo calificado, de dónde sale y un plan de acción a 30, 60 y 90 días.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button className="inline-flex items-center gap-2 rounded-lg bg-white px-8 py-4 text-lg font-semibold text-[#0B3C5D] hover:bg-blue-50" onClick={entrar}>
                  Comenzar mi evaluación <ArrowRight className="w-5 h-5" />
                </button>
                <button className="inline-flex items-center gap-2 rounded-lg border border-white/60 px-8 py-4 text-lg font-semibold text-white hover:bg-white/10" onClick={() => navigate("/riesgo-entrada/ejemplo")}>
                  Ver un ejemplo
                </button>
              </div>
              <p className="text-sm text-blue-100">Diagnóstico preliminar automático · Revisión profesional por un consultor SEAL disponible</p>
            </div>
          </section>
          <section className="max-w-6xl mx-auto px-6 py-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [ClipboardCheck, "Seis pilares", "Permisos y registros, aduanas, inventarios, transporte, sistemas y continuidad del negocio, más gobierno e inversión cuando aplica."],
              [Scale, "Metodología SEAL", "Probabilidad × impacto, ajustado por la madurez de sus controles. Cada puntaje muestra su desglose."],
              [Search, "Cada riesgo con su fuente", "Normas validadas por SEAL, datos oficiales y multilaterales, o sus propias respuestas. Sin fuente validada, le decimos «por confirmar»."],
              [ShieldCheck, "Confidencial", "Su evaluación se guarda con su correo verificado, no se publica y solo usted la ve."],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof ShieldCheck;
              return (
                <div key={i} className={card}>
                  <I className="w-8 h-8 text-[#0B3C5D] mb-3" />
                  <h3 className="font-semibold text-slate-900 mb-2">{t as string}</h3>
                  <p className="text-sm text-slate-600">{d as string}</p>
                </div>
              );
            })}
          </section>
          <p className="max-w-4xl mx-auto px-6 pb-10 text-xs text-slate-500 text-center">
            SEAL (Servicios Especializados de Aduana y Logística, S.A.) es agencia de aduanas y carga en Guatemala. Este diagnóstico acompaña a su equipo legal y no sustituye asesoría legal; no garantiza plazos, costos ni resultados.
          </p>
        </>
      )}

      {vista !== "intro" && (
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
          {busy && !tablero && vista === "tablero" && <p className="flex items-center gap-2 text-slate-600"><Loader2 className="w-4 h-4 animate-spin" /> Cargando…</p>}

          {vista === "acceso" && (
            <section className={`${card} max-w-xl mx-auto space-y-4`}>
              <h2 className="text-2xl font-bold text-[#0B3C5D]">Ingrese con su correo</h2>
              <p className="text-sm text-slate-600">Le enviamos un código para confirmar que el correo es suyo. Así su evaluación queda guardada y solo usted puede verla.</p>
              {!codeSent ? (
                <form onSubmit={enviarCodigo} className="space-y-4">
                  <div>
                    <label className={label} htmlFor="re-email">Correo de trabajo</label>
                    <input id="re-email" type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
                  </div>
                  <button className={primary} disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Enviarme el código</button>
                </form>
              ) : (
                <form onSubmit={confirmarCodigo} className="space-y-4">
                  <div>
                    <label className={label} htmlFor="re-code">Código recibido en {email}</label>
                    <input id="re-code" className={`${input} tracking-widest uppercase`} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" required />
                  </div>
                  <div className="flex gap-3">
                    <button className={primary} disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Confirmar</button>
                    <button type="button" className="text-sm text-slate-600 underline" onClick={() => setCodeSent(false)}>Cambiar correo</button>
                  </div>
                </form>
              )}
            </section>
          )}

          {vista === "lista" && (
            <section className={`${card} max-w-2xl mx-auto space-y-4`}>
              <h2 className="text-2xl font-bold text-[#0B3C5D]">Sus evaluaciones</h2>
              <ul className="divide-y divide-slate-100">
                {lista.map((ev) => (
                  <li key={ev.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900">{ev.empresa}</p>
                      <p className="text-xs text-slate-500">{catalogo?.tiposMercancia.find((t) => t.id === ev.tipoMercancia)?.nombre} · actualizada {new Date(ev.actualizada).toLocaleDateString("es-GT")}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="text-sm text-[#0B3C5D] underline" onClick={() => abrir(ev.id, "preguntas")}>Respuestas</button>
                      <button className="text-sm font-semibold text-[#0B3C5D] underline" onClick={() => abrir(ev.id)}>Tablero</button>
                    </div>
                  </li>
                ))}
              </ul>
              <button className={secondary} onClick={() => setVista("nueva")}>Nueva evaluación</button>
            </section>
          )}

          {vista === "nueva" && (
            <section className={`${card} max-w-2xl mx-auto`}>
              <h2 className="text-2xl font-bold text-[#0B3C5D] mb-4">Nueva evaluación</h2>
              <form onSubmit={crear} className="space-y-4">
                <div>
                  <label className={label} htmlFor="re-empresa">Empresa</label>
                  <input id="re-empresa" className={input} value={empresa} onChange={(e) => setEmpresa(e.target.value)} required />
                </div>
                <div>
                  <label className={label} htmlFor="re-resp">Su nombre y cargo</label>
                  <input id="re-resp" className={input} value={responsable} onChange={(e) => setResponsable(e.target.value)} placeholder="Queda como responsable de las respuestas" />
                </div>
                <div>
                  <label className={label} htmlFor="re-tipo">Tipo de mercancía principal</label>
                  <select id="re-tipo" className={input} value={tipo} onChange={(e) => setTipo(e.target.value)} required>
                    <option value="">Elija una opción</option>
                    {catalogo?.tiposMercancia.map((t) => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-500 mt-1">Las preguntas cambian según el tipo de mercancía.</p>
                </div>
                <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  <span>{catalogo?.consentimiento.texto}</span>
                </label>
                <button className={primary} disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Comenzar <ArrowRight className="w-4 h-4" /></button>
              </form>
            </section>
          )}

          {vista === "preguntas" && tablero && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-500">{tablero.empresa} · {catalogo?.tiposMercancia.find((t) => t.id === tablero.tipoMercancia)?.nombre}</p>
                  <h2 className="text-2xl font-bold text-[#0B3C5D]">Evaluación guiada</h2>
                </div>
                <p className="text-sm text-slate-600">{respondidas} de {preguntas.length} respondidas</p>
              </div>
              {porPilar.map(([pilar, ps]) => (
                <div key={pilar} className={card}>
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">{nombrePilar(pilar)}</h3>
                  <div className="space-y-6">
                    {ps.map((p) => (
                      <fieldset key={p.id} className="space-y-2">
                        <legend className="font-medium text-slate-900">{p.texto}</legend>
                        <div className="flex flex-wrap gap-2">
                          {p.opciones.map((o) => (
                            <label key={o.valor} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${respuestas[p.id] === o.valor ? "border-[#0B3C5D] bg-[#0B3C5D] text-white" : "border-slate-300 text-slate-700 hover:border-[#0B3C5D]"}`}>
                              <input type="radio" className="sr-only" name={p.id} value={o.valor} checked={respuestas[p.id] === o.valor} onChange={() => setRespuestas({ ...respuestas, [p.id]: o.valor })} />
                              {o.etiqueta}
                            </label>
                          ))}
                        </div>
                        <details className="text-sm text-slate-600">
                          <summary className="cursor-pointer inline-flex items-center gap-1 text-[#0B3C5D]"><Info className="w-4 h-4" /> Por qué importa</summary>
                          <dl className="mt-2 grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-3 rounded-lg bg-slate-50 p-3">
                            <dt className="font-medium text-slate-700">Por qué importa</dt><dd>{p.porQueImporta}</dd>
                            <dt className="font-medium text-slate-700">Evidencia que se pide</dt><dd>{p.evidencia}</dd>
                            <dt className="font-medium text-slate-700">Riesgo que alimenta</dt><dd>{p.alimenta.map((r) => catalogo?.riesgos[r]?.titulo || r).join(" · ")}</dd>
                            <dt className="font-medium text-slate-700">Quién valida</dt><dd>{p.validaQuien}</dd>
                          </dl>
                        </details>
                        {p.clasificador && (
                          <div className="rounded-lg border border-slate-200 p-3 text-sm">
                            {tablero.partida ? (
                              <p className="text-slate-700">Partida preliminar del clasificador SEAL: <b className="tabular-nums">{tablero.partida.inciso}</b> {tablero.partida.descripcion && `— ${tablero.partida.descripcion}`}</p>
                            ) : (
                              <p className="text-slate-600 mb-2">¿No conoce la partida? Obtenga una partida preliminar con el clasificador arancelario de SEAL y regrese a esta evaluación.</p>
                            )}
                            <button type="button" className="mt-2 inline-flex items-center gap-2 text-[#0B3C5D] font-semibold underline" onClick={() => irAlClasificador(p)}>
                              <Scale className="w-4 h-4" /> {tablero.partida ? "Clasificar de nuevo" : "Obtener partida preliminar"}
                            </button>
                          </div>
                        )}
                        {p.proveedoresChina && respuestas[p.id] === p.proveedoresChina && (
                          <a className="inline-flex items-center gap-2 text-sm text-[#0B3C5D] font-semibold underline" href="/" target="_blank" rel="noopener noreferrer">
                            <Search className="w-4 h-4" /> Buscar y organizar proveedores en China con SEAL <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </fieldset>
                    ))}
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-3">
                <button className={primary} disabled={busy} onClick={() => guardar(true)}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Guardar y ver tablero <ArrowRight className="w-4 h-4" /></button>
                <button className={secondary} disabled={busy} onClick={() => guardar(false)}>Guardar avance</button>
              </div>
            </section>
          )}

          {vista === "tablero" && tablero && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-500">Diagnóstico de riesgos de entrada · Guatemala{tablero.partida ? ` · Partida preliminar ${tablero.partida.inciso}` : ""}</p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#0B3C5D]">{tablero.empresa}</h2>
                </div>
                {ejemplo ? (
                  <button className={secondary} onClick={() => navigate("/riesgo-entrada")}><ArrowLeft className="w-4 h-4" /> Hacer mi evaluación</button>
                ) : (
                  <button className={secondary} onClick={() => setVista("preguntas")}><ArrowLeft className="w-4 h-4" /> Editar respuestas</button>
                )}
              </div>
              <RiskDashboard t={tablero} />
            </section>
          )}
        </main>
      )}
    </div>
  );
}

export function RiskEntryExample() {
  return <RiskEntry ejemplo />;
}
