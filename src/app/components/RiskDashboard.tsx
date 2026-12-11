// dic 2026 — Tablero del cliente del SEAL Market Entry Risk Intelligence (solo español; textos al cliente en «usted»).
import { useMemo, useState, Fragment } from "react";
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { AlertTriangle, ChevronDown, ChevronRight, ExternalLink, FileSearch, MessageCircle, ShieldCheck } from "lucide-react";
import { BANDA, bandaDe, waLink, type Banda, type Tablero, type RiesgoVista } from "../../utils/riskApi";

const card = "bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6";
const HORIZONTE: Record<string, string> = { "30": "30 días", "60": "60 días", "90": "90 días" };

export function BandaChip({ banda, valor }: { banda: Banda; valor?: number }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${BANDA[banda].clase}`}>
      {valor !== undefined && <span className="tabular-nums">{valor}</span>}
      {BANDA[banda].nombre}
    </span>
  );
}

function MapaCalor({ mapa }: { mapa: number[][] }) {
  // filas: probabilidad 5 → 1; columnas: impacto 1 → 5; color = banda del inherente (P × I)
  return (
    <div>
      <div className="grid grid-cols-[auto_repeat(5,minmax(0,1fr))] gap-1 text-xs">
        {[5, 4, 3, 2, 1].map((p) => (
          <Fragment key={p}>
            <div className="flex items-center justify-end pr-2 font-medium text-slate-500">{p}</div>
            {[1, 2, 3, 4, 5].map((i) => {
              const n = mapa[p - 1]?.[i - 1] || 0;
              const b = bandaDe(p * i);
              return (
                <div key={i} title={`Probabilidad ${p} × Impacto ${i} = ${p * i} (${BANDA[b].nombre}) · ${n} riesgo${n === 1 ? "" : "s"}`} className="aspect-square rounded-md flex items-center justify-center font-bold text-sm" style={{ background: BANDA[b].color, opacity: n ? 1 : 0.25, color: b === "moderado" ? "#451a03" : "#fff" }}>
                  {n || ""}
                </div>
              );
            })}
          </Fragment>
        ))}
        <div />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="text-center font-medium text-slate-500 pt-1">{i}</div>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500 text-center">Impacto → · ↑ Probabilidad · posición según el riesgo inherente</p>
    </div>
  );
}

function DetalleRiesgo({ r }: { r: RiesgoVista }) {
  const c = r.calificacion;
  return (
    <div className="space-y-4 text-sm">
      <p className="text-slate-700">{r.descripcion}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="font-semibold text-slate-800 mb-1">Desglose del puntaje</p>
          <ul className="space-y-0.5 text-slate-600">
            <li>Probabilidad: <b>{c.probabilidad}</b></li>
            <li>Impacto (máximo de las cuatro dimensiones): <b>{c.impacto}</b> — financiero {c.dimensiones.financiero}, operativo {c.dimensiones.operativo}, regulatorio {c.dimensiones.regulatorio}, reputacional {c.dimensiones.reputacional}</li>
            <li>Riesgo inherente: <b>{c.inherente}</b> ({c.probabilidad} × {c.impacto})</li>
            <li>Madurez del control: <b>{c.madurez}</b> → reducción {c.reduccionPct}%</li>
            <li>Riesgo residual: <b>{c.residual}</b> {c.controlado && <span className="text-emerald-700 font-medium">· Controlado</span>}</li>
          </ul>
        </div>
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="font-semibold text-slate-800 mb-1">Requisito</p>
          {!r.requisito && <p className="text-slate-600">Este riesgo no se presenta como requisito; es una recomendación de gestión.</p>}
          {r.requisito?.estado === "por_confirmar" && (
            <p className="text-slate-700">
              {r.requisito.texto}. <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-900">Por confirmar</span>
              <span className="block text-xs text-slate-500 mt-1">La fuente normativa aún no ha sido validada por un consultor SEAL; no se citan artículos.</span>
            </p>
          )}
          {r.requisito?.estado === "confirmado" && (
            <div className="text-slate-700">
              <p>{r.requisito.texto}.</p>
              {r.requisito.citas.map((ct, i) => (
                <p key={i} className="text-xs text-slate-600 mt-1">
                  {ct.documento} · {ct.nivel}
                  {ct.articulos.length > 0 && <> · {ct.articulos.join(", ")}</>}
                </p>
              ))}
            </div>
          )}
          {r.fuenteEnRevision && <p className="mt-2 text-xs text-amber-800">Una fuente que sustenta este riesgo cambió recientemente; SEAL la está revisando.</p>}
        </div>
      </div>
      <div>
        <p className="font-semibold text-slate-800 mb-1">Cadena de evidencia</p>
        <ul className="space-y-1.5">
          {r.sustentos.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="shrink-0 rounded bg-[#0B3C5D]/10 px-1.5 py-0.5 text-xs font-semibold text-[#0B3C5D] h-fit">{s.etiqueta}</span>
              <span className="text-slate-700">
                {s.documento ? (
                  <>
                    {s.documento} <span className="text-xs text-slate-500">({s.nivel})</span>
                  </>
                ) : (
                  s.texto
                )}
                {s.fecha && <span className="text-xs text-slate-500"> · {s.fecha}{s.responsable ? ` · ${s.responsable}` : ""}</span>}
              </span>
            </li>
          ))}
        </ul>
        {r.preguntasSinResponder > 0 && <p className="mt-2 text-xs text-slate-500">Hay {r.preguntasSinResponder} pregunta{r.preguntasSinResponder === 1 ? "" : "s"} sin responder relacionada{r.preguntasSinResponder === 1 ? "" : "s"} con este riesgo; la calificación usa un criterio prudente.</p>}
      </div>
    </div>
  );
}

export function RiskDashboard({ t }: { t: Tablero }) {
  const [pilar, setPilar] = useState("todos");
  const [abierto, setAbierto] = useState<string | null>(null);
  const nombrePilar = useMemo(() => Object.fromEntries(t.resumen.pilares.map((p) => [p.id, p.nombre])), [t]);
  const filas = useMemo(() => [...t.riesgos].filter((r) => pilar === "todos" || r.pilar === pilar).sort((a, b) => b.calificacion.residual - a.calificacion.residual), [t, pilar]);
  const radar = t.resumen.pilares.map((p) => ({ pilar: p.nombre.split(" ")[0], indice: p.indice ?? 0 }));
  const barras = t.resumen.pilares.filter((p) => p.riesgos > 0).map((p) => ({ pilar: p.nombre.split(" ")[0], Inherente: p.inherenteTotal, Residual: p.residualTotal }));
  const g = t.resumen.indiceGeneral;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex gap-3">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Modalidad preliminar{t.ejemplo ? " · Caso de EJEMPLO ficticio" : ""}</p>
          <p>{t.advertencia}</p>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}>
          <p className="text-sm text-slate-500">Índice general de riesgo residual</p>
          <p className="text-4xl font-bold text-[#0B3C5D] tabular-nums">{g ?? "—"}<span className="text-lg text-slate-400">/100</span></p>
          <p className="text-xs text-slate-500 mt-1">Más alto = más exposición. Promedio del residual ÷ 25 × 100.</p>
        </div>
        <div className={card}>
          <p className="text-sm text-slate-500">Riesgos identificados</p>
          <p className="text-4xl font-bold text-slate-900 tabular-nums">{t.resumen.totalRiesgos}</p>
          <p className="text-xs text-slate-500 mt-1">{t.avance.respondidas} de {t.avance.total} preguntas respondidas</p>
        </div>
        <div className={`${card} lg:col-span-2`}>
          <p className="text-sm text-slate-500 mb-2">Riesgos por banda (residual)</p>
          <div className="grid grid-cols-4 gap-2">
            {(["critico", "alto", "moderado", "bajo"] as Banda[]).map((b) => (
              <div key={b} className={`rounded-lg p-3 text-center ${BANDA[b].clase}`}>
                <p className="text-2xl font-bold tabular-nums">{t.resumen.porBanda[b]}</p>
                <p className="text-xs font-semibold">{BANDA[b].nombre}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className={card}>
          <h3 className="font-semibold text-slate-900 mb-3">Mapa de calor 5 × 5</h3>
          <MapaCalor mapa={t.resumen.mapaCalor} />
        </div>
        <div className={card}>
          <h3 className="font-semibold text-slate-900 mb-1">Índice por pilar (0–100)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar} outerRadius="70%">
                <PolarGrid />
                <PolarAngleAxis dataKey="pilar" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="indice" name="Índice" stroke="#0B3C5D" fill="#0B3C5D" fillOpacity={0.35} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className={card}>
          <h3 className="font-semibold text-slate-900 mb-1">Inherente vs residual por pilar</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barras} margin={{ left: -20, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="pilar" tick={{ fontSize: 10 }} interval={0} angle={-35} textAnchor="end" height={55} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Inherente" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Residual" fill="#0B3C5D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="font-semibold text-slate-900">Registro de riesgos</h3>
          <label className="text-sm text-slate-600 flex items-center gap-2">
            Pilar
            <select className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={pilar} onChange={(e) => setPilar(e.target.value)}>
              <option value="todos">Todos</option>
              {t.resumen.pilares.filter((p) => p.riesgos > 0).map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2 pr-3 font-medium">Riesgo</th>
                <th className="py-2 pr-3 font-medium">Pilar</th>
                <th className="py-2 pr-3 font-medium text-center">Inherente</th>
                <th className="py-2 pr-3 font-medium text-center">Madurez</th>
                <th className="py-2 pr-3 font-medium">Residual</th>
                <th className="py-2 pr-3 font-medium">Plazo</th>
                <th className="py-2 font-medium">Fuente</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((r) => (
                <Fragment key={r.id}>
                  <tr className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer align-top" onClick={() => setAbierto(abierto === r.id ? null : r.id)}>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      <span className="inline-flex items-start gap-1">
                        {abierto === r.id ? <ChevronDown className="w-4 h-4 mt-0.5 shrink-0" /> : <ChevronRight className="w-4 h-4 mt-0.5 shrink-0" />}
                        {r.titulo}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{nombrePilar[r.pilar]}</td>
                    <td className="py-2.5 pr-3 text-center tabular-nums">{r.calificacion.inherente}</td>
                    <td className="py-2.5 pr-3 text-center tabular-nums">{r.calificacion.madurez}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <BandaChip banda={r.calificacion.bandaResidual} valor={r.calificacion.residual} />
                      {r.calificacion.controlado && <ShieldCheck className="inline w-4 h-4 ml-1 text-emerald-600" aria-label="Controlado" />}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">{HORIZONTE[r.horizonte]}</td>
                    <td className="py-2.5 text-slate-600">
                      {r.fuente === "Por confirmar" ? <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-900">Por confirmar</span> : r.fuente}
                    </td>
                  </tr>
                  {abierto === r.id && (
                    <tr className="bg-slate-50/60">
                      <td colSpan={7} className="p-4">
                        <DetalleRiesgo r={r} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">La urgencia (plazo) se muestra aparte y no entra en el puntaje. Haga clic en un riesgo para ver el desglose y la cadena de evidencia.</p>
      </section>

      <section className={card}>
        <h3 className="font-semibold text-slate-900 mb-4">Plan de acción 30 / 60 / 90 días</h3>
        <div className="grid gap-4 md:grid-cols-3">
          {(["30", "60", "90"] as const).map((h) => (
            <div key={h} className="rounded-xl border border-slate-200 p-4">
              <p className="font-semibold text-[#0B3C5D] mb-2">Primeros {h} días</p>
              {t.plan[h].length === 0 && <p className="text-sm text-slate-500">Sin acciones pendientes.</p>}
              <ol className="space-y-3">
                {t.plan[h].map((a) => (
                  <li key={a.riesgo} className="text-sm">
                    <div className="flex items-center gap-2"><BandaChip banda={a.banda} /> <span className="font-medium text-slate-900">{a.titulo}</span></div>
                    <p className="text-slate-600 mt-1">{a.accion}</p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className={card}>
        <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-2"><FileSearch className="w-5 h-5" /> Fuentes citadas</h3>
        {t.anexoFuentes.length === 0 ? (
          <p className="text-sm text-slate-500">Aún no hay fuentes validadas para mostrar.</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {t.anexoFuentes.map((f) => (
              <li key={f.id} className="text-slate-700">
                <span className="font-medium">{f.institucion}</span> — {f.documento}
                {f.edicion ? ` (${f.edicion})` : ""} · <span className="text-xs text-slate-500">{f.tipo} · {f.nivel}</span>
                {f.enlace && (
                  <a className="ml-1 inline-flex items-center text-[#0B3C5D] underline" href={f.enlace} target="_blank" rel="noopener noreferrer">
                    ver <ExternalLink className="w-3 h-3 ml-0.5" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">Las fuentes de contexto solo calibran la probabilidad o permiten comparar países; no se presentan como requisitos. Las normas aparecen aquí cuando un consultor SEAL las valida.</p>
      </section>

      <section className="rounded-2xl bg-[#0B3C5D] text-white p-6 sm:p-8 text-center space-y-3">
        <h3 className="text-xl font-bold">¿Quiere que un consultor SEAL revise este diagnóstico?</h3>
        <p className="text-blue-100 text-sm max-w-2xl mx-auto">La modalidad profesional la revisa y firma un consultor de SEAL, que confirma las fuentes y ajusta la calificación con la evidencia de su empresa. SEAL acompaña a su equipo legal.</p>
        <a className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 font-semibold text-[#0B3C5D] hover:bg-blue-50" href={waLink(t.ejemplo ? "Hola, vi el ejemplo del diagnóstico de riesgos de entrada de SEAL y quiero más información." : `Hola, completé el diagnóstico preliminar de riesgos de entrada de SEAL (${t.id}, ${t.empresa}) y quiero que un consultor lo revise.`)} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="w-5 h-5" /> Hablar con SEAL por WhatsApp
        </a>
      </section>
    </div>
  );
}
