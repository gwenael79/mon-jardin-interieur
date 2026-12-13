// FleurPeinte — la fleur en images peintes (public/fleurs/), selon la variété et la vitalité.
// 6 stades : 3 images communes (graine, pousse, tige) puis 3 images par variété
// (bouton, éclosion, épanouie). Fondu d'un stade à l'autre, lumière qui suit l'heure,
// particules de lumière, scintillement quand un rituel fait grandir la fleur.
// Tant que l'image d'un stade manque, on affiche `children` (la fleur dessinée).
import { useEffect, useState } from 'react'

export const VARIETES = [
  { id: 'cosmos',     label: 'Cosmos rose', emoji: '🌸' },
  { id: 'marguerite', label: 'Marguerite',  emoji: '🌼' },
  { id: 'tulipe',     label: 'Tulipe',      emoji: '🌷' },
  { id: 'coquelicot', label: 'Coquelicot',  emoji: '🌺' },
  { id: 'lavande',    label: 'Lavande',     emoji: '💜' },
  { id: 'iris',       label: 'Iris',        emoji: '⚜️' },
]
export const VARIETE_DEFAUT = 'cosmos'

// Mêmes seuils que la fleur dessinée (PlantSVG)
export function stadeFleur(health) {
  const r = Math.max(0, Math.min(100, health ?? 5)) / 100
  return r < 0.08 ? 1 : r < 0.25 ? 2 : r < 0.45 ? 3 : r < 0.65 ? 4 : r < 0.85 ? 5 : 6
}
const NOMS_STADES = { 1: 'commun-1-graine', 2: 'commun-2-pousse', 3: 'commun-3-tige', 4: '4-bouton', 5: '5-eclosion', 6: '6-epanouie' }
export function imageFleur(variete, stade) {
  const v = VARIETES.some(x => x.id === variete) ? variete : VARIETE_DEFAUT
  return stade <= 3 ? `/fleurs/${NOMS_STADES[stade]}.png` : `/fleurs/${v}-${NOMS_STADES[stade]}.png`
}

// Cache : une image absente n'est testée qu'une fois par session
const disponibles = {}
export function useImageDisponible(src) {
  const [ok, setOk] = useState(disponibles[src] ?? null)
  useEffect(() => {
    if (disponibles[src] != null) { setOk(disponibles[src]); return }
    let actif = true
    const img = new Image()
    img.onload  = () => { disponibles[src] = true;  if (actif) setOk(true) }
    img.onerror = () => { disponibles[src] = false; if (actif) setOk(false) }
    img.src = src
    return () => { actif = false }
  }, [src])
  return ok
}

// Voile de lumière selon l'heure (sur l'image, sans la dénaturer)
function voileHeure() {
  const h = new Date().getHours() + new Date().getMinutes() / 60
  if (h >= 21.5 || h < 6)  return { bg: 'linear-gradient(180deg, rgba(30,36,90,0.55), rgba(20,24,60,0.35))', blend: 'multiply' }
  if (h < 8.5)             return { bg: 'linear-gradient(180deg, rgba(255,190,140,0.28), rgba(255,230,200,0.05))', blend: 'soft-light' }
  if (h >= 18.5)           return { bg: 'linear-gradient(180deg, rgba(240,140,150,0.30), rgba(255,200,150,0.10))', blend: 'soft-light' }
  return null
}

const PARTICULES = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 61) % 100, top: 20 + ((i * 37) % 60), taille: 2 + (i % 3), duree: 7 + (i % 5) * 1.6, delai: (i % 7) * 0.9,
}))

