export async function onRequestGet({ env }) {
    try {
        const today = new Date().toISOString().split('T')[0];

        // Buscar métricas dos últimos 7 dias
        const { results: summary } = await env.DB.prepare(
            "SELECT * FROM daily_summary ORDER BY day DESC LIMIT 7"
        ).all();

        // Buscar detalhes do funil (hoje)
        const { results: funnelSteps } = await env.DB.prepare(
            "SELECT type, COUNT(*) as count FROM events WHERE created_at >= ? AND type LIKE 'step_%' GROUP BY type"
        ).bind(today).all();

        return new Response(JSON.stringify({ summary, funnelSteps }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (err) {
        return new Response(err.message, { status: 500 });
    }
}
