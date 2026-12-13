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

// Fondu doux entre deux images : l'image est décodée avant d'apparaître,
// la nouvelle se dévoile dans une brume lumineuse pendant que l'ancienne s'y dissout.
// Les deux couches gardent leur clé : aucune ne se recharge pendant la transition.
const DUREE_FONDU = 4200
function FonduImages({ src, alt = '', style }) {
  const [couches, setCouches] = useState(src ? [{ src, etat: 'fixe' }] : [])
  useEffect(() => {
    if (!src) return
    let actif = true
    const img = new Image()
    img.src = src
    const montrer = () => {
      if (!actif) return
      setCouches(cs => {
        if (cs.length && cs[cs.length - 1].src === src) return cs
        if (!cs.length) return [{ src, etat: 'fixe' }]
        return [...cs.filter(c => c.src !== src).map(c => ({ ...c, etat: 'sortie' })), { src, etat: 'entree' }]
      })
    }
    ;(img.decode ? img.decode() : Promise.resolve()).then(montrer, montrer)
    const t = setTimeout(() => {
      if (actif) setCouches(cs => cs.filter(c => c.etat !== 'sortie').map(c => ({ ...c, etat: 'fixe' })))
    }, DUREE_FONDU + 300)
    return () => { actif = false; clearTimeout(t) }
  }, [src])
  return (
    <>
      <style>{`
        @keyframes fp_doux_in  { 0% { opacity: 0; filter: blur(10px) brightness(1.18) } 60% { opacity: .85; filter: blur(3px) brightness(1.08) } 100% { opacity: 1; filter: blur(0) brightness(1) } }
        @keyframes fp_doux_out { 0% { opacity: 1; filter: blur(0) brightness(1) } 100% { opacity: 0; filter: blur(8px) brightness(1.15) } }
      `}</style>
      {couches.map(c => (
        <img key={c.src} src={c.src} alt={c.etat === 'sortie' ? '' : alt} style={{
          ...style,
          animation: c.etat === 'entree' ? `fp_doux_in ${DUREE_FONDU}ms cubic-bezier(.45,0,.25,1) both`
                   : c.etat === 'sortie' ? `fp_doux_out ${DUREE_FONDU}ms cubic-bezier(.45,0,.25,1) both` : 'none',
        }}/>
      ))}
    </>
  )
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

  // Dernière image disponible : on ne fond que vers une image qui existe
  const [affichee, setAffichee] = useState(null)
  useEffect(() => { if (dispo === true) setAffichee(src) }, [dispo, src])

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
        @keyframes fp_respire { 0%,100% { transform: scale(1.03) translateY(0) } 50% { transform: scale(1.07) translateY(-6px) } }
        @keyframes fp_entree  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fp_monte   { 0% { transform: translateY(0); opacity: 0 } 20% { opacity: .9 } 100% { transform: translateY(-90px); opacity: 0 } }
        @keyframes fp_eclat   { 0% { opacity: 0; transform: scale(.6) } 30% { opacity: 1 } 100% { opacity: 0; transform: scale(1.5) } }
      `}</style>
      <div style={{ position: 'absolute', inset: 0, animation: 'fp_respire 11s ease-in-out infinite', transformOrigin: 'center 70%' }}>
        <FonduImages src={affichee} alt="Ma fleur" style={calque}/>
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

// ── Évolution de la fleur : les 6 stades, avec lecture animée ─────────
const STADES_INFO = [
  { n: 1, nom: 'La graine',      plage: '0 – 7 %' },
  { n: 2, nom: 'La pousse',      plage: '8 – 24 %' },
  { n: 3, nom: 'La tige',        plage: '25 – 44 %' },
  { n: 4, nom: 'Le bouton',      plage: '45 – 64 %' },
  { n: 5, nom: "L'éclosion",     plage: '65 – 84 %' },
  { n: 6, nom: 'La floraison',   plage: '85 – 100 %' },
]

function VignetteStade({ variete, info, active, actuel, onClick, accent }) {
  const src = imageFleur(variete, info.n)
  const dispo = useImageDisponible(src)
  return (
    <button onClick={onClick} style={{
      position: 'relative', padding: 0, cursor: 'pointer', borderRadius: 12, overflow: 'hidden', aspectRatio: '1 / 1',
      border: active ? `3px solid ${accent}` : '1px solid rgba(60,45,30,0.12)', background: '#efe7dc',
      boxShadow: active ? `0 6px 16px ${accent}45` : 'none', transition: 'transform .15s',
    }}>
      {dispo
        ? <img src={src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 62%' }}/>
        : <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontFamily: "'Jost',sans-serif", fontSize: 10, color: 'rgba(42,31,20,0.45)', padding: '0 4px 8px', textAlign: 'center' }}>à venir</span>}
      <span style={{ position: 'absolute', left: 4, top: 4, minWidth: 18, height: 18, borderRadius: 9, background: actuel ? accent : 'rgba(255,255,255,0.85)', color: actuel ? '#fff' : '#2a1f14', fontFamily: "'Jost',sans-serif", fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px' }}>{info.n}</span>
    </button>
  )
}

export function EvolutionFleurModal({ variete, health, onClose, accent = '#7d4368', zen = true }) {
  const actuel = stadeFleur(health)
  const [v, setV] = useState(VARIETES.some(x => x.id === variete) ? variete : VARIETE_DEFAUT)
  const [stade, setStade] = useState(actuel)
  const [lecture, setLecture] = useState(false)

  // Lecture animée : de la graine à la floraison
  useEffect(() => {
    if (!lecture) return
    const t = setInterval(() => {
      setStade(s => { if (s >= 6) { setLecture(false); return 6 } return s + 1 })
    }, 5600)
    return () => clearInterval(t)
  }, [lecture])

  const src = imageFleur(v, stade)
  const dispo = useImageDisponible(src)
  const info = STADES_INFO[stade - 1]

  // Dernière image disponible : la couche de fondu reste montée pendant le chargement du stade suivant
  const [vue, setVue] = useState(null)
  useEffect(() => { if (dispo === true) setVue(src); else if (dispo === false) setVue(null) }, [dispo, src])
  const T = (f, z) => (zen ? z : f)

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(30,20,10,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
      <style>{`@keyframes fp_evo { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fp_respire { 0%,100% { transform: scale(1.03) translateY(0) } 50% { transform: scale(1.07) translateY(-6px) } }
        @keyframes fp_monte { 0% { transform: translateY(0); opacity: 0 } 20% { opacity: .9 } 100% { transform: translateY(-90px); opacity: 0 } }`}</style>
      <div onClick={e => e.stopPropagation()} style={{ width: 'min(620px, 100%)', maxHeight: '94vh', overflowY: 'auto', borderRadius: 24, background: '#faf5f2', boxShadow: '0 24px 70px rgba(0,0,0,0.28)', padding: '18px 18px 16px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <span style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 25, fontStyle: 'italic', fontWeight: 600, color: '#2a1f14' }}>
            {T("L'évolution de ta fleur", "L'évolution de votre fleur")}
          </span>
          <button onClick={onClose} style={{ width: 34, height: 34, flexShrink: 0, padding: 0, borderRadius: '50%', border: '1px solid rgba(60,45,30,0.15)', background: '#fff', cursor: 'pointer', color: 'rgba(42,31,20,0.6)', fontSize: 15, lineHeight: 1 }}>✕</button>
        </div>

        {/* Variétés */}
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, marginBottom: 12 }}>
          {VARIETES.map(x => (
            <button key={x.id} onClick={() => { setV(x.id); setLecture(false) }} style={{
              flexShrink: 0, padding: '6px 12px', borderRadius: 100, cursor: 'pointer', fontFamily: "'Jost',sans-serif", fontSize: 13,
              border: x.id === v ? `1.5px solid ${accent}` : '1px solid rgba(60,45,30,0.14)',
              background: x.id === v ? `${accent}18` : '#fff', color: x.id === v ? accent : '#2a1f14', fontWeight: x.id === v ? 600 : 400,
            }}>{x.emoji} {x.label}</button>
          ))}
        </div>

        {/* Grande image */}
        <div style={{ position: 'relative', borderRadius: 18, overflow: 'hidden', aspectRatio: '1 / 0.8', background: '#efe7dc' }}>
          {vue ? (
            <div style={{ position: 'absolute', inset: 0, animation: 'fp_respire 11s ease-in-out infinite', transformOrigin: 'center 70%' }}>
              <FonduImages src={vue} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 62%' }}/>
            </div>
          ) : dispo === false ? (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: "'Jost',sans-serif", color: 'rgba(42,31,20,0.5)', fontSize: 14 }}>
              <span style={{ fontSize: 36 }}>{VARIETES.find(x => x.id === v)?.emoji}</span>Image à venir
            </div>
          ) : null}
          {dispo && (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {PARTICULES.map((p, i) => (
                <span key={i} style={{
                  position: 'absolute', left: `${p.left}%`, top: `${p.top}%`, width: p.taille, height: p.taille, borderRadius: '50%',
                  background: 'rgba(255,246,210,0.95)', boxShadow: '0 0 8px 2px rgba(255,230,160,0.7)',
                  animation: `fp_monte ${p.duree}s ease-in-out ${p.delai}s infinite`,
                }}/>
              ))}
            </div>
          )}
          <div style={{ position: 'absolute', left: 12, bottom: 12, padding: '8px 14px', borderRadius: 14, background: 'rgba(255,255,255,0.82)', backdropFilter: 'blur(8px)' }}>
            <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 20, fontWeight: 600, color: '#2a1f14', lineHeight: 1.1 }}>{info.n}. {info.nom}</div>
            <div style={{ fontFamily: "'Jost',sans-serif", fontSize: 11, color: 'rgba(42,31,20,0.65)' }}>
              {T('Vitalité', 'Vitalité')} {info.plage}{stade === actuel ? T(' · tu es ici', ' · vous êtes ici') : ''}
            </div>
          </div>
          <button onClick={() => { if (!lecture) { setStade(1); setLecture(true) } else setLecture(false) }} style={{
            position: 'absolute', right: 12, top: 12, padding: '9px 16px', borderRadius: 100, border: 'none', cursor: 'pointer',
            background: accent, color: '#fff', fontFamily: "'Jost',sans-serif", fontSize: 13, fontWeight: 600, boxShadow: '0 6px 16px rgba(0,0,0,0.18)',
          }}>{lecture ? '❚❚ Pause' : '▶ Voir la croissance'}</button>
        </div>

        {/* Les 6 stades */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 6, marginTop: 10 }}>
          {STADES_INFO.map(i => (
            <VignetteStade key={i.n} variete={v} info={i} active={i.n === stade} actuel={i.n === actuel} accent={accent}
              onClick={() => { setLecture(false); setStade(i.n) }}/>
          ))}
        </div>
        <p style={{ margin: '10px 2px 0', fontFamily: "'Jost',sans-serif", fontSize: 12, color: 'rgba(42,31,20,0.6)', textAlign: 'center' }}>
          {T('Chaque rituel ajoute +2 % : ta fleur passe un stade tous les 8 à 10 rituels environ.', 'Chaque rituel ajoute +2 % : votre fleur passe un stade tous les 8 à 10 rituels environ.')}
        </p>
      </div>
    </div>
  )
}
