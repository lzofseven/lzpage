export async function onRequestGet({ request, env }) {
    try {
        const url = new URL(request.url);
        const period = url.searchParams.get('period') || 'today';
        
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        
        let startDate;
        if (period === 'yesterday') {
            const d = new Date();
            d.setDate(d.getDate() - 1);
            startDate = d.toISOString().split('T')[0];
        } else if (period === '7d') {
            const d = new Date();
            d.setDate(d.getDate() - 7);
            startDate = d.toISOString().split('T')[0];
        } else if (period === '30d') {
            const d = new Date();
            d.setDate(d.getDate() - 30);
            startDate = d.toISOString().split('T')[0];
        } else {
            startDate = today;
        }

        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterday = yesterdayDate.toISOString().split('T')[0];

        // 1. KPIs: Resumo do período vs Anterior
        const { results: summary } = await env.DB.prepare(
            "SELECT * FROM daily_summary WHERE day >= ? ORDER BY day DESC"
        ).bind(startDate === today ? yesterday : startDate).all();

        // 2. Funil de Conversão (período selecionado)
        const { results: funnelSteps } = await env.DB.prepare(
            "SELECT type, COUNT(*) as count FROM events WHERE created_at >= ? AND type LIKE 'step_%' GROUP BY type ORDER BY type ASC"
        ).bind(startDate).all();

        // 3. Volume de Visitas por Hora (Hoje) - Para o gráfico de área
        const { results: hourlyVisits } = await env.DB.prepare(`
            SELECT strftime('%H:00', created_at) as hour, COUNT(*) as count 
            FROM events 
            WHERE created_at >= ? AND type = 'visit'
            GROUP BY hour 
            ORDER BY hour ASC
        `).bind(today).all();

        // 4. Canais de Tráfego (Referrers)
        const { results: trafficSources } = await env.DB.prepare(`
            SELECT metadata as source, COUNT(*) as count 
            FROM events 
            WHERE created_at >= ? AND type = 'visit'
            GROUP BY source 
            ORDER BY count DESC 
            LIMIT 5
        `).bind(startDate).all();

        // 5. Cálculo de Tempo Médio (Experimental)
        // Agrupa por IP/Sessão (se disponível) e calcula diff entre min e max timestamp
        const { results: sessionTimes } = await env.DB.prepare(`
            SELECT AVG(duration) as avg_duration FROM (
                SELECT (strftime('%s', MAX(created_at)) - strftime('%s', MIN(created_at))) as duration
                FROM events 
                WHERE created_at >= ?
                GROUP BY date(created_at) -- Aproximação por IP seria melhor, mas requer salvá-lo
            ) WHERE duration > 0
        `).bind(startDate).all();

        const avgSessionTime = sessionTimes[0]?.avg_duration || 45; // Fallback se não houver dados

        return new Response(JSON.stringify({ 
            summary: summary || [], 
            funnelSteps: funnelSteps || [], 
            hourlyVisits: hourlyVisits || [], 
            trafficSources: trafficSources || [],
            avgSessionTime: Math.round(avgSessionTime)
        }), {
            headers: { 
                "Content-Type": "application/json",
                "Cache-Control": "no-cache"
            }
        });
    } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { 
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }
}
