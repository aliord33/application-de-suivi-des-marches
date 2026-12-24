// Reçoit les alertes du serveur, même quand l'appli est fermée.
self.addEventListener("push", (e) => {
  const n = e.data ? e.data.json() : { titre: "Score Course", texte: "" }
  e.waitUntil(self.registration.showNotification(n.titre, { body: n.texte, icon: "icon-192.png", data: { page: n.page } }))
})
self.addEventListener("notificationclick", (e) => {
  e.notification.close()
  const page = e.notification.data?.page || "accueil"
  e.waitUntil((async () => {
    const [fenetre] = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
    if (!fenetre) return self.clients.openWindow(`/?page=${page}`)
    fenetre.postMessage({ page })
    return fenetre.focus()
  })())
})