export default function FleurPeinte({ health, variete, children }) {
  const stade = stadeFleur(health)
  const src = imageFleur(variete, stade)
  const dispo = useImageDisponible(src)

  // Fondu : on garde l'image précédente le temps que la nouvelle apparaisse
  const [affichee, setAffichee] = useState(null)
  const [precedente, setPrecedente] = useState(null)
  useEffect(() => {
    if (dispo !== true || src === affichee) return
    setPrecedente(affichee); setAffichee(src)
    const t = setTimeout(() => setPrecedente(null), 1600)
    return () => clearTimeout(t)
  }, [dispo, src]) // eslint-disable-line react-hooks/exhaustive-deps

  // Scintillement quand un rituel fait grandir la fleur
  const [eclat, setEclat] = useState(0)
  useEffect(() => {
    const f = () => setEclat(k => k + 1)
    window.addEventListener('plantCelebrate', f)
    return () => window.removeEventListener('plantCelebrate', f)
  }, [])

  if (dispo === false && !affichee) return children
  if (!affichee) return <div style={{ position: 'absolute', inset: 0, background: '#e9e2d6' }}/>

  const voile = voileHeure()
  const calque = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 62%', display: 'block' }

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <style>{`
        @keyframes fp_respire { 0%,100% { transform: scale(1.02) } 50% { transform: scale(1.055) } }
        @keyframes fp_entree  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fp_monte   { 0% { transform: translateY(0); opacity: 0 } 20% { opacity: .9 } 100% { transform: translateY(-90px); opacity: 0 } }
        @keyframes fp_eclat   { 0% { opacity: 0; transform: scale(.6) } 30% { opacity: 1 } 100% { opacity: 0; transform: scale(1.5) } }
      `}</style>
      <div style={{ position: 'absolute', inset: 0, animation: 'fp_respire 14s ease-in-out infinite', transformOrigin: 'center 70%' }}>
        {precedente && <img src={precedente} alt="" style={calque}/>}
        <img key={affichee} src={affichee} alt="Ma fleur" style={{ ...calque, animation: precedente ? 'fp_entree 1.5s ease both' : 'none' }}/>
      </div>
      {voile && <div style={{ position: 'absolute', inset: 0, background: voile.bg, mixBlendMode: voile.blend, pointerEvents: 'none' }}/>}
      {/* Particules de lumière */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {PARTICULES.map((p, i) => (
          <span key={i} style={{
            position: 'absolute', left: `${p.left}%`, top: `${p.top}%`, width: p.taille, height: p.taille, borderRadius: '50%',
            background: 'rgba(255,246,210,0.95)', boxShadow: '0 0 8px 2px rgba(255,230,160,0.7)',
            animation: `fp_monte ${p.duree}s ease-in-out ${p.delai}s infinite`,
          }}/>
        ))}
      </div>
      {/* Éclat après un rituel */}
      {eclat > 0 && (
        <div key={eclat} style={{
          position: 'absolute', left: '50%', top: '48%', width: 280, height: 280, marginLeft: -140, marginTop: -140, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,244,200,0.85) 0%, rgba(255,230,160,0.35) 40%, rgba(255,230,160,0) 70%)',
          animation: 'fp_eclat 1.8s ease-out both', pointerEvents: 'none',
        }}/>
      )}
    </div>
  )
}

// ── Choix de la variété ─────────────────────────────────────────────
function VignetteVariete({ v, choisie, onChoisir, accent }) {
  const src = imageFleur(v.id, 6)
  const dispo = useImageDisponible(src)
  return (
    <button onClick={() => onChoisir(v.id)} style={{
      position: 'relative', borderRadius: 18, overflow: 'hidden', cursor: 'pointer', padding: 0, aspectRatio: '1 / 1.15',
      border: choisie ? `3px solid ${accent}` : '1px solid rgba(60,45,30,0.12)', background: '#f3ece4',
      boxShadow: choisie ? `0 8px 22px ${accent}40` : '0 4px 12px rgba(60,40,30,0.08)', transition: 'transform .15s',
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)' }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'none' }}>
      {dispo
        ? <img src={src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 55%' }}/>
        : <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44 }}>{v.emoji}</span>}
      <span style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, padding: '18px 8px 9px', textAlign: 'center',
        background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.92) 55%)',
        fontFamily: "'Cormorant Garamond',serif", fontSize: 18, fontWeight: 600, color: '#2a1f14',
      }}>{choisie ? '✓ ' : ''}{v.label}</span>
    </button>
  )
}

export function ChoixVarieteModal({ variete, onChoisir, onClose, onReglages, accent = '#7d4368', titre = 'Choisissez votre fleur' }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(30,20,10,0.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ width: 'min(560px, 100%)', maxHeight: '92vh', overflowY: 'auto', borderRadius: 24, background: '#faf5f2', boxShadow: '0 24px 70px rgba(0,0,0,0.25)', padding: '22px 22px 18px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 26, fontStyle: 'italic', fontWeight: 600, color: '#2a1f14' }}>{titre}</span>
          <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid rgba(60,45,30,0.15)', background: '#fff', cursor: 'pointer', color: 'rgba(42,31,20,0.6)' }}>✕</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 12 }}>
          {VARIETES.map(v => <VignetteVariete key={v.id} v={v} choisie={v.id === (variete || VARIETE_DEFAUT)} onChoisir={onChoisir} accent={accent}/>)}
        </div>
        {onReglages && (
          <button onClick={onReglages} style={{ display: 'block', margin: '16px auto 0', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Jost',sans-serif", fontSize: 13, color: 'rgba(42,31,20,0.6)', textDecoration: 'underline' }}>
            Réglages du jardin (lever et coucher du soleil, dessin)
          </button>
        )}
      </div>
    </div>
  )
}
