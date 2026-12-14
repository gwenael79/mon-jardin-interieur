// ─────────────────────────────────────────────────────────────────────────────
//  RituelsCatalogue — les 120 rituels au cœur de la page « Quel est votre besoin ? »
//
//  1. « Votre rituel du moment » : un rituel court choisi selon l'heure
//     (matin → énergie, journée → apaiser, soir → reconnexion, nuit → dormir),
//     avec « Un autre » pour en tirer un nouveau.
//  2. Filtres par besoin (colonne rituels.besoins) et par durée.
//  3. Liste des rituels ; un clic ouvre la fiche (onOpen).
//
//  Le ton suit l'univers : féerique tutoie, zen vouvoie.
// ─────────────────────────────────────────────────────────────────────────────
import { imageRituel, surErreurImageRituel } from '../utils/imageRituel'
import { useJourCourant } from '../hooks/useJourCourant'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../core/supabaseClient'
import { useUnivers } from '../hooks/useAmbiance'

export const BESOINS = [
  { id: 'dormir',      label: 'Dormir',      emoji: '🌙', color: '#5B4A92' },
  { id: 'apaiser',     label: 'Apaiser',     emoji: '🍃', color: '#3F6E52' },
  { id: 'energie',     label: 'Énergie',     emoji: '☀️', color: '#A86E14' },
  { id: 'reconnexion', label: 'Reconnexion', emoji: '🌸', color: '#A65A82' },
]

const DUREES = [
  { id: 'tout',  label: 'Toutes durées',  court: 'Toutes' },
  { id: 'court', label: '5 min et moins', court: '≤ 5 min' },
  { id: 'moyen', label: '10 à 30 min',    court: '10–30 min' },
  { id: 'long',  label: 'Plus long',      court: 'Plus long' },
]

const ZONE_LABELS = { roots: 'Racines', stem: 'Tige', leaves: 'Feuilles', flowers: 'Fleurs', breath: 'Souffle' }
const ZONE_COLORS = { roots: '#c8894a', stem: '#5aaf78', leaves: '#4a9e5c', flowers: '#d4779a', breath: '#6a9ed4' }

// Durée en minutes (approximation) — « 15–20 min » → 15, « 1–2h » → 60,
// « Journée », « Variable »… → 999 (rituels à prévoir, hors pratique immédiate)
export function dureeMinutes(dur = '') {
  const d = String(dur).toLowerCase()
  const num = parseFloat((d.match(/\d+(?:[.,]\d+)?/) || ['0'])[0].replace(',', '.'))
  if (!num) return 999
  if (/jour/.test(d)) return 999
  if (/h\b|h$|\dh/.test(d) && !/min/.test(d)) return num * 60
  return num
}
function trancheDuree(dur) {
  const m = dureeMinutes(dur)
  if (m <= 5) return 'court'
  if (m <= 30) return 'moyen'
  return 'long'
}

function besoinDuMoment(date = new Date()) {
  const h = date.getHours()
  if (h >= 5 && h < 11)  return 'energie'
  if (h >= 11 && h < 17) return 'apaiser'
  if (h >= 17 && h < 21) return 'reconnexion'
  return 'dormir'
}

const PAGE = 12

