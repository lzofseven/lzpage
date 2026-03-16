export async function onRequestPost({ request, env }) {
    const { type, page, metadata } = await request.json();
    
    if (!type) {
        return new Response("Missing type", { status: 400 });
    }

    try {
        // Inserir o evento na tabela de eventos
        await env.DB.prepare(
            "INSERT INTO events (type, page, metadata) VALUES (?, ?, ?)"
        ).bind(type, page || null, metadata || null).run();

        // Atualizar o sumário diário (upsert)
        const today = new Date().toISOString().split('T')[0];
        
        // Inicializar o dia se não existir
        await env.DB.prepare(
            "INSERT OR IGNORE INTO daily_summary (day) VALUES (?)"
        ).bind(today).run();

        if (type === 'visit') {
            await env.DB.prepare("UPDATE daily_summary SET visits = visits + 1 WHERE day = ?").bind(today).run();
        } else if (type === 'start_funnel') {
            await env.DB.prepare("UPDATE daily_summary SET funnel_starts = funnel_starts + 1 WHERE day = ?").bind(today).run();
        } else if (type === 'whatsapp_click') {
            await env.DB.prepare("UPDATE daily_summary SET whatsapp_clicks = whatsapp_clicks + 1 WHERE day = ?").bind(today).run();
        }

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (err) {
        return new Response(err.message, { status: 500 });
    }
}
