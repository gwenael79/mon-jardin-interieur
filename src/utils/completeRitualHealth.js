// src/utils/completeRitualHealth.js
import { supabase } from '../core/supabaseClient'

const ZONE_DB_KEY = { roots: 'zone_racines', stem: 'zone_tige', leaves: 'zone_feuilles', flowers: 'zone_fleurs', breath: 'zone_souffle' }
// health / zone_* sont des colonnes `integer` en base : un delta de 0.5 se faisait arrondir
// au pair par Postgres à l'écriture, ce qui annulait l'incrément la moitié du temps.
const RITUAL_DELTA = 2

const ZONE_KEYS = ['zone_racines', 'zone_tige', 'zone_feuilles', 'zone_fleurs', 'zone_souffle']

// Retrouve (ou crée) la fleur DU JOUR. Un plantId reçu de l'écran peut dater
// d'hier si l'appli est restée ouverte après minuit : on vérifie toujours la
// date, sinon le rituel ferait pousser la fleur de la veille. Une fleur du jour
// encore « neuve » (santé 5 partout) reprend l'état de la dernière fleur, comme
// au chargement du jardin (usePlant).
export async function resolveTodayPlantId({ plantId, userId }) {
  const today = new Date().toISOString().split('T')[0]
  if (plantId) {
    const { data: p } = await supabase.from('plants').select('id, date').eq('id', plantId).maybeSingle()
    if (p?.date === today) return p.id
  }
  if (!userId) return null
  let { data: plant } = await supabase.from('plants').select('*').eq('user_id', userId).eq('date', today).maybeSingle()
  if (!plant) {
    await supabase.from('plants').upsert(
      { user_id: userId, date: today, health: 5, ...Object.fromEntries(ZONE_KEYS.map(k => [k, 5])) },
      { onConflict: 'user_id,date', ignoreDuplicates: true },
    )
    ;({ data: plant } = await supabase.from('plants').select('*').eq('user_id', userId).eq('date', today).maybeSingle())
  }
  if (!plant) return null
  const neuve = plant.health === 5 && ZONE_KEYS.every(k => (plant[k] ?? 5) === 5)
  if (neuve) {
    const { data: last } = await supabase.from('plants')
      .select('health, ' + ZONE_KEYS.join(', '))
      .eq('user_id', userId).lt('date', today).gt('health', 5)
      .order('date', { ascending: false }).limit(1).maybeSingle()
    if (last) {
      await supabase.from('plants').update({
        health: last.health, ...Object.fromEntries(ZONE_KEYS.map(k => [k, last[k] ?? last.health])),
      }).eq('id', plant.id)
    }
  }
  return plant.id
}

// Incrémente la zone concernée + la santé globale d'une fleur suite à un
// rituel complété. N'écrit jamais `health` comme une moyenne recalculée des
// 5 zones — ces colonnes peuvent avoir dérivé de la valeur affichée (vécu :
// une fleur à 47% dont la moyenne des zones tombait à 30%). On incrémente
// toujours `health` depuis sa propre valeur actuelle.
export async function completeRitualHealth({ plantId, zoneId, onHealthUpdate, userId }) {
  const id = await resolveTodayPlantId({ plantId, userId })
  if (!id) { console.warn('[completeRitualHealth] aucune fleur du jour — mise à jour ignorée'); return null }
  const dbKey = ZONE_DB_KEY[zoneId] || 'zone_racines'
  const { data: plant } = await supabase.from('plants').select(`${dbKey}, health`).eq('id', id).single()
  if (!plant) return null
  const newZoneVal = Math.min(100, (plant[dbKey] ?? 5) + RITUAL_DELTA)
  const newHealth  = Math.min(100, (plant.health ?? 5) + RITUAL_DELTA)
  const { error } = await supabase.from('plants').update({ [dbKey]: newZoneVal, health: newHealth }).eq('id', id)
  if (error) { console.error('[completeRitualHealth] update failed — la fleur n\'a pas évolué', error); return null }
  onHealthUpdate?.(newHealth)
  window.dispatchEvent(new CustomEvent('plantHealthPatched', { detail: { health: newHealth, plantId: id } }))
  window.dispatchEvent(new CustomEvent('plantCelebrate'))
  // Alimente le popup "fleur qui évolue" (DashboardV2) — sans ce dispatch, seuls
  // les rituels qui font leur propre update Supabase directe (RitualSuggestionModal)
  // déclenchaient le popup ; tous les appelants de completeRitualHealth en étaient privés.
  window.dispatchEvent(new CustomEvent('ritualCompleteSnapshot', { detail: { before: plant.health ?? 5, after: newHealth, delta: RITUAL_DELTA } }))
  return newHealth
}

export { RITUAL_DELTA }
