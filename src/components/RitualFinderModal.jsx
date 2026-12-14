// RitualFinderModal.jsx — "Trouve tes rituels"
// Questionnaire orienté "j'ai un problème" → rituels curés (table PROBLEMATIQUES)
// → sélection personnelle gardée et retrouvable au prochain accès.
import { imageRituel, surErreurImageRituel } from '../utils/imageRituel'
import { useJourCourant } from '../hooks/useJourCourant'
import { useEffect, useState } from 'react'
import { supabase } from '../core/supabaseClient'
import { useIsMobile } from '../pages/dashboardShared'
import { ExerciseDetail } from '../pages/mafleur_rituels'
import { PROBLEMATIQUES, PORTE_DE_SORTIE } from '../data/problematiques'
import { completeRitualHealth, resolveTodayPlantId, RITUAL_DELTA } from '../utils/completeRitualHealth'
import { loadRitualSession, saveRitualSession, RITUELS_PAR_HEURE, limiteRituels, sansLimiteRituels } from '../utils/ritualSession'
import { playChime } from '../utils/playChime'
import { useUnivers } from '../hooks/useAmbiance'
import { vouvoyer } from './RituelsCatalogue'

const ZONE_LABELS = { roots: 'Racines', stem: 'Tige', leaves: 'Feuilles', flowers: 'Fleurs', breath: 'Souffle' }
const ZONE_COLORS = { roots: '#c8894a', stem: '#5aaf78', leaves: '#4a9e5c', flowers: '#d4779a', breath: '#6abbe4' }
const PASTELS = ['#fdeae3', '#e8f3ea', '#eef0fb', '#fdf0e5', '#fbe8ef', '#e6f4f1', '#f6ecf9', '#fff6df']
// En free, seules ces 3 problématiques restent accessibles — les autres affichent un cadenas
const FREE_PROBLEM_IDS = [1, 7, 11]
// Regroupement des 20 situations par registre, pour une lecture plus facile
// Nombre maximum de rituels dans la routine personnelle
export const MAX_ROUTINE = 4

const REGISTRES = [
  { id: 'emotionnel',     emoji: '💗', label: 'Mes émotions',              color: '#A65A82' },
  { id: 'cognitif',       emoji: '💭', label: 'Mes pensées',               color: '#5468A0' },
  { id: 'corporel',       emoji: '🌿', label: 'Mon corps et mon sommeil',  color: '#4F7D5A' },
  { id: 'comportemental', emoji: '🔁', label: 'Mes habitudes',             color: '#A8742A' },
  { id: 'relationnel',    emoji: '🤝', label: 'Mes relations',             color: '#7A5AA0' },
]

