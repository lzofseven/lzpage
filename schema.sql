DROP TABLE IF EXISTS events;
CREATE TABLE events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL, -- 'visit', 'start_funnel', 'step_1', 'step_2', 'step_3', 'step_4', 'whatsapp_click'
    page TEXT,          -- 'index', 'orcamento'
    metadata TEXT,      -- Para referrers e utm_source
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Tabela para métricas consolidadas (opcional, mas rápida para o dashboard)
DROP TABLE IF EXISTS daily_summary;
CREATE TABLE daily_summary (
    day DATE PRIMARY KEY,
    visits INTEGER DEFAULT 0,
    funnel_starts INTEGER DEFAULT 0,
    whatsapp_clicks INTEGER DEFAULT 0
);
