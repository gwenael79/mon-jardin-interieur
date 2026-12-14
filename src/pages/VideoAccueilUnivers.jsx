import { useEffect, useRef, useState } from 'react'
import { ambianceAsset } from '../hooks/useAmbiance'

// Vidéo d'accueil jouée juste après le choix de l'univers, avant le slide « Ton jardin intérieur ».
// Féerique : /Accueil_lutin.mp4 (le lutin)   ·   Zen : /zen-Accueil_lutin.mp4 (la pousse)
export default function VideoAccueilUnivers({ ambiance, onDone }) {
  const zen = ambiance === 'zen'
  const src = ambianceAsset('/Accueil_lutin.mp4', ambiance)
  const videoRef = useRef(null)
  const finiRef  = useRef(false)
  const [muted,   setMuted]   = useState(false)
  const [visible, setVisible] = useState(false)
  const [sortie,  setSortie]  = useState(false)

  const terminer = () => {
    if (finiRef.current) return
    finiRef.current = true
    setSortie(true)
    setTimeout(() => onDone?.(), 900)
  }

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    // Le choix de l'univers vient d'un clic : le son est en principe autorisé.
    v.muted = false
    v.play().catch(() => {
      v.muted = true; setMuted(true)
      v.play().catch(() => terminer())
    })
    const t = setTimeout(() => setVisible(true), 60)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const basculerSon = () => {
    const v = videoRef.current
    if (!v) return
    v.muted = !muted
    setMuted(!muted)
    if (v.paused) v.play().catch(() => {})
  }

  const accent = zen ? '#a8d4ac' : '#f2b8d2'
  const verre = {
    display:'flex', alignItems:'center', justifyContent:'center', gap:8, height:44,
    borderRadius:100, background:'rgba(20,14,10,.38)', backdropFilter:'blur(12px)', WebkitBackdropFilter:'blur(12px)',
    border:'1px solid rgba(255,255,255,.28)', color:'#fff', cursor:'pointer',
    fontFamily:"'Jost',sans-serif", fontSize:13.5, letterSpacing:'.04em', boxShadow:'0 8px 22px rgba(0,0,0,.25)',
    transition:'background .15s, transform .15s',
  }

  return (
    <div style={{
      position:'fixed', inset:0, zIndex:9999, background:'#0d0a08', overflow:'hidden',
      opacity: sortie ? 0 : (visible ? 1 : 0), transition:'opacity .9s ease',
      display:'flex', alignItems:'center', justifyContent:'center',
    }}>
      <style>{`
        .vau-cadre { position:relative; height:min(92vh, 900px); aspect-ratio:9/16; border-radius:26px; overflow:hidden;
          box-shadow:0 30px 90px rgba(0,0,0,.55); }
        @media (max-width: 640px) { .vau-cadre { height:100%; width:100%; aspect-ratio:auto; border-radius:0; box-shadow:none; } }
        .vau-btn:hover { background:rgba(20,14,10,.55) !important; transform:translateY(-1px); }
      `}</style>

      {/* Fond : la même vidéo, floutée, pour habiller les côtés sur PC */}
      <video src={src} autoPlay muted loop playsInline aria-hidden="true" style={{
        position:'absolute', inset:'-8%', width:'116%', height:'116%', objectFit:'cover',
        filter:'blur(38px) brightness(.55) saturate(1.15)', pointerEvents:'none',
      }}/>

      <div className="vau-cadre">
        <video
          ref={videoRef}
          src={src}
          playsInline
          preload="auto"
          onEnded={terminer}
          onError={terminer}
          style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }}
        />

        {/* Voile doux en haut et en bas pour la lisibilité des boutons */}
        <div style={{ position:'absolute', inset:0, pointerEvents:'none',
          background:'linear-gradient(180deg, rgba(0,0,0,.28) 0%, rgba(0,0,0,0) 18%, rgba(0,0,0,0) 78%, rgba(0,0,0,.35) 100%)' }}/>

        {/* Étiquette de l'univers */}
        <div style={{ position:'absolute', top:'calc(20px + env(safe-area-inset-top, 0px))', left:20,
          display:'flex', alignItems:'center', gap:8, padding:'7px 14px', borderRadius:100,
          background:'rgba(20,14,10,.32)', backdropFilter:'blur(10px)', WebkitBackdropFilter:'blur(10px)',
          border:'1px solid rgba(255,255,255,.22)', color:'#fff',
          fontFamily:"'Jost',sans-serif", fontSize:11.5, fontWeight:600, letterSpacing:'.18em', textTransform:'uppercase' }}>
          <span style={{ width:7, height:7, borderRadius:'50%', background:accent }}/>
          {zen ? 'Univers zen' : 'Univers féerique'}
        </div>

        {/* Son */}
        <button className="vau-btn" onClick={basculerSon} aria-label={muted ? 'Activer le son' : 'Couper le son'}
          style={{ ...verre, position:'absolute', top:'calc(20px + env(safe-area-inset-top, 0px))', right:20, width:44, padding:0, fontSize:18 }}>
          {muted ? '🔇' : '🔊'}
        </button>

        {/* Passer */}
        <button className="vau-btn" onClick={terminer}
          style={{ ...verre, position:'absolute', bottom:'calc(24px + env(safe-area-inset-bottom, 0px))', right:20, padding:'0 20px' }}>
          Entrer dans mon jardin <span style={{ fontSize:17, lineHeight:1 }}>›</span>
        </button>
      </div>
    </div>
  )
}