export default function RitualFinderModal({ onClose, userId, plantId, onHealthUpdate, isPremium, onUpgrade }) {
  const isMobile = useIsMobile()
  const { ton, zen, palette } = useUnivers()
  const [loading, setLoading] = useState(true)
  const [saved, setSaved] = useState(null) // ligne user_ritual_selections existante
  const [step, setStep] = useState('list') // list | vigilance | result | saved
  const [problematique, setProblematique] = useState(null)
  const [showExitDoor, setShowExitDoor] = useState(false)
  const [ritualDetails, setRitualDetails] = useState([]) // lignes rituels complètes
  const [kept, setKept] = useState(new Set())
  const [activeExercise, setActiveExercise] = useState(null) // rituel ouvert en fiche complète
  const jour = useJourCourant()
  const [doneNs, setDoneNs] = useState(new Set()) // rituels déjà faits AUJOURD'HUI (persiste le "✓ fait" toute la journée)
  const routinePleine = (saved?.ritual_ids?.length ?? 0) >= MAX_ROUTINE
  // Session partagée "2 rituels max / heure" (même compteur que "Définir mon
  // protocole") — sert uniquement à limiter le RYTHME des nouvelles validations,
  // pas à décider ce qui s'affiche "✓ fait" (ça, c'est doneNs, sur la journée).
  const [session, setSession] = useState(loadRitualSession)
  const [, setTick] = useState(0)

  // ── Charge la sélection déjà enregistrée, s'il y en a une ──
  useEffect(() => {
    if (!userId) { setLoading(false); return }
    supabase.from('user_ritual_selections').select('*').eq('user_id', userId).maybeSingle()
      .then(({ data }) => {
        if (data?.ritual_ids?.length) { setSaved(data); setStep('saved') }
        setLoading(false)
      })
  }, [userId])

  // ── Rituels déjà faits aujourd'hui — persiste le "✓ fait" pour toute la
  // journée, pour ne pas refaire un rituel déjà validé plus tôt ──
  useEffect(() => {
    if (!userId) return
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0)
    setDoneNs(new Set())   // nouveau jour : on repart de zéro
    supabase.from('rituals').select('ritual_id').eq('user_id', userId).gte('completed_at', startOfDay.toISOString())
      .then(({ data }) => {
        const ns = (data || []).map(r => Number(r.ritual_id)).filter(n => !Number.isNaN(n))
        if (ns.length) setDoneNs(prev => new Set([...prev, ...ns]))
      })
  }, [userId, jour])

  // Tick chaque seconde pendant le cooldown pour mettre à jour l'affichage
  useEffect(() => {
    if (!session.cooldownUntil) return
    const id = setInterval(() => {
      if (Date.now() >= new Date(session.cooldownUntil).getTime()) {
        const reset = { count: 0, cooldownUntil: null, doneIds: [] }
        setSession(reset)
        saveRitualSession(reset)
      }
      setTick(t => t + 1)
    }, 1000)
    return () => clearInterval(id)
  }, [session.cooldownUntil])

  const now = Date.now()
  const cooldownMs = session.cooldownUntil ? Math.max(0, new Date(session.cooldownUntil).getTime() - now) : 0
  const inCooldown = cooldownMs > 0
  const limite = limiteRituels()   // Infinity pour les comptes de test
  const canValidate = !inCooldown && session.count < limite
  const cooldownH = Math.floor(cooldownMs / 3600000)
  const cooldownM = Math.floor((cooldownMs % 3600000) / 60000)
  const cooldownLabel = cooldownH > 0 ? `${cooldownH}h ${cooldownM} min` : `${cooldownM} min`

  const chooseProblematique = (p) => {
    setProblematique(p)
    setShowExitDoor(false)
    if (p.vigilance) { setStep('vigilance'); return }
    loadRituals(p)
  }

  const loadRituals = async (p, exitDoor = false) => {
    setShowExitDoor(exitDoor)
    setStep('result')
    const ns = p.rituels.map(r => r.n)
    const { data } = await supabase.from('rituels').select('*').in('n', ns)
    const ordered = ns.map(n => data?.find(r => r.n === n)).filter(Boolean)
    setRitualDetails(ordered)
    // Ne pré-coche que ce qui fait déjà partie du protocole enregistré — le
    // reste attend une décision explicite de l'utilisateur, une fois le
    // rituel fait (voir toggleKeepInProtocol).
    const savedIds = new Set(saved?.ritual_ids ?? [])
    setKept(new Set(ns.filter(n => savedIds.has(n))))
  }

  // Coche/décoche un rituel dans le protocole personnel — persiste immédiatement
  // en fusionnant avec la sélection existante (jamais un remplacement complet),
  // pour que les protocoles de plusieurs problématiques s'additionnent.
  const toggleKeepInProtocol = async (ex) => {
    if (!userId) return
    const alreadyKept = kept.has(ex.n)
    // Routine limitée à MAX_ROUTINE rituels : on peut toujours retirer, pas ajouter au-delà
    if (!alreadyKept && (saved?.ritual_ids?.length ?? 0) >= MAX_ROUTINE) return
    setKept(prev => {
      const next = new Set(prev)
      if (alreadyKept) next.delete(ex.n); else next.add(ex.n)
      return next
    })
    const nextIds = new Set(saved?.ritual_ids ?? [])
    if (alreadyKept) nextIds.delete(ex.n); else nextIds.add(ex.n)
    const nextProblematiqueIds = new Set(saved?.problematique_ids ?? [])
    if (!alreadyKept) nextProblematiqueIds.add(problematique.id)
    const row = {
      user_id: userId,
      problematique_ids: Array.from(nextProblematiqueIds),
      ritual_ids: Array.from(nextIds),
      format: saved?.format ?? null,
      timing: saved?.timing ?? null,
      updated_at: new Date().toISOString(),
    }
    // Mise à jour optimiste immédiate — sinon un clic rapide sur "Valider" (qui
    // bascule vers la vue "saved") pouvait arriver avant la fin de l'upsert
    // réseau, et afficher un protocole encore vide ("le check effacé").
    setSaved(row)
    const { data } = await supabase.from('user_ritual_selections').upsert(row, { onConflict: 'user_id' }).select().single()
    if (data) setSaved(data)
    if (!alreadyKept) playChime()
  }

  // Retire un rituel du protocole enregistré, depuis la vue "Tes rituels quotidiens".
  const removeFromProtocol = async (n) => {
    if (!userId || !saved) return
    setKept(prev => { const next = new Set(prev); next.delete(n); return next })
    const row = { ...saved, ritual_ids: (saved.ritual_ids ?? []).filter(id => id !== n), updated_at: new Date().toISOString() }
    setSaved(row)
    const { data } = await supabase.from('user_ritual_selections').upsert(row, { onConflict: 'user_id' }).select().single()
    if (data) setSaved(data)
  }

  const handleRitualDone = async (ex) => {
    // Déjà validé aujourd'hui — on ferme juste la fiche, sans réincrémenter la fleur
    if (doneNs.has(ex.n) && !sansLimiteRituels()) { setActiveExercise(null); return }
    if (!canValidate) { setActiveExercise(null); return }
    setDoneNs(prev => new Set(prev).add(ex.n))
    const newCount = session.count + 1
    const newCooldownUntil = newCount >= limite ? new Date(now + 60 * 60 * 1000).toISOString() : null
    const newSession = { count: newCount, cooldownUntil: newCooldownUntil, doneIds: [...session.doneIds, ex.n] }
    setSession(newSession)
    saveRitualSession(newSession)
    playChime()
    let pid = plantId
    try {
      pid = await resolveTodayPlantId({ plantId, userId }) ?? plantId
      await completeRitualHealth({ plantId: pid, zoneId: ex.zone, onHealthUpdate, userId })
    } catch (e) { console.error('[ritual-finder] health update failed:', e) }
    try {
      await supabase.from('rituals').insert({ user_id: userId, plant_id: pid, name: ex.title, zone: ZONE_LABELS[ex.zone] || ex.zone, health_delta: RITUAL_DELTA, ritual_id: String(ex.n) })
    } catch (e) { console.error('[ritual-finder] log failed:', e) }
    setActiveExercise(null)
  }

  const restart = () => { setProblematique(null); setRitualDetails([]); setActiveExercise(null); setStep('list') }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(10,8,5,0.82)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: isMobile ? 0 : 24 }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div style={{
        width: isMobile ? '100%' : activeExercise ? 'min(900px,95vw)' : (step === 'list' || step === 'result') ? 'min(820px,95vw)' : step === 'saved' ? 'min(640px,95vw)' : 'min(520px,95vw)', height: isMobile ? '100%' : 'auto', maxHeight: isMobile ? '100%' : '88vh',
        background: 'linear-gradient(160deg,#fdf9f4,#f4ede4)', borderRadius: isMobile ? 0 : 24,
        display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 32px 80px rgba(0,0,0,0.4)',
        transition: 'width 0.25s ease',
      }}>
        {/* Header */}
        <div style={{ padding: '20px 20px 12px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid rgba(0,0,0,0.06)', flexShrink: 0 }}>
          {(step === 'vigilance' || step === 'result') && !activeExercise && (
            <button onClick={restart} style={{ background: 'rgba(0,0,0,0.06)', border: 'none', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
          )}
          <div style={{ flex: 1 }}>
            <p style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: step === 'saved' || step === 'list' ? (isMobile ? 23 : 28) : (isMobile ? 20 : 22), fontWeight: 600, fontStyle: 'italic', color: '#1a1008', margin: 0, lineHeight: 1.2 }}>
              {step === 'saved' ? ton('Ta routine', 'Votre routine') : step === 'list' ? ton('Qu’est-ce qui te pèse en ce moment ?', 'Qu’est-ce qui vous pèse en ce moment ?') : problematique?.besoin}
            </p>
            {step === 'list' && <p style={{ fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 14.5 : 17, color: 'rgba(42,31,20,0.75)', margin: '4px 0 0' }}>{ton('Choisis la phrase qui te ressemble le plus', 'Choisissez la phrase qui vous ressemble le plus')}</p>}
            {step === 'result' && !activeExercise && (
              inCooldown ? (
                <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 11, background: 'rgba(200,80,60,0.10)', color: '#c04030', borderRadius: 20, padding: '2px 8px', display: 'inline-block', marginTop: 6 }}>
                  Cooldown · {cooldownLabel}
                </span>
              ) : (
                <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 11, background: 'rgba(60,140,80,0.10)', color: '#3a8050', borderRadius: 20, padding: '2px 8px', display: 'inline-block', marginTop: 6 }}>
                  {limite === Infinity ? `${session.count} rituels · test sans limite` : `${session.count}/${limite} rituels`}
                </span>
              )
            )}
          </div>
          {!activeExercise && (
            <button onClick={onClose} style={{ background: 'rgba(0,0,0,0.06)', border: 'none', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(30,20,8,0.6)', flexShrink: 0 }}>✕</button>
          )}
        </div>

        {/* Contenu */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 40px', WebkitOverflowScrolling: 'touch' }}>
          {loading && <p style={{ textAlign: 'center', color: 'rgba(30,20,8,0.4)', fontFamily: "'Jost',sans-serif", fontSize: 14, padding: '40px 0' }}>Chargement…</p>}

          {/* ── SAUVEGARDÉ ── */}
          {!loading && step === 'saved' && saved && !activeExercise && (
            <SavedSelectionView saved={saved} onModify={restart} onOpen={setActiveExercise} onRemove={removeFromProtocol} doneNs={doneNs} />
          )}

          {/* ── LISTE DES PROBLÉMATIQUES ── */}
          {!loading && step === 'list' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {!isPremium && (
                <button onClick={() => onUpgrade?.()} style={{
                  display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6, padding: '14px 16px',
                  borderRadius: 14, border: 'none', cursor: 'pointer', textAlign: 'left',
                  background: 'linear-gradient(135deg,#7d4368,#a06a8c)', color: '#fff',
                  boxShadow: '0 6px 20px rgba(125,67,104,0.30)',
                }}>
                  <span style={{ fontSize: 20, flexShrink: 0 }}>🔒</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 14, fontWeight: 700, letterSpacing: '.02em' }}>Accès Premium</div>
                    <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, opacity: 0.85, marginTop: 2 }}>3 problématiques offertes, débloque les 17 autres</div>
                  </div>
                  <span style={{ fontSize: 16, opacity: 0.8, flexShrink: 0 }}>›</span>
                </button>
              )}
              {REGISTRES.map(reg => {
                const items = PROBLEMATIQUES.filter(p => p.registre === reg.id)
                if (!items.length) return null
                return (
                  <div key={reg.id} style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '6px 2px 10px' }}>
                      <span style={{ width: 30, height: 30, borderRadius: '50%', background: `${reg.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>{reg.emoji}</span>
                      <span style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 21, fontWeight: 700, color: reg.color }}>{reg.label}</span>
                      <span style={{ flex: 1, height: 1, background: `${reg.color}26`, marginLeft: 6 }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
                      {items.map(p => {
                        const locked = !isPremium && !FREE_PROBLEM_IDS.includes(p.id)
                        return (
                          <button key={p.id} onClick={() => locked ? onUpgrade?.() : chooseProblematique(p)} className="rf-item" style={{
                            display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', cursor: 'pointer',
                            background: '#fff', border: '1px solid rgba(60,45,30,0.08)', borderLeft: `4px solid ${reg.color}`,
                            borderRadius: 12, padding: '12px 14px', boxShadow: '0 2px 8px rgba(60,40,30,0.05)',
                            filter: locked ? 'grayscale(0.6) brightness(0.92)' : 'none', transition: 'transform .15s, box-shadow .15s, background .15s',
                            '--rf-color': reg.color,
                          }}>
                            <span style={{ flex: 1, minWidth: 0, fontFamily: "'Jost',sans-serif", fontSize: 15, fontWeight: 500, color: '#2a1f14', lineHeight: 1.4 }}>{p.probleme}</span>
                            {locked
                              ? <span style={{ fontSize: 15, flexShrink: 0 }}>🔒</span>
                              : <span style={{ color: reg.color, fontSize: 18, flexShrink: 0, opacity: 0.7 }}>›</span>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
              <style>{`.rf-item:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(60,40,30,0.10) !important; background: #fffdfb !important; }`}</style>
            </div>
          )}

          {/* ── QUESTION DE VIGILANCE ── */}
          {!loading && step === 'vigilance' && problematique && (
            <div style={{ padding: '20px 4px' }}>
              <p style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, fontStyle: 'italic', color: '#000', lineHeight: 1.5, marginBottom: 28 }}>
                {ton('Est-ce que tu vis cela depuis longtemps, ou est-ce que ces derniers temps, c’est devenu vraiment difficile à porter ?', 'Est-ce que vous vivez cela depuis longtemps, ou est-ce que ces derniers temps, c’est devenu vraiment difficile à porter ?')}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button onClick={() => loadRituals(problematique, true)} style={{ padding: '18px 18px', borderRadius: 14, border: '1px solid rgba(0,0,0,0.06)', background: PASTELS[0], cursor: 'pointer', fontFamily: "'Jost',sans-serif", fontSize: 22, fontWeight: 700, color: '#1a1008', textAlign: 'left' }}>Oui, ça pèse depuis un moment</button>
                <button onClick={() => loadRituals(problematique, false)} style={{ padding: '18px 18px', borderRadius: 14, border: '1px solid rgba(0,0,0,0.06)', background: PASTELS[1], cursor: 'pointer', fontFamily: "'Jost',sans-serif", fontSize: 22, fontWeight: 700, color: '#1a1008', textAlign: 'left' }}>non ça va, c'est plus ponctuel</button>
              </div>
            </div>
          )}

          {/* ── RÉSULTAT ── */}
          {!loading && step === 'result' && problematique && !activeExercise && (() => {
            const principal = ritualDetails.find(ex => problematique.rituels.find(r => r.n === ex.n)?.principal) || ritualDetails[0]
            const autres = ritualDetails.filter(ex => ex !== principal)
            const texte = ex => { const t = ex.objective || ex.subtitle || ''; return zen ? vouvoyer(t) : (ex.subtitle || ex.objective || '') }

            // Bouton « garder dans ma routine » : actif une fois le rituel fait
            const BoutonGarder = ({ ex }) => {
              const isKept = kept.has(ex.n)
              const isDone = doneNs.has(ex.n)
              const pleine = !isKept && routinePleine
              const possible = (isDone || isKept) && !pleine
              return (
                <button
                  onClick={e => { e.stopPropagation(); if (possible) toggleKeepInProtocol(ex) }}
                  disabled={!possible}
                  title={possible ? '' : pleine ? ton(`Ta routine compte déjà ${MAX_ROUTINE} rituels : retires-en un pour en garder un autre`, `Votre routine compte déjà ${MAX_ROUTINE} rituels : retirez-en un pour en garder un autre`) : ton('Fais ce rituel pour pouvoir le garder', 'Faites ce rituel pour pouvoir le garder')}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 13px', borderRadius: 100,
                    cursor: possible ? 'pointer' : 'default', fontFamily: "'Jost',sans-serif", fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap',
                    border: isKept ? `1.5px solid ${palette.accent}` : `1px solid ${possible ? palette.accent + '66' : 'rgba(60,45,30,0.15)'}`,
                    background: isKept ? palette.accent : 'rgba(255,255,255,0.8)',
                    color: isKept ? '#fff' : possible ? palette.accent : 'rgba(42,31,20,0.4)',
                  }}>
                  {isKept ? '✓ Dans ma routine' : pleine ? `Routine complète (${MAX_ROUTINE}/${MAX_ROUTINE})` : possible ? '＋ Garder dans ma routine' : ton('Fais-le pour le garder', 'Faites-le pour le garder')}
                </button>
              )
            }
            const Etat = ({ ex }) => doneNs.has(ex.n)
              ? <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, fontWeight: 700, color: '#3a7a46' }}>✓ Fait aujourd’hui</span>
              : <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, color: 'rgba(42,31,20,0.6)' }}>⏱ {ex.dur}</span>

            return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Mot d'accueil */}
              <div style={{ padding: isMobile ? '12px 16px' : '14px 20px', borderRadius: 16, background: `${palette.accent}0d`, borderLeft: `4px solid ${palette.accent}` }}>
                <p style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 19 : 22, fontStyle: 'italic', color: '#2a1f14', lineHeight: 1.45, margin: 0 }}>{problematique.intro_voix}</p>
              </div>

              {showExitDoor && (
                <div style={{ display: 'flex', gap: 12, padding: '14px 16px', borderRadius: 14, background: '#fdf0ec', border: '1px solid rgba(200,110,90,0.25)' }}>
                  <span style={{ fontSize: 20, flexShrink: 0 }}>🤝</span>
                  <p style={{ fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: '#3a2a20', lineHeight: 1.6, margin: 0 }}>{PORTE_DE_SORTIE.message}</p>
                </div>
              )}

              {/* Mode d'emploi en 3 temps */}
              <div style={{ display: 'flex', gap: isMobile ? 6 : 10, flexWrap: 'wrap', fontFamily: "'Jost',sans-serif", fontSize: 12.5, color: 'rgba(42,31,20,0.75)' }}>
                {[ton('1. Fais un rituel', '1. Faites un rituel'), ton('2. Garde ceux qui te font du bien', '2. Gardez ceux qui vous font du bien'), ton('3. Retrouve-les chaque jour', '3. Retrouvez-les chaque jour')].map(t => (
                  <span key={t} style={{ padding: '5px 11px', borderRadius: 100, background: 'rgba(255,255,255,0.75)', border: '1px solid rgba(60,45,30,0.08)' }}>{t}</span>
                ))}
              </div>

              {/* Rituel recommandé */}
              {principal && (
                <div onClick={() => setActiveExercise(principal)} className="rf-item" style={{
                  display: 'flex', flexDirection: isMobile ? 'column' : 'row', cursor: 'pointer', overflow: 'hidden',
                  borderRadius: 20, background: '#fff', border: `2px solid ${palette.accent}`, boxShadow: `0 10px 28px ${palette.accent}26`,
                  transition: 'transform .15s, box-shadow .15s',
                }}>
                  <div style={{ position: 'relative', flexShrink: 0, width: isMobile ? '100%' : 280, aspectRatio: isMobile ? '16 / 9' : undefined, minHeight: isMobile ? undefined : 190, background: '#eee', overflow: 'hidden' }}>
                    {principal.image_url && <img src={imageRituel(principal.image_url, 1080)} onError={surErreurImageRituel(principal.image_url)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                    <span style={{ position: 'absolute', left: 10, top: 10, padding: '4px 11px', borderRadius: 100, background: palette.accent, color: '#fff', fontFamily: "'Jost',sans-serif", fontSize: 11.5, fontWeight: 700, boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}>
                      ★ {ton('Recommandé pour toi', 'Recommandé pour vous')}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, padding: isMobile ? '14px 16px 16px' : '18px 22px', display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
                    <Etat ex={principal} />
                    <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 24 : 27, fontWeight: 700, color: '#2a1f14', lineHeight: 1.1 }}>{principal.title}</div>
                    <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: 'rgba(42,31,20,0.75)', lineHeight: 1.5 }}>{texte(principal)}</div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
                      <span style={{ padding: '9px 20px', borderRadius: 100, background: palette.banniere, color: '#fff', fontFamily: "'Jost',sans-serif", fontSize: 14, fontWeight: 700 }}>
                        {doneNs.has(principal.n) ? 'Revoir' : 'Commencer'} ›
                      </span>
                      <BoutonGarder ex={principal} />
                    </div>
                  </div>
                </div>
              )}

              {/* Autres rituels proposés */}
              {autres.length > 0 && (
                <div>
                  <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: '.13em', textTransform: 'uppercase', color: 'rgba(42,31,20,0.55)', margin: '2px 0 10px' }}>
                    {ton('Pour aller plus loin', 'Pour aller plus loin')}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : `repeat(${autres.length}, 1fr)`, gap: 10 }}>
                    {autres.map(ex => (
                      <div key={ex.n} onClick={() => setActiveExercise(ex)} className="rf-item" style={{
                        display: 'flex', flexDirection: isMobile ? 'row' : 'column', cursor: 'pointer', overflow: 'hidden',
                        borderRadius: 16, background: '#fff', border: '1px solid rgba(60,45,30,0.08)', boxShadow: '0 3px 12px rgba(60,40,30,0.07)',
                        transition: 'transform .15s, box-shadow .15s',
                      }}>
                        <div style={{ position: 'relative', flexShrink: 0, width: isMobile ? 96 : '100%', aspectRatio: isMobile ? undefined : '4 / 3', background: '#eee', overflow: 'hidden' }}>
                          {ex.image_url && <img src={imageRituel(ex.image_url)} onError={surErreurImageRituel(ex.image_url)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: doneNs.has(ex.n) ? 'saturate(0.5)' : 'none' }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0, padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                          <Etat ex={ex} />
                          <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 18, fontWeight: 700, color: '#2a1f14', lineHeight: 1.15 }}>{ex.title}</div>
                          <div style={{ marginTop: 'auto', paddingTop: 4 }}><BoutonGarder ex={ex} /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {routinePleine && (
                <p style={{ margin: 0, textAlign: 'center', fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: 'rgba(42,31,20,0.7)', lineHeight: 1.5 }}>
                  {ton(`Ta routine est complète : ${MAX_ROUTINE} rituels maximum, pour qu'elle reste légère. Retires-en un dans « Voir ma routine » pour en garder un autre.`,
                       `Votre routine est complète : ${MAX_ROUTINE} rituels maximum, pour qu'elle reste légère. Retirez-en un dans « Voir ma routine » pour en garder un autre.`)}
                </p>
              )}
              <button onClick={() => setStep('saved')} disabled={kept.size === 0} style={{
                width: '100%', padding: '15px 0', borderRadius: 50, border: 'none', marginTop: 4,
                cursor: kept.size === 0 ? 'default' : 'pointer', opacity: kept.size === 0 ? 0.45 : 1,
                fontFamily: "'Jost',sans-serif", fontSize: 15, fontWeight: 700, letterSpacing: '.03em',
                background: palette.banniere, color: '#fff', boxShadow: kept.size ? `0 6px 18px ${palette.banniereOmbre}` : 'none',
              }}>
                {kept.size > 0 ? `Voir ma routine (${saved?.ritual_ids?.length ?? kept.size}/${MAX_ROUTINE})` : ton('Garde au moins un rituel pour créer ta routine', 'Gardez au moins un rituel pour créer votre routine')}
              </button>
              <style>{`.rf-item:hover { transform: translateY(-2px); box-shadow: 0 10px 26px rgba(60,40,30,0.14) !important; }`}</style>
            </div>
            )
          })()}

          {/* ── FICHE COMPLÈTE D'UN RITUEL ── */}
          {!loading && activeExercise && (
            inCooldown && !doneNs.has(activeExercise.n) ? (
              <div>
                <button onClick={() => setActiveExercise(null)} style={{ background: 'none', border: 'none', fontFamily: "'Jost',sans-serif", fontSize: 12, color: 'rgba(30,20,8,0.45)', cursor: 'pointer', padding: '0 0 16px', display: 'flex', alignItems: 'center', gap: 4 }}>‹ Retour à la liste</button>
                <div style={{ textAlign: 'center', padding: '14px 0' }}>
                  <p style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, color: '#c04030', margin: '0 0 4px' }}>
                    {ton(`Tu as fait ${RITUELS_PAR_HEURE} rituels dans cette session.`, `Vous avez fait ${RITUELS_PAR_HEURE} rituels dans cette session.`)}
                  </p>
                  <p style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, color: 'rgba(30,20,8,0.55)', margin: 0 }}>
                    {ton('Reviens dans', 'Revenez dans')} <strong>{cooldownLabel}</strong> pour continuer.
                  </p>
                </div>
              </div>
            ) : (
              <ExerciseDetail
                exercise={activeExercise}
                zone={{ name: ZONE_LABELS[activeExercise.zone], color: ZONE_COLORS[activeExercise.zone] || '#888', accent: ZONE_COLORS[activeExercise.zone] || '#888' }}
                initialMarked={doneNs.has(activeExercise.n)}
                onBack={() => setActiveExercise(null)}
                onDone={() => handleRitualDone(activeExercise)}
              />
            )
          )}
        </div>
      </div>
    </div>
  )
}

