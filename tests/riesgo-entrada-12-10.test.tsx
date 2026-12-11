// @vitest-environment jsdom
// dic 2026 — SEAL Market Entry Risk Intelligence: tablero del cliente (jsdom) con el caso ficticio del backend.
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { RiskDashboard } from "../src/app/components/RiskDashboard";
import { bandaDe, waLink, type Tablero } from "../src/utils/riskApi";
import ejemplo from "./fixtures/riesgo-ejemplo.json";

// recharts necesita medidas; en jsdom basta con un ResizeObserver mudo
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
afterEach(cleanup);
const t = ejemplo as unknown as Tablero;

describe("tablero de riesgos de entrada", () => {
  it("bandas como la metodología: 17–25 / 10–16 / 5–9 / 1–4", () => {
    expect([25, 17, 16, 10, 9, 5, 4, 1].map(bandaDe)).toEqual(["critico", "critico", "alto", "alto", "moderado", "moderado", "bajo", "bajo"]);
  });

  it("muestra modalidad preliminar, EJEMPLO, índice, bandas y el registro con la columna Fuente", () => {
    render(<RiskDashboard t={t} />);
    expect(screen.getByText(/Modalidad preliminar · Caso de EJEMPLO ficticio/)).toBeTruthy();
    expect(screen.getByText(String(t.resumen.indiceGeneral))).toBeTruthy();
    expect(screen.getByText("Fuente")).toBeTruthy();
    const filas = screen.getAllByRole("row").slice(1);
    expect(filas.length).toBe(t.riesgos.length);
    // sin normas validadas: ninguna fila nombra una norma (F-) y los requisitos salen «Por confirmar»
    expect(screen.queryByText(/F-\d{2}/)).toBeNull();
    expect(screen.getAllByText("Por confirmar").length).toBeGreaterThan(0);
  });

  it("el filtro por pilar reduce el registro", () => {
    render(<RiskDashboard t={t} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "aduanas" } });
    const filas = screen.getAllByRole("row").slice(1);
    expect(filas.length).toBe(t.riesgos.filter((r) => r.pilar === "aduanas").length);
  });

  it("el detalle muestra el desglose del puntaje y la cadena de evidencia", () => {
    render(<RiskDashboard t={t} />);
    const r = [...t.riesgos].sort((a, b) => b.calificacion.residual - a.calificacion.residual)[0];
    fireEvent.click(screen.getAllByText(r.titulo)[0]); // la primera es la fila del registro (la otra, el plan)
    expect(screen.getByText("Desglose del puntaje")).toBeTruthy();
    expect(screen.getByText("Cadena de evidencia")).toBeTruthy();
    expect(screen.getAllByText("Inferencia SEAL").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Recomendación SEAL").length).toBeGreaterThan(0);
  });

  it("plan 30/60/90 y CTA a WhatsApp de SEAL (+502 5996 4664)", () => {
    render(<RiskDashboard t={t} />);
    const plan = screen.getByText("Plan de acción 30 / 60 / 90 días").parentElement!;
    for (const h of ["30", "60", "90"]) expect(within(plan).getByText(`Primeros ${h} días`)).toBeTruthy();
    const cta = screen.getByText(/Hablar con SEAL por WhatsApp/).closest("a")!;
    expect(cta.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/50259964664\?text=/);
    expect(waLink("x")).toBe("https://wa.me/50259964664?text=x");
  });

  it("no promete plazos, costos ni ofrece servicios excluidos", () => {
    const { container } = render(<RiskDashboard t={t} />);
    const texto = container.textContent!.toLowerCase();
    for (const prohibido of ["duca-t", "ejecutivo dedicado", "sin sorpresas", "costo de nacionalización claro", "le garantizamos"]) expect(texto.includes(prohibido)).toBe(false);
  });
});
