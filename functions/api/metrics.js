export async function onRequestGet({ env }) {
    try {
        const today = new Date().toISOString().split('T')[0];
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterday = yesterdayDate.toISOString().split('T')[0];

        // Buscar métricas de hoje e ontem
        const { results: summary } = await env.DB.prepare(
            "SELECT * FROM daily_summary WHERE day IN (?, ?) ORDER BY day DESC"
        ).bind(today, yesterday).all();

        // Buscar detalhes do funil (hoje)
        const { results: funnelSteps } = await env.DB.prepare(
            "SELECT type, COUNT(*) as count FROM events WHERE created_at >= ? AND type LIKE 'step_%' GROUP BY type ORDER BY type ASC"
        ).bind(today).all();

        return new Response(JSON.stringify({ summary, funnelSteps }), {
            headers: { 
                "Content-Type": "application/json",
                "Cache-Control": "no-cache"
            }
        });
    } catch (err) {
        return new Response(err.message, { status: 500 });
    }
}