// ── Sélection déjà enregistrée : accès rapide ──
function SavedSelectionView({ saved, onModify, onOpen, onRemove, doneNs }) {
  const { ton, palette } = useUnivers()
  const isMobile = useIsMobile()
  const [rows, setRows] = useState(null)
  const [aRetirer, setARetirer] = useState(null) // n du rituel dont on confirme le retrait
  useEffect(() => {
    if (!saved.ritual_ids?.length) { setRows([]); return }
    supabase.from('rituels').select('*').in('n', saved.ritual_ids)
      .then(({ data }) => setRows(saved.ritual_ids.map(n => data?.find(r => r.n === n)).filter(Boolean)))
  }, [saved])

  // Moment suggéré : un le matin, un le midi, un le soir, puis « en plus »
  const MOMENTS = [
    { emoji: '🌅', label: 'Le matin' },
    { emoji: '☀️', label: 'Le midi' },
    { emoji: '🌙', label: 'Le soir' },
  ]
  const nbFaits = rows ? rows.filter(ex => doneNs?.has(ex.n)).length : 0
  const total = rows?.length ?? 0
  const fini = total > 0 && nbFaits === total

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Bandeau : explication + progression du jour */}
      <div style={{ padding: isMobile ? '14px 16px' : '16px 20px', borderRadius: 18, background: `${palette.accent}0d`, border: `1px solid ${palette.accent}22` }}>
        <p style={{ fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 14 : 15, color: '#2a1f14', lineHeight: 1.55, margin: 0 }}>
          {ton('L’idéal : un rituel le matin, un le midi, un le soir. Touche un rituel pour le commencer.', 'L’idéal : un rituel le matin, un le midi, un le soir. Touchez un rituel pour le commencer.')}
        </p>
        {total > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <div style={{ flex: 1, height: 8, borderRadius: 100, background: 'rgba(60,45,30,0.08)', overflow: 'hidden' }}>
              <div style={{ width: `${(nbFaits / total) * 100}%`, height: '100%', borderRadius: 100, background: fini ? 'linear-gradient(90deg,#6fb27a,#3a8a4c)' : palette.banniere, transition: 'width .6s ease' }} />
            </div>
            <span style={{ flexShrink: 0, fontFamily: "'Jost',sans-serif", fontSize: 13, fontWeight: 700, color: fini ? '#3a7a46' : palette.accent }}>
              {fini ? ton('Tout est fait aujourd’hui 🌸', 'Tout est fait aujourd’hui 🌸') : `${nbFaits}/${total} ${ton('fait aujourd’hui', 'fait aujourd’hui')}`}
            </span>
          </div>
        )}
      </div>

      {!rows ? (
        <p style={{ textAlign: 'center', color: 'rgba(30,20,8,0.4)', fontFamily: "'Jost',sans-serif", fontSize: 14, padding: '20px 0' }}>Chargement…</p>
      ) : rows.length === 0 ? (
        <p style={{ textAlign: 'center', color: 'rgba(30,20,8,0.5)', fontFamily: "'Jost',sans-serif", fontSize: 14, padding: '20px 0' }}>{ton('Ta routine est vide pour l’instant.', 'Votre routine est vide pour l’instant.')}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((ex, i) => {
            const isDone = doneNs?.has(ex.n)
            const moment = MOMENTS[i] ?? { emoji: '✨', label: 'En plus' }
            const confirmer = aRetirer === ex.n
            return (
              <div key={ex.n} className="rf-item" style={{
                display: 'flex', alignItems: 'stretch', overflow: 'hidden', borderRadius: 16,
                background: isDone ? 'rgba(240,248,240,0.95)' : '#fff',
                border: isDone ? '1px solid rgba(70,140,80,0.3)' : '1px solid rgba(60,45,30,0.08)',
                boxShadow: '0 3px 12px rgba(60,40,30,0.07)', transition: 'transform .15s, box-shadow .15s',
              }}>
                <button onClick={() => onOpen(ex)} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'stretch', gap: 0, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}>
                  <div style={{ position: 'relative', flexShrink: 0, width: isMobile ? 92 : 120, minHeight: isMobile ? 92 : 100, background: '#eee', overflow: 'hidden' }}>
                    {ex.image_url && <img src={imageRituel(ex.image_url)} onError={surErreurImageRituel(ex.image_url)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: isDone ? 'saturate(0.45) brightness(1.05)' : 'none' }} />}
                    {isDone && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, color: '#fff', textShadow: '0 1px 6px rgba(0,0,0,0.45)' }}>✓</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0, padding: isMobile ? '10px 12px' : '12px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
                    <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: palette.accent }}>
                      {moment.emoji} {moment.label}
                    </span>
                    <span style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 19 : 21, fontWeight: 700, color: isDone ? 'rgba(42,31,20,0.6)' : '#2a1f14', lineHeight: 1.15 }}>{ex.title}</span>
                    <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 12.5, color: isDone ? '#3a7a46' : 'rgba(42,31,20,0.62)', fontWeight: isDone ? 600 : 400 }}>
                      {isDone ? 'Fait aujourd’hui' : `⏱ ${ex.dur}`}
                    </span>
                  </div>
                </button>
                {/* Retirer — avec confirmation */}
                <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', padding: '0 10px' }}>
                  {confirmer ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <button onClick={() => { onRemove?.(ex.n); setARetirer(null) }} style={{ padding: '5px 10px', borderRadius: 100, border: 'none', background: '#b5523f', color: '#fff', fontFamily: "'Jost',sans-serif", fontSize: 11.5, fontWeight: 600, cursor: 'pointer' }}>Retirer</button>
                      <button onClick={() => setARetirer(null)} style={{ padding: '5px 10px', borderRadius: 100, border: '1px solid rgba(60,45,30,0.15)', background: '#fff', color: 'rgba(42,31,20,0.7)', fontFamily: "'Jost',sans-serif", fontSize: 11.5, cursor: 'pointer' }}>Garder</button>
                    </div>
                  ) : (
                    <button onClick={() => setARetirer(ex.n)} aria-label="Retirer de ma routine" title="Retirer de ma routine" style={{
                      width: 30, height: 30, borderRadius: '50%', cursor: 'pointer', border: 'none',
                      background: 'rgba(60,45,30,0.06)', color: 'rgba(42,31,20,0.45)', fontSize: 13,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>✕</button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {(saved?.ritual_ids?.length ?? 0) >= MAX_ROUTINE ? (
        <p style={{ margin: 0, padding: '12px 16px', borderRadius: 16, textAlign: 'center', background: 'rgba(255,255,255,0.7)', border: `1px dashed ${palette.accent}55`, fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: 'rgba(42,31,20,0.72)', lineHeight: 1.5 }}>
          {ton(`Ta routine est complète (${MAX_ROUTINE} rituels maximum). Retires-en un pour en ajouter un autre.`, `Votre routine est complète (${MAX_ROUTINE} rituels maximum). Retirez-en un pour en ajouter un autre.`)}
        </p>
      ) : (
        <button onClick={onModify} style={{
          width: '100%', padding: '13px 0', borderRadius: 50, cursor: 'pointer',
          border: `1.5px dashed ${palette.accent}66`, background: 'rgba(255,255,255,0.7)',
          fontFamily: "'Jost',sans-serif", fontSize: 14, fontWeight: 600, color: palette.accent,
        }}>+ Ajouter d’autres rituels à ma routine ({saved?.ritual_ids?.length ?? 0}/{MAX_ROUTINE})</button>
      )}
      <style>{`.rf-item:hover { transform: translateY(-2px); box-shadow: 0 10px 26px rgba(60,40,30,0.14) !important; }`}</style>
    </div>
  )
}
