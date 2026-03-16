export async function onRequestGet({ request, env }) {
    // Redireciona para a home e marca como tráfego do Instagram
    const url = new URL(request.url);
    const destination = new URL("/", url.origin);
    
    // Adicionamos um parâmetro interno para o tracking identificar que veio da rota /i
    return Response.redirect(destination.toString() + "?utm_source=instagram", 302);
}
