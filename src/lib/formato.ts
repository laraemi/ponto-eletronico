export const dataHora = (d: Date, fuso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: fuso }).format(d);
export const iniciais = (nome: string) => {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p.at(-1)![0] : "")).toUpperCase();
};
const valorLegivel = (v: unknown) => (v === true ? "sim" : v === false ? "não" : String(v));
/** Transforma os detalhes da auditoria em linhas como "perfil: RH → GESTOR". */
export function linhasDeDetalhe(d: unknown): string[] {
  if (!d || typeof d !== "object") return [];
  return Object.entries(d).flatMap(([k, v]) => {
    if (v && typeof v === "object") return "de" in v && "para" in v ? [`${k}: ${valorLegivel(v.de)} → ${valorLegivel(v.para)}`] : linhasDeDetalhe(v);
    return [`${k}: ${valorLegivel(v)}`];
  });
}
