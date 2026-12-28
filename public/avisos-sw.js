// Alertas de la versión web. Lo carga el service worker que genera vite-plugin-pwa (vite.config.ts → importScripts).
// El servidor manda {titulo, texto, url} cifrado (supabase/functions/_shared/webpush.ts).
self.addEventListener("push", (event) => {
  let aviso = {};
  try { aviso = event.data ? event.data.json() : {}; } catch { /* aviso ilegible: se muestra uno genérico */ }
  // Siempre hay que mostrar algo: si no, el navegador saca el permiso.
  event.waitUntil(self.registration.showNotification(String(aviso.titulo || "Prismy"), {
    body: String(aviso.texto || "Tenés novedades para ver."), icon: "/icon-192.png", badge: "/aviso-96.png", lang: "es-AR", data: { url: aviso.url },
  }));
});

// Al tocarla se abre la pantalla de la que habla, dentro de la app si ya estaba abierta.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const pedida = event.notification.data && event.notification.data.url;
  const url = new URL(typeof pedida === "string" && /^\/[a-z-]*$/.test(pedida) ? pedida : "/", self.location.origin).href;
  event.waitUntil((async () => {
    const [abierta] = await self.clients.matchAll({ type: "window" });
    if (!abierta) return self.clients.openWindow(url);
    try { await abierta.focus(); await abierta.navigate(url); } catch { await self.clients.openWindow(url); }
  })());
});
