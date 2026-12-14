// src/utils/ritualSession.js
// Session partagée "RITUELS_PAR_HEURE rituels max / heure" — utilisée par tous les modaux de
// sélection de rituel (RitualByTimeModal, RitualFinderModal) pour éviter de
// cumuler des rituels sans limite, quel que soit le point d'entrée.
export const RITUELS_PAR_HEURE = 5

// Comptes de test : aucune limite de rituels (ni par heure, ni « une fois par jour »)
const COMPTES_SANS_LIMITE = ['hypno79@sfr.fr']

function emailConnecte() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
        const v = JSON.parse(localStorage.getItem(k) || 'null')
        const email = v?.user?.email || v?.currentSession?.user?.email
        if (email) return String(email).toLowerCase()
      }
    }
  } catch { /* */ }
  return null
}

export function sansLimiteRituels() {
  const e = emailConnecte()
  return !!e && COMPTES_SANS_LIMITE.includes(e)
}

// Limite à appliquer pour le compte connecté
export function limiteRituels() {
  return sansLimiteRituels() ? Infinity : RITUELS_PAR_HEURE
}
const SESSION_KEY = 'ritual_session_v2'

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

export function loadRitualSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}')
    // Nouveau jour — on repart à zéro. Sans ce garde-fou, un compteur resté à 1
    // (le cooldown ne se déclenche qu'au dernier rituel autorisé) restait figé indéfiniment
    // d'un jour sur l'autre au lieu de repartir à zéro chaque matin.
    if (s.date && s.date !== todayStr()) {
      return { count: 0, cooldownUntil: null, doneIds: [] }
    }
    if (s.cooldownUntil && (sansLimiteRituels() || Date.now() >= new Date(s.cooldownUntil).getTime())) {
      return { count: 0, cooldownUntil: null, doneIds: [] }
    }
    return { count: s.count ?? 0, cooldownUntil: s.cooldownUntil ?? null, doneIds: s.doneIds ?? [] }
  } catch { return { count: 0, cooldownUntil: null, doneIds: [] } }
}

export function saveRitualSession(s) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ ...s, date: todayStr() }))
}
