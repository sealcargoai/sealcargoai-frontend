// dic 2026 — SEAL Market Entry Risk Intelligence: llamadas al backend (/api/riesgo).
// El servidor valida la sesión verificada en cada llamada; aquí solo se guarda qué evaluación está abierta.
const API = import.meta.env.VITE_API_URL || "http://localhost:3001";

export const SEAL_WHATSAPP = "50259964664";
export const waLink = (text: string) => `https://wa.me/${SEAL_WHATSAPP}?text=${encodeURIComponent(text)}`;

export type Banda = "critico" | "alto" | "moderado" | "bajo";
export const BANDA: Record<Banda, { nombre: string; clase: string; color: string }> = {
  critico: { nombre: "Crítico", clase: "bg-red-600 text-white", color: "#dc2626" },
  alto: { nombre: "Alto", clase: "bg-orange-500 text-white", color: "#f97316" },
  moderado: { nombre: "Moderado", clase: "bg-amber-300 text-amber-950", color: "#fcd34d" },
  bajo: { nombre: "Bajo", clase: "bg-emerald-600 text-white", color: "#059669" },
};
export const bandaDe = (p: number): Banda => (p >= 17 ? "critico" : p >= 10 ? "alto" : p >= 5 ? "moderado" : "bajo");

export interface Opcion { valor: string; etiqueta: string }
export interface Pregunta {
  id: string;
  pilar: string;
  texto: string;
  opciones: Opcion[];
  porQueImporta: string;
  evidencia: string;
  alimenta: string[];
  validaQuien: string;
  clasificador?: boolean;
  proveedoresChina?: string;
}
export interface Pilar { id: string; nombre: string; opcional?: boolean }
export interface Catalogo {
  version: string;
  tiposMercancia: { id: string; nombre: string }[];
  preguntas: Record<string, Pregunta[]>;
  riesgos: Record<string, { titulo: string; pilar: string }>;
  pilares: Pilar[];
  consentimiento: { texto: string; version: string };
}
export interface Calificacion {
  probabilidad: number;
  dimensiones: Record<string, number>;
  impacto: number;
  inherente: number;
  madurez: number;
  reduccionPct: number;
  residual: number;
  bandaInherente: Banda;
  bandaResidual: Banda;
  controlado: boolean;
  urgencia: string;
}
export interface SustentoVista { etiqueta: string; texto?: string; documento?: string; nivel?: string; fecha?: string; responsable?: string; estadoDocumento?: string }
export interface RiesgoVista {
  id: string;
  pilar: string;
  titulo: string;
  descripcion: string;
  horizonte: "30" | "60" | "90";
  calificacion: Calificacion;
  requisito: { texto: string; estado: "confirmado" | "por_confirmar"; etiqueta?: string; citas: { documento: string; nivel: string; articulos: string[] }[] } | null;
  sustentos: SustentoVista[];
  fuente: string;
  preguntasSinResponder: number;
  fuenteEnRevision: boolean;
}
export interface PilarResumen { id: string; nombre: string; riesgos: number; indice: number | null; inherenteTotal: number; residualTotal: number; controlados: number }
export interface Tablero {
  id: string;
  empresa: string;
  ejemplo: boolean;
  modalidad: "preliminar" | "profesional";
  advertencia: string;
  tipoMercancia: string;
  partida: { inciso: string; descripcion: string; caso: string | null; fuente: string } | null;
  actualizada: string;
  version: number;
  avance: { respondidas: number; total: number };
  resumen: { indiceGeneral: number | null; totalRiesgos: number; porBanda: Record<Banda, number>; mapaCalor: number[][]; pilares: PilarResumen[] };
  riesgos: RiesgoVista[];
  plan: Record<"30" | "60" | "90", { riesgo: string; titulo: string; accion: string; banda: Banda }[]>;
  anexoFuentes: { id: string; tipo: string; institucion: string; documento: string; nivel: string; enlace: string | null; edicion: string | null; estado: string | null }[];
  respuestas?: Record<string, string>;
}

export class RiskApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}/api/riesgo${path}`, body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new RiskApiError(0, "red", "No pudimos conectar con el servicio. Revise su conexión e intente de nuevo.");
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new RiskApiError(res.status, j?.error || "error", j?.message || "No se pudo completar la operación. Intente de nuevo en unos minutos.");
  return j as T;
}

export const riskApi = {
  catalogo: () => call<Catalogo>("/catalogo"),
  ejemplo: () => call<Tablero>("/ejemplo"),
  listar: (email: string, session: string) => call<{ evaluaciones: { id: string; empresa: string; tipoMercancia: string; actualizada: string; version: number }[] }>("/evaluaciones/listar", { email, session }),
  crear: (email: string, session: string, datos: { empresa: string; responsable: string; tipoMercancia: string; consentimiento: boolean }) => call<Tablero>("/evaluaciones/crear", { email, session, ...datos }),
  tablero: (email: string, session: string, id: string) => call<Tablero>("/evaluaciones/tablero", { email, session, id }),
  responder: (email: string, session: string, id: string, respuestas: Record<string, string>, partida?: { inciso: string; descripcion: string; caso: string | null }) =>
    call<Tablero>("/evaluaciones/responder", { email, session, id, respuestas, ...(partida ? { partida } : {}) }),
};

// Ida y vuelta con el clasificador: qué evaluación está abierta y la partida que el clasificador devuelve.
const K_ACTUAL = "seal_riesgo_actual";
const K_PARTIDA = "seal_riesgo_partida";
const K_EMAIL = "seal_riesgo_email";
const ss = () => (typeof sessionStorage !== "undefined" ? sessionStorage : null);
export const evaluacionAbierta = {
  guardar: (id: string) => ss()?.setItem(K_ACTUAL, id),
  leer: () => ss()?.getItem(K_ACTUAL) || "",
};
export function partidaDevuelta(): { inciso: string; descripcion: string; caso: string | null } | null {
  try {
    const v = JSON.parse(ss()?.getItem(K_PARTIDA) || "null");
    ss()?.removeItem(K_PARTIDA);
    return v && typeof v.inciso === "string" ? v : null;
  } catch {
    return null;
  }
}
export function devolverPartida(p: { inciso: string; descripcion: string; caso: string | null }) {
  ss()?.setItem(K_PARTIDA, JSON.stringify(p));
}
export const correoRecordado = {
  guardar: (e: string) => {
    try {
      localStorage.setItem(K_EMAIL, e.trim().toLowerCase());
    } catch {
      /* sin almacenamiento */
    }
  },
  leer: () => {
    try {
      return localStorage.getItem(K_EMAIL) || "";
    } catch {
      return "";
    }
  },
};
