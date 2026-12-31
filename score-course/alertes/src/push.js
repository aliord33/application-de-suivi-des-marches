// Notification web chiffrée (RFC 8291 et 8292) avec les seules fonctions du navigateur, présentes chez Cloudflare.
const octets = (t) => new TextEncoder().encode(t)
export const b64 = (o) => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
export const deb64 = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))
const joindre = (...parts) => {
  const tout = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  parts.reduce((n, p) => (tout.set(p, n), n + p.length), 0)
  return tout
}
const COURBE = { namedCurve: "P-256" }

export async function creerCles() {
  const paire = await crypto.subtle.generateKey({ name: "ECDSA", ...COURBE }, true, ["sign", "verify"])
  return { privee: await crypto.subtle.exportKey("jwk", paire.privateKey), publique: b64(await crypto.subtle.exportKey("raw", paire.publicKey)) }
}

async function deriver(cle, sel, info, longueur) {
  const base = await crypto.subtle.importKey("raw", cle, "HKDF", false, ["deriveBits"])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel, info }, base, longueur * 8))
}

export async function chiffrer(abonnement, texte) {
  const client = deb64(abonnement.keys.p256dh)
  const paire = await crypto.subtle.generateKey({ name: "ECDH", ...COURBE }, true, ["deriveBits"])
  const serveur = new Uint8Array(await crypto.subtle.exportKey("raw", paire.publicKey))
  const cleClient = await crypto.subtle.importKey("raw", client, { name: "ECDH", ...COURBE }, false, [])
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: cleClient }, paire.privateKey, 256))
  const ikm = await deriver(secret, deb64(abonnement.keys.auth), joindre(octets("WebPush: info\0"), client, serveur), 32)
  const sel = crypto.getRandomValues(new Uint8Array(16))
  const cle = await crypto.subtle.importKey("raw", await deriver(ikm, sel, octets("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"])
  const iv = await deriver(ikm, sel, octets("Content-Encoding: nonce\0"), 12)
  const corps = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, joindre(octets(texte), Uint8Array.of(2))))
  return joindre(sel, Uint8Array.of(0, 0, 16, 0, serveur.length), serveur, corps)
}

export async function autorisation(cles, adresse, maintenant) {
  const partie = (o) => b64(octets(JSON.stringify(o)))
  const jeton = `${partie({ typ: "JWT", alg: "ES256" })}.${partie({
    aud: new URL(adresse).origin, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: "https://score-course.expo.app",
  })}`
  const cle = await crypto.subtle.importKey("jwk", cles.privee, { name: "ECDSA", ...COURBE }, false, ["sign"])
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle, octets(jeton))
  return `vapid t=${jeton}.${b64(signature)}, k=${cles.publique}`
}

/** Renvoie le code HTTP du service de notifications : 201 = accepté, 404 ou 410 = abonnement périmé. */
export async function envoyer(cles, abonnement, notification) {
  const reponse = await fetch(abonnement.endpoint, {
    method: "POST",
    headers: {
      Authorization: await autorisation(cles, abonnement.endpoint, Date.now()),
      "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "1800", Urgency: "high",
    },
    body: await chiffrer(abonnement, JSON.stringify(notification)),
    signal: AbortSignal.timeout(10000),
  })
  return reponse.status
}
