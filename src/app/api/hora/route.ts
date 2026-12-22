export const dynamic = "force-dynamic";
/** Hora do servidor. O relógio da tela só exibe; a marcação sempre usará a hora do servidor. */
export const GET = () => Response.json({ agora: Date.now() }, { headers: { "cache-control": "no-store" } });
