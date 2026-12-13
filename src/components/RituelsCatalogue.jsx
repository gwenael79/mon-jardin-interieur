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
  { id: 'tout',  label: 'Toutes durées' },
  { id: 'court', label: '5 min et moins' },
  { id: 'moyen', label: '10 à 30 min' },
  { id: 'long',  label: 'Plus long' },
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

export default function RituelsCatalogue({ isMobile, onOpen }) {
  const { zen, palette, ton } = useUnivers()
  const [rituels, setRituels] = useState([])
  const [loading, setLoading] = useState(true)
  const [besoin,  setBesoin]  = useState(null)      // null = tous
  const [duree,   setDuree]   = useState('tout')
  const [visibles, setVisibles] = useState(PAGE)
  const [tirage,  setTirage]  = useState(0)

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
    const jour = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))
    // + tirage : « Un autre » passe toujours au rituel suivant (un pas de 7
    // retombait sur le même quand la sélection comptait 7 rituels)
    return pool[(jour + tirage) % pool.length]
  }, [rituels, besoinHeure, tirage])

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

  const chip = (actif, couleur) => ({
    flexShrink: 0, padding: isMobile ? '8px 14px' : '9px 16px', borderRadius: 100, cursor: 'pointer',
    fontFamily: "'Jost',sans-serif", fontSize: isMobile ? 13.5 : 14, fontWeight: 600,
    border: actif ? `1.5px solid ${couleur}` : '1px solid rgba(60,45,30,0.16)',
    background: actif ? couleur : 'rgba(255,255,255,0.72)',
    color: actif ? '#fff' : '#2a1f14',
    boxShadow: actif ? `0 4px 14px ${couleur}40` : 'none',
    transition: 'all .15s',
    whiteSpace: 'nowrap',
  })

  if (loading) {
    return <p style={{ textAlign: 'center', fontFamily: "'Jost',sans-serif", fontSize: 14, color: 'rgba(30,20,8,0.5)', padding: '30px 0' }}>Chargement des rituels…</p>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 16 : 20, animation: 'nm_fadeUp .5s ease both' }}>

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
            <div style={{ flexShrink: 0, width: isMobile ? 58 : 72, height: isMobile ? 58 : 72, borderRadius: '50%', background: 'rgba(255,255,255,0.22)', border: '1px solid rgba(255,255,255,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: isMobile ? 28 : 34 }}>
              {duMoment.icon || besoinInfo(besoinHeure)?.emoji}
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
      <div>
        <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: isMobile ? 22 : 26, fontWeight: 600, color: '#2A1F18', margin: '2px 0 10px' }}>
          {ton('Explore les', 'Explorez les')} <em style={{ color: palette.titreEm }}>{rituels.length} rituels</em>
        </div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, flexWrap: isMobile ? 'nowrap' : 'wrap' }}>
          <button onClick={() => setBesoin(null)} style={chip(!besoin, palette.accent)}>Tous</button>
          {BESOINS.map(b => (
            <button key={b.id} onClick={() => setBesoin(besoin === b.id ? null : b.id)} style={chip(besoin === b.id, b.color)}>
              {b.emoji} {b.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingTop: 8, flexWrap: isMobile ? 'nowrap' : 'wrap' }}>
          {DUREES.map(d => (
            <button key={d.id} onClick={() => setDuree(d.id)} style={{ ...chip(duree === d.id, '#4a3f36'), fontSize: 13, padding: isMobile ? '6px 12px' : '7px 14px' }}>
              ⏱ {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── 3. Liste ── */}
      <div>
        <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 13, color: 'rgba(30,20,8,0.6)', marginBottom: 10 }}>
          {liste.length} rituel{liste.length > 1 ? 's' : ''}
          {duree === 'long' && ` · ${ton('à prévoir dans ta semaine', 'à prévoir dans votre semaine')}`}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: isMobile ? 10 : 12 }}>
          {liste.slice(0, visibles).map(r => {
            const b = besoinInfo((r.besoins || [])[0])
            const zc = ZONE_COLORS[r.zone] || '#999'
            return (
              <button key={r.n} onClick={() => onOpen?.(r)} className="rc-item" style={{
                display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', cursor: 'pointer',
                padding: isMobile ? '12px 14px' : '14px 16px', borderRadius: 16,
                background: 'rgba(255,255,255,0.82)', border: '1px solid rgba(255,255,255,0.95)',
                boxShadow: '0 3px 12px rgba(60,40,30,0.07)', transition: 'transform .15s, box-shadow .15s',
              }}>
                <div style={{ flexShrink: 0, width: 46, height: 46, borderRadius: '50%', background: `${zc}1f`, border: `1px solid ${zc}45`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>
                  {r.icon || '🌿'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 19, fontWeight: 600, color: '#2a1f14', lineHeight: 1.2 }}>{r.title}</div>
                  <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 12.5, color: 'rgba(30,20,8,0.62)', marginTop: 3, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span>⏱ {r.dur}</span>
                    <span style={{ color: zc, fontWeight: 600 }}>· {ZONE_LABELS[r.zone] || r.zone}</span>
                    {b && !besoin && <span>· {b.emoji} {b.label}</span>}
                  </div>
                </div>
                <span style={{ flexShrink: 0, fontSize: 20, color: 'rgba(30,20,8,0.3)' }}>›</span>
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
      <style>{`.rc-item:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(60,40,30,0.12) !important; }`}</style>
    </div>
  )
}

// Les objectifs en base sont écrits au tutoiement : passage simple au vouvoiement
// pour l'univers zen (formes courantes ; la fiche complète garde son texte).
function vouvoyer(t = '') {
  return t
    .replace(/\bt'/g, "vous ").replace(/\bT'/g, 'Vous ')
    .replace(/\bte\b/g, 'vous').replace(/\btoi\b/g, 'vous').replace(/\btu\b/g, 'vous')
    .replace(/\bton\b/g, 'votre').replace(/\bta\b/g, 'votre').replace(/\btes\b/g, 'vos')
    .replace(/\bTe\b/g, 'Vous').replace(/\bTon\b/g, 'Votre').replace(/\bTa\b/g, 'Votre').replace(/\bTes\b/g, 'Vos')
}