export default function RituelsCatalogue({ isMobile, onOpen, userId, onOpenRoutine, refreshKey = 0 }) {
  const { zen, palette, ton } = useUnivers()
  const [rituels, setRituels] = useState([])
  const [loading, setLoading] = useState(true)
  const [besoin,  setBesoin]  = useState(null)      // null = tous
  const [duree,   setDuree]   = useState('tout')
  const [visibles, setVisibles] = useState(PAGE)
  const [tirage,  setTirage]  = useState(0)
  const [routine, setRoutine] = useState(null)       // n des rituels gardés (user_ritual_selections)
  const [faits,   setFaits]   = useState(new Set())  // n des rituels faits aujourd'hui
  const jour = useJourCourant()                     // change à minuit / au retour sur l'appli

  // ── Routine personnelle + rituels déjà faits aujourd'hui ──
  useEffect(() => {
    if (!userId) { setRoutine([]); return }
    let actif = true
    const debutJour = new Date(); debutJour.setHours(0, 0, 0, 0)
    Promise.all([
      supabase.from('user_ritual_selections').select('ritual_ids').eq('user_id', userId).maybeSingle(),
      supabase.from('rituals').select('ritual_id').eq('user_id', userId).gte('completed_at', debutJour.toISOString()),
    ]).then(([sel, done]) => {
      if (!actif) return
      // En cas d'erreur de lecture, on garde la routine déjà affichée au lieu de la faire disparaître
      if (sel.error) { console.warn('[routine] lecture impossible', sel.error); setRoutine(prev => prev ?? []); }
      // ritual_ids peut contenir des nombres ou des chaînes selon l'origine : on normalise en nombres
      else setRoutine((sel.data?.ritual_ids ?? []).map(Number).filter(n => !Number.isNaN(n)))
      setFaits(new Set((done.data || []).map(x => Number(x.ritual_id)).filter(n => !Number.isNaN(n))))
    })
    return () => { actif = false }
  }, [userId, refreshKey, jour])

  useEffect(() => {
    let actif = true
    supabase.from('rituels').select('*').order('n').then(({ data }) => {
      if (!actif) return
      setRituels(data || [])
      setLoading(false)
    })
    return () => { actif = false }
  }, [])

  // ── Rituel du moment : court, du besoin de l'heure, stable dans la journée ──
  const besoinHeure = besoinDuMoment()
  const duMoment = useMemo(() => {
    const candidats = rituels.filter(r => (r.besoins || []).includes(besoinHeure) && dureeMinutes(r.dur) <= 5)
    const pool = candidats.length ? candidats : rituels.filter(r => dureeMinutes(r.dur) <= 5)
    if (!pool.length) return null
    const numJour = Number(jour.replace(/-/g, ''))   // jour local (pas UTC)
    // + tirage : « Un autre » passe toujours au rituel suivant (un pas de 7
    // retombait sur le même quand la sélection comptait 7 rituels)
    return pool[(numJour + tirage) % pool.length]
  }, [rituels, besoinHeure, tirage, jour])

  // ── Liste filtrée ──
  const liste = useMemo(() => {
    return rituels
      .filter(r => !besoin || (r.besoins || []).includes(besoin))
      .filter(r => duree === 'tout' || trancheDuree(r.dur) === duree)
      // besoin principal d'abord, puis du plus court au plus long
      .sort((a, b) => {
        if (besoin) {
          const pa = (a.besoins || [])[0] === besoin ? 0 : 1
          const pb = (b.besoins || [])[0] === besoin ? 0 : 1
          if (pa !== pb) return pa - pb
        }
        return dureeMinutes(a.dur) - dureeMinutes(b.dur)
      })
  }, [rituels, besoin, duree])

  useEffect(() => { setVisibles(PAGE) }, [besoin, duree])

  const besoinInfo = id => BESOINS.find(b => b.id === id)
  const libelleMoment = {
    energie:     ton('pour bien démarrer ta journée', 'pour bien démarrer votre journée'),
    apaiser:     ton('pour souffler un instant', 'pour souffler un instant'),
    reconnexion: ton('pour revenir à toi ce soir', 'pour revenir à vous ce soir'),
    dormir:      ton('pour préparer ta nuit', 'pour préparer votre nuit'),
  }[besoinHeure]

  const libelle = {
    fontFamily: "'Jost',sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: '.13em',
    textTransform: 'uppercase', color: 'rgba(42,31,20,0.55)', marginBottom: 8,
  }
  // Pastille de besoin : teintée de sa couleur, pleine quand elle est choisie
  const pastille = (actif, couleur) => ({
    flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 6,
    padding: isMobile ? '7px 12px' : '9px 18px', borderRadius: 100, cursor: 'pointer',
    fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 13 : 14.5, fontWeight: 600, whiteSpace: 'nowrap',
    border: `1.5px solid ${actif ? couleur : couleur + '33'}`,
    background: actif ? couleur : couleur + '12',
    color: actif ? '#fff' : couleur,
    boxShadow: actif ? `0 4px 14px ${couleur}45` : 'none',
    transition: 'all .15s',
  })

  // Tant que les rituels ET la routine ne sont pas chargés, on réserve la place de la page :
  // sinon la suite (« Aller plus loin », rituels audio) s'affichait en haut puis glissait vers le bas.
  if (loading || routine === null) {
    const bloc = (h, extra = {}) => (
      <div style={{ height: h, borderRadius: 22, background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.6)', animation: 'rcAttente 1.4s ease-in-out infinite', ...extra }}/>
    )
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 16 : 20, minHeight: isMobile ? 1500 : 1300 }} aria-busy="true">
        <style>{`@keyframes rcAttente { 0%,100% { opacity:.55 } 50% { opacity:1 } }`}</style>
        {bloc(isMobile ? 150 : 170)}
        {bloc(isMobile ? 230 : 210, { animationDelay: '.15s' })}
        {bloc(isMobile ? 150 : 130, { animationDelay: '.3s' })}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: isMobile ? 10 : 14 }}>
          {Array.from({ length: 6 }, (_, i) => <div key={i}>{bloc(isMobile ? 190 : 230, { animationDelay: `${0.1 * i}s` })}</div>)}
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 16 : 20, animation: 'nm_fadeUp .5s ease both' }}>

      {/* ── 0. Routine personnelle (ou invitation à la créer) ── */}
      {routine && routine.length > 0 && (() => {
        const items = routine.map(n => rituels.find(x => x.n === n)).filter(Boolean)
        const nbFaits = items.filter(x => faits.has(x.n)).length
        const total = items.length
        const fini = total > 0 && nbFaits === total
        const suivant = items.find(x => !faits.has(x.n))
        const message = fini
          ? ton('Tout est fait pour aujourd’hui. Ta fleur te remercie 🌸', 'Tout est fait pour aujourd’hui. Votre fleur vous remercie 🌸')
          : nbFaits === 0
            ? ton(`${total} rituel${total > 1 ? 's' : ''} t’attend${total > 1 ? 'ent' : ''} aujourd’hui`, `${total} rituel${total > 1 ? 's' : ''} vous attend${total > 1 ? 'ent' : ''} aujourd’hui`)
            : ton(`Plus que ${total - nbFaits} pour aujourd’hui, continue\u00a0!`, `Plus que ${total - nbFaits} pour aujourd’hui, continuez\u00a0!`)
        return (
          <div style={{
            borderRadius: 22, padding: isMobile ? '16px 0 16px 14px' : '20px 22px',
            background: 'rgba(255,255,255,0.6)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.85)', boxShadow: '0 6px 22px rgba(60,40,30,0.08)',
          }}>
            {/* En-tête : titre, progression, modifier */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingRight: isMobile ? 14 : 0 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 24 : 28, fontWeight: 600, color: '#2A1F18', lineHeight: 1.1 }}>
                  {ton('Tes rituels du jour', 'Vos rituels du jour')}
                </div>
                <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: fini ? '#3a7a46' : 'rgba(42,31,20,0.72)', marginTop: 4, fontWeight: fini ? 600 : 400 }}>{message}</div>
              </div>
              <button onClick={() => onOpenRoutine?.()} style={{
                flexShrink: 0, padding: '7px 14px', borderRadius: 100, cursor: 'pointer',
                background: 'rgba(255,255,255,0.8)', border: `1px solid ${palette.accent}40`, color: palette.accent,
                fontFamily: "'Jost',sans-serif", fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap',
              }}>✎ Modifier</button>
            </div>

            {/* Barre de progression */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0 14px', paddingRight: isMobile ? 14 : 0 }}>
              <div style={{ flex: 1, height: 8, borderRadius: 100, background: 'rgba(60,45,30,0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${total ? (nbFaits / total) * 100 : 0}%`, height: '100%', borderRadius: 100, background: fini ? 'linear-gradient(90deg,#6fb27a,#3a8a4c)' : palette.banniere, transition: 'width .6s ease' }} />
              </div>
              <span style={{ flexShrink: 0, fontFamily: "'Jost',sans-serif", fontSize: 13, fontWeight: 700, color: fini ? '#3a7a46' : palette.accent }}>{nbFaits}/{total}</span>
            </div>

            {/* Cartes — défilement horizontal sur mobile */}
            <div style={{
              display: isMobile ? 'flex' : 'grid', gap: isMobile ? 10 : 12,
              gridTemplateColumns: isMobile ? undefined : `repeat(${Math.min(Math.max(total, 3), 4)}, 1fr)`,
              overflowX: isMobile ? 'auto' : 'visible', scrollbarWidth: 'none', paddingRight: isMobile ? 14 : 0, paddingBottom: 2,
            }}>
              {items.map(x => {
                const fait = faits.has(x.n)
                const estSuivant = suivant?.n === x.n
                return (
                  <button key={x.n} onClick={() => onOpen?.(x)} className="rc-item" style={{
                    flex: isMobile ? '0 0 150px' : undefined, display: 'flex', flexDirection: 'column', textAlign: 'left', cursor: 'pointer',
                    padding: 0, overflow: 'hidden', borderRadius: 16, background: '#fff',
                    border: estSuivant ? `2px solid ${palette.accent}` : '1px solid rgba(255,255,255,0.95)',
                    boxShadow: estSuivant ? `0 8px 22px ${palette.accent}33` : '0 3px 12px rgba(60,40,30,0.08)',
                    transition: 'transform .18s, box-shadow .18s',
                  }}>
                    <div style={{ position: 'relative', width: '100%', aspectRatio: '4 / 3', background: '#eee', overflow: 'hidden' }}>
                      {x.image_url && <img src={imageRituel(x.image_url)} onError={surErreurImageRituel(x.image_url)} alt="" loading="lazy" className="rc-img" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: fait ? 'saturate(0.45) brightness(1.05)' : 'none', transition: 'transform .4s ease' }} />}
                      {fait && (
                        <span style={{ position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: '50%', background: '#3a8a4c', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}>✓</span>
                      )}
                      {estSuivant && (
                        <span style={{ position: 'absolute', left: 8, top: 8, padding: '3px 10px', borderRadius: 100, background: palette.accent, color: '#fff', fontFamily: "'Jost',sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: '.04em', boxShadow: '0 2px 8px rgba(0,0,0,0.18)' }}>
                          {ton('À faire', 'À faire')}
                        </span>
                      )}
                    </div>
                    <div style={{ padding: '9px 11px 11px' }}>
                      <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 16.5 : 18, fontWeight: 700, color: fait ? 'rgba(42,31,20,0.55)' : '#2a1f14', lineHeight: 1.15 }}>{x.title}</div>
                      <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 12, marginTop: 4, color: fait ? '#3a7a46' : 'rgba(42,31,20,0.62)', fontWeight: fait ? 600 : 400 }}>
                        {fait ? 'Fait aujourd’hui' : `⏱ ${x.dur}`}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })()}
      {routine && routine.length === 0 && (
        <button onClick={() => onOpenRoutine?.()} className="rc-item" style={{
          display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', cursor: 'pointer',
          padding: isMobile ? '14px 16px' : '16px 20px', borderRadius: 18,
          background: 'rgba(255,255,255,0.72)', border: `1.5px dashed ${palette.accent}66`,
          transition: 'transform .18s, box-shadow .18s',
        }}>
          <span style={{ flexShrink: 0, width: 44, height: 44, borderRadius: '50%', background: `${palette.accent}18`, color: palette.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>✦</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 19 : 21, fontWeight: 700, color: '#2a1f14', lineHeight: 1.2 }}>
              {ton('Tu ne sais pas par où commencer ?', 'Vous ne savez pas par où commencer ?')}
            </span>
            <span style={{ display: 'block', fontFamily: "'Jost',sans-serif", fontSize: 13.5, color: 'rgba(42,31,20,0.72)', marginTop: 2 }}>
              {ton('Crée ta routine en 1 minute : quelques rituels choisis pour toi, à retrouver chaque jour.', 'Créez votre routine en 1 minute : quelques rituels choisis pour vous, à retrouver chaque jour.')}
            </span>
          </span>
          <span style={{ flexShrink: 0, fontSize: 22, color: palette.accent }}>›</span>
        </button>
      )}

      {/* ── 1. Rituel du moment ── */}
      {duMoment && (
        <div style={{
          position: 'relative', overflow: 'hidden', borderRadius: 22,
          background: palette.banniere, color: '#fff',
          boxShadow: `0 10px 30px ${palette.banniereOmbre}`,
          padding: isMobile ? '18px 18px 16px' : '24px 28px',
          display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'stretch' : 'center', gap: isMobile ? 14 : 24,
        }}>
          <div style={{ position: 'absolute', right: -40, top: -40, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.22), transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flex: 1, minWidth: 0 }}>
            <div style={{ flexShrink: 0, width: isMobile ? 72 : 104, height: isMobile ? 72 : 104, borderRadius: 18, overflow: 'hidden', background: 'rgba(255,255,255,0.22)', border: '2px solid rgba(255,255,255,0.55)', boxShadow: '0 6px 18px rgba(0,0,0,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: isMobile ? 28 : 34 }}>
              {duMoment.image_url
                ? <img key={duMoment.n} src={imageRituel(duMoment.image_url)} onError={surErreurImageRituel(duMoment.image_url)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                : (duMoment.icon || besoinInfo(besoinHeure)?.emoji)}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', opacity: 0.9 }}>
                {ton('Ton rituel du moment', 'Votre rituel du moment')} · {libelleMoment}
              </div>
              <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 25 : 30, fontWeight: 600, fontStyle: 'italic', lineHeight: 1.15, margin: '4px 0 4px' }}>
                {duMoment.title}
              </div>
              {duMoment.objective && (
                <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 14, lineHeight: 1.45, opacity: 0.95, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {zen ? vouvoyer(duMoment.objective) : duMoment.objective}
                </div>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: isMobile ? 'row' : 'column', gap: 8, flexShrink: 0, alignItems: 'stretch' }}>
            <button onClick={() => onOpen?.(duMoment)} style={{
              flex: isMobile ? 1 : 'none', padding: '13px 26px', borderRadius: 100, border: 'none', cursor: 'pointer',
              background: '#fff', color: palette.accent, fontFamily: "'Jost',sans-serif", fontSize: 16, fontWeight: 700,
              boxShadow: '0 4px 14px rgba(0,0,0,0.12)', whiteSpace: 'nowrap',
            }}>Commencer · {duMoment.dur}</button>
            <button onClick={() => setTirage(t => t + 1)} style={{
              padding: '10px 18px', borderRadius: 100, cursor: 'pointer',
              background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.5)', color: '#fff',
              fontFamily: "'Jost',sans-serif", fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap',
            }}>↻ Un autre</button>
          </div>
        </div>
      )}

      {/* ── 2. Filtres ── */}
      <div style={{
        borderRadius: 20, padding: isMobile ? '14px 14px 12px' : '18px 20px 16px',
        background: 'rgba(255,255,255,0.55)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        border: '1px solid rgba(255,255,255,0.8)', boxShadow: '0 4px 18px rgba(60,40,30,0.06)',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 22 : 26, fontWeight: 600, color: '#2A1F18', lineHeight: 1.1 }}>
            {ton('Explore les', 'Explorez les')} <em style={{ color: palette.titreEm }}>{rituels.length} rituels</em>
          </div>
          <div style={{ flexShrink: 0, fontFamily: "'Jost',sans-serif", fontSize: 13, fontWeight: 600, color: palette.accent, padding: '4px 12px', borderRadius: 100, background: `${palette.accent}14` }}>
            {liste.length} affiché{liste.length > 1 ? 's' : ''}
          </div>
        </div>

        {/* Besoin */}
        <div style={libelle}>{ton('Ton besoin', 'Votre besoin')}</div>
        <div style={{ display: 'flex', gap: isMobile ? 6 : 8, flexWrap: 'wrap' }}>
          <button onClick={() => setBesoin(null)} style={pastille(!besoin, palette.accent)}>✦ Tous</button>
          {BESOINS.map(b => (
            <button key={b.id} onClick={() => setBesoin(besoin === b.id ? null : b.id)} style={pastille(besoin === b.id, b.color)}>
              <span style={{ fontSize: 15 }}>{b.emoji}</span> {b.label}
            </button>
          ))}
        </div>

        {/* Durée — sélecteur segmenté */}
        <div style={{ ...libelle, marginTop: 14 }}>{ton('Ton temps disponible', 'Votre temps disponible')}</div>
        <div style={{ display: 'flex', padding: 4, borderRadius: 100, background: 'rgba(60,45,30,0.07)' }}>
          {DUREES.map(d => {
            const actif = duree === d.id
            return (
              <button key={d.id} onClick={() => setDuree(d.id)} style={{
                flex: 1, minWidth: 0, padding: isMobile ? '7px 4px' : '8px 14px', borderRadius: 100, border: 'none', cursor: 'pointer',
                fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 12.5 : 13.5, fontWeight: actif ? 700 : 500, whiteSpace: 'nowrap',
                background: actif ? '#fff' : 'transparent', color: actif ? '#2a1f14' : 'rgba(42,31,20,0.62)',
                boxShadow: actif ? '0 2px 8px rgba(60,40,30,0.14)' : 'none', transition: 'all .15s',
              }}>{isMobile ? d.court : d.label}</button>
            )
          })}
        </div>
        {duree === 'long' && (
          <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 12.5, color: 'rgba(30,20,8,0.6)', marginTop: 8, fontStyle: 'italic' }}>
            {ton('Des rituels à prévoir dans ta semaine.', 'Des rituels à prévoir dans votre semaine.')}
          </div>
        )}
      </div>

      {/* ── 3. Liste ── */}
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(3, 1fr)', gap: isMobile ? 10 : 14 }}>
          {liste.slice(0, visibles).map(r => {
            const b = besoinInfo((r.besoins || [])[0])
            const zc = ZONE_COLORS[r.zone] || '#999'
            // Féerique : sous-titre (impératif au tutoiement). Zen : objectif (à l'infinitif),
            // qui passe proprement au vouvoiement — « Dépose ta journée » ne se convertit pas.
            const sousTitre = zen ? vouvoyer(r.objective || r.subtitle || '') : (r.subtitle || r.objective || '')
            return (
              <button key={r.n} onClick={() => onOpen?.(r)} className="rc-item" style={{
                display: 'flex', flexDirection: 'column', textAlign: 'left', cursor: 'pointer', padding: 0, overflow: 'hidden',
                borderRadius: 18, background: 'rgba(255,255,255,0.9)', border: '1px solid rgba(255,255,255,0.95)',
                boxShadow: '0 4px 16px rgba(60,40,30,0.08)', transition: 'transform .18s, box-shadow .18s',
              }}>
                {/* Illustration */}
                <div style={{ position: 'relative', width: '100%', aspectRatio: '4 / 3', background: `${zc}22`, overflow: 'hidden' }}>
                  {r.image_url
                    ? <img src={imageRituel(r.image_url)} onError={surErreurImageRituel(r.image_url)} alt="" loading="lazy" className="rc-img" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform .4s ease' }} />
                    : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>{r.icon || '🌿'}</div>}
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(20,12,6,0.35), transparent 45%)' }} />
                  {/* Durée */}
                  <span style={{
                    position: 'absolute', top: 8, right: 8, padding: '3px 9px', borderRadius: 100,
                    background: 'rgba(255,255,255,0.92)', color: '#2a1f14',
                    fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 11 : 12, fontWeight: 700, boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                  }}>⏱ {r.dur}</span>
                </div>
                {/* Texte */}
                <div style={{ padding: isMobile ? '10px 11px 12px' : '12px 14px 14px', display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: zc, background: `${zc}18`, padding: '2px 8px', borderRadius: 100 }}>
                      {ZONE_LABELS[r.zone] || r.zone}
                    </span>
                    {b && !besoin && !isMobile && (
                      <span style={{ fontFamily: "'Jost',sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: b.color, background: `${b.color}14`, padding: '2px 8px', borderRadius: 100 }}>
                        {b.label}
                      </span>
                    )}
                  </div>
                  <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 17 : 19, fontWeight: 700, color: '#2a1f14', lineHeight: 1.15 }}>{r.title}</div>
                  {sousTitre && (
                    <div style={{ fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 12 : 13, color: 'rgba(42,31,20,0.72)', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {sousTitre}
                    </div>
                  )}
                </div>
              </button>
            )
          })}
        </div>
        {visibles < liste.length && (
          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <button onClick={() => setVisibles(v => v + PAGE)} style={{
              padding: '10px 24px', borderRadius: 100, cursor: 'pointer', border: `1px solid ${palette.accent}55`,
              background: 'rgba(255,255,255,0.7)', color: palette.accent, fontFamily: "'Jost',sans-serif", fontSize: 14, fontWeight: 600,
            }}>{ton('Voir plus de rituels', 'Voir plus de rituels')} ({liste.length - visibles})</button>
          </div>
        )}
      </div>
      <style>{`.rc-item:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(60,40,30,0.16) !important; } .rc-item:hover .rc-img { transform: scale(1.05); }`}</style>
    </div>
  )
}

// Les objectifs en base sont écrits au tutoiement : passage simple au vouvoiement
// pour l'univers zen (formes courantes ; la fiche complète garde son texte).
// Verbes irréguliers fréquents à la 2e personne : forme « tu » → forme « vous »
const IRREGULIERS = {
  es: 'êtes', as: 'avez', fais: 'faites', dis: 'dites', vas: 'allez', peux: 'pouvez', veux: 'voulez',
  dois: 'devez', sais: 'savez', prends: 'prenez', apprends: 'apprenez', comprends: 'comprenez',
  reprends: 'reprenez', viens: 'venez', reviens: 'revenez', deviens: 'devenez', tiens: 'tenez',
  sens: 'sentez', ressens: 'ressentez', pars: 'partez', sors: 'sortez', dors: 'dormez', mets: 'mettez',
  permets: 'permettez', vois: 'voyez', bois: 'buvez', crois: 'croyez', lis: 'lisez', écris: 'écrivez',
  vis: 'vivez', ouvres: 'ouvrez', offres: 'offrez', accueilles: 'accueillez', recueilles: 'recueillez',
  choisis: 'choisissez', réussis: 'réussissez', grandis: 'grandissez', remplis: 'remplissez',
  ralentis: 'ralentissez', finis: 'finissez', nourris: 'nourrissez', fleuris: 'fleurissez', t: 'vous',
}
// Conjugue le verbe qui suit « vous » (ou « vous vous ») : respires → respirez, attends → attendez…
function conjuguerApresVous(texte) {
  return texte.replace(/\b([Vv]ous)( vous| le| la| les| en| y| lui| leur)? ([a-zàâçéèêëîïôûùüÿœ]+)/g, (m, v, refl, mot) => {
    let f = IRREGULIERS[mot]
    if (!f) {
      if (/[^e]es$/.test(mot) && mot.length > 3) f = mot.slice(0, -2) + 'ez'
      else if (/ds$/.test(mot)) f = mot.slice(0, -1) + 'ez'
      else f = mot
    }
    return `${v}${refl || ''} ${f}`
  })
}
// Impératifs fréquents en début de phrase : « Continue… » → « Continuez… »
const IMPERATIFS = {
  Continue: 'Continuez', Prends: 'Prenez', Respire: 'Respirez', Offre: 'Offrez', Accueille: 'Accueillez',
  Laisse: 'Laissez', Ose: 'Osez', Pose: 'Posez', Observe: 'Observez', Écoute: 'Écoutez', Ferme: 'Fermez',
  Imagine: 'Imaginez', Souviens: 'Souvenez', Garde: 'Gardez', Avance: 'Avancez', Savoure: 'Savourez',
  Reviens: 'Revenez', Fais: 'Faites', Sois: 'Soyez', Choisis: 'Choisissez', Ralentis: 'Ralentissez', Remarque: 'Remarquez',
}
const IMPERATIFS_RE = new RegExp(`(^|[.!?:…]\\s+|«\\s*)(${Object.keys(IMPERATIFS).join('|')})\\b`, 'g')
export function vouvoyer(t = '') {
  const pronoms = t
    .replace(/\bt'/g, "vous ").replace(/\bT'/g, 'Vous ')
    .replace(/\bte\b/g, 'vous').replace(/\btoi\b/g, 'vous').replace(/\btu\b/g, 'vous').replace(/\bTu\b/g, 'Vous')
    .replace(/\bton\b/g, 'votre').replace(/\bta\b/g, 'votre').replace(/\btes\b/g, 'vos')
    .replace(/\bTe\b/g, 'Vous').replace(/\bTon\b/g, 'Votre').replace(/\bTa\b/g, 'Votre').replace(/\bTes\b/g, 'Vos')
  return conjuguerApresVous(pronoms).replace(IMPERATIFS_RE, (m, debut, verbe) => debut + IMPERATIFS[verbe])
}
