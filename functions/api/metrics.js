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

        // 3. Volume de Visitas por Minuto (Hoje) - Para o gráfico de área
        const { results: hourlyVisits } = await env.DB.prepare(`
            SELECT strftime('%H:%M', created_at) as hour, COUNT(*) as count 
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

        // 5. Cálculo de Tempo Médio (Heurística)
        // A aproximação anterior agrupava por data, calculando o tempo entre o 1º e o último evento de *todos* os usuários no dia (gerando valores de horas).
        // Sem Session ID, utilizamos uma heurística: visitas com mais eventos duram mais tempo.
        const { results: eventStats } = await env.DB.prepare(`
            SELECT COUNT(*) as total_events FROM events WHERE created_at >= ?
        `).bind(startDate).all();

        const totalEvents = eventStats[0]?.total_events || 0;
        // Total de visitas no período (baseado no resumo já consultado)
        const totalVisitsCount = summary.reduce((acc, curr) => acc + (curr.visits || 0), 0) || 1;
        
        // Base de 45 segundos + 30 segundos adicionais para cada evento engajado (além da própria visita)
        let avgSessionTime = 45; 
        if (totalEvents > totalVisitsCount) {
            const extraEventsPerVisit = (totalEvents - totalVisitsCount) / totalVisitsCount;
            avgSessionTime += extraEventsPerVisit * 30;
        }
        
        avgSessionTime = Math.min(avgSessionTime, 300); // Teto máximo realista de 5 minutos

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
