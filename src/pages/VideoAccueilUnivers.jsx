import { useEffect, useRef, useState } from 'react'
import { sansLimiteRituels as estCompteTest } from '../utils/ritualSession'

// Vidéo jouée juste après le choix de l'univers, avant le slide « Ton jardin intérieur ».
//  - Toute première connexion : la vidéo d'accueil de l'univers
//      Féerique : /Accueil_lutin.mp4 (le lutin)   ·   Zen : /video/zen-Accueil_lutin.mp4 (le sentier, la pousse)
//  - Ensuite : une vidéo tirée au hasard dans l'univers, une seule fois par jour
//      (pas la même qu'une des dernières vues).

const POOLS = {
  feerique: Array.from({ length: 20 }, (_, i) => `/video/video${i + 1}.mp4`),
  // (zen-1v à zen-6v retirées : elles racontent la croissance de la fleur et n'ont pas de sens tirées au hasard)
  // En attendant de nouvelles vidéos : l'accueil et le chemin de jardin, en alternance irrégulière
  zen: ['/video/zen-Accueil_lutin.mp4', '/video/zen-cheminjours.mp4'],
}
const ACCUEIL = { feerique: '/Accueil_lutin.mp4', zen: '/video/zen-Accueil_lutin.mp4' }
const cleAccueil  = uid => `mji_video_accueil_vue__${uid}`
const cleJour     = uid => `mji_video_jour__${uid}`
const cleHisto    = (uid, a) => `mji_video_histo__${a}__${uid}`

function lire(k)     { try { return localStorage.getItem(k) } catch { return null } }
function ecrire(k, v) { try { localStorage.setItem(k, v) } catch { /* */ } }

// Renvoie la vidéo à jouer maintenant, ou null si une vidéo a déjà été vue aujourd'hui.
// Enregistre aussitôt le choix (une seule vidéo par jour, même si on la passe).
export function choisirVideoUnivers(userId, ambiance) {
  const a = ambiance === 'zen' ? 'zen' : 'feerique'
  const uid = userId || 'anonyme'
  const aujourdhui = new Date().toLocaleDateString('fr-CA')
  // Compte de test : une vidéo à chaque entrée, en passant par toutes les vidéos de l'univers
  // (accueil compris) avant d'en revoir une
  if (estCompteTest()) {
    const tout = [...new Set([ACCUEIL[a], ...POOLS[a]])]
    let vues = []
    try { vues = JSON.parse(lire(cleHisto(uid, 'test-' + a)) || '[]') } catch { /* */ }
    let restantes = tout.filter(v => !vues.includes(v))
    if (!restantes.length) { vues = []; restantes = tout }
    const src = restantes[Math.floor(Math.random() * restantes.length)]
    ecrire(cleHisto(uid, 'test-' + a), JSON.stringify([...vues, src]))
    return src
  }
  if (lire(cleJour(uid)) === aujourdhui) return null
  ecrire(cleJour(uid), aujourdhui)

  if (!lire(cleAccueil(uid))) {
    ecrire(cleAccueil(uid), aujourdhui)
    return ACCUEIL[a]
  }

  const pool = POOLS[a]
  let histo = []
  try { histo = JSON.parse(lire(cleHisto(uid, a)) || '[]') } catch { /* */ }
  // Petite liste (2 vidéos) : tirage libre, pour une alternance irrégulière plutôt qu'un va-et-vient
  const ecart = pool.length > 2 ? Math.min(5, pool.length - 1) : 0
  const recents = new Set(histo.slice(-ecart))
  const possibles = pool.filter(src => !recents.has(src))
  const src = (possibles.length ? possibles : pool)[Math.floor(Math.random() * (possibles.length || pool.length))]
  histo = [...histo, src].slice(-ecart)
  ecrire(cleHisto(uid, a), JSON.stringify(histo))
  return src
}

export default function VideoAccueilUnivers({ ambiance, src, onDone }) {
  const zen = ambiance === 'zen'
  const [ratio, setRatio] = useState(9 / 16)
  const videoRef = useRef(null)
  const finiRef  = useRef(false)
  const [muted,   setMuted]   = useState(false)
  const [visible, setVisible] = useState(false)
  const [sortie,  setSortie]  = useState(false)
  const [finie,   setFinie]   = useState(false)   // vidéo terminée : on attend le clic sur le bouton
  // Fond flouté (2e vidéo) seulement sur grand écran : sur téléphone, deux vidéos dont une floutée
  // saturent l'iPhone (image gelée, page qui plante).
  const [grandEcran] = useState(() => typeof window !== 'undefined'
    && window.matchMedia?.('(min-width: 900px) and (pointer: fine)').matches)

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
    // Filet de sécurité : si la vidéo n'a pas démarré au bout de 7 s (réseau lent, lecture bloquée),
    // on met le bouton « Entrer dans mon jardin » en avant pour ne jamais rester coincé.
    const garde = setTimeout(() => { if (!v.currentTime) setFinie(true) }, 7000)
    return () => { clearTimeout(t); clearTimeout(garde) }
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
        .vau-cadre { position:relative; height:min(92vh, 900px); max-width:92vw; border-radius:26px; overflow:hidden;
          box-shadow:0 30px 90px rgba(0,0,0,.55); }
        @media (max-width: 640px) { .vau-cadre { height:100% !important; width:100%; max-width:none; aspect-ratio:auto !important; border-radius:0; box-shadow:none; } }
        .vau-btn:hover { background:rgba(20,14,10,.55) !important; transform:translateY(-1px); }
        @keyframes vauAppel { 0%,100% { box-shadow:0 8px 22px rgba(0,0,0,.25), 0 0 0 0 rgba(255,255,255,.45) } 50% { box-shadow:0 8px 22px rgba(0,0,0,.25), 0 0 0 10px rgba(255,255,255,0) } }
        .vau-fin { background:rgba(255,255,255,.92) !important; color:#2a1f18 !important; animation:vauAppel 1.8s ease-in-out infinite; }
        .vau-fin:hover { background:#fff !important; }
      `}</style>

      {/* Fond : la même vidéo, floutée, pour habiller les côtés sur PC */}
      {grandEcran && <video src={src} autoPlay muted loop playsInline aria-hidden="true" style={{
        position:'absolute', inset:'-8%', width:'116%', height:'116%', objectFit:'cover',
        filter:'blur(38px) brightness(.55) saturate(1.15)', pointerEvents:'none',
      }}/>}

      <div className="vau-cadre" style={ratio >= 1 ? { aspectRatio:String(ratio), height:'auto', width:'min(88vw, 1280px)' } : { aspectRatio:String(ratio) }}>
        <video
          ref={videoRef}
          src={src}
          playsInline
          preload="auto"
          onEnded={() => setFinie(true)}
          onError={terminer}
          onLoadedMetadata={e => { const v = e.currentTarget; if (v.videoWidth && v.videoHeight) setRatio(v.videoWidth / v.videoHeight) }}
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
        <button className={'vau-btn' + (finie ? ' vau-fin' : '')} onClick={terminer}
          style={{ ...verre, position:'absolute', bottom:'calc(24px + env(safe-area-inset-bottom, 0px))', right: finie ? '50%' : 20,
            transform: finie ? 'translateX(50%)' : 'none', padding: finie ? '0 28px' : '0 20px', height: finie ? 52 : 44, fontSize: finie ? 15.5 : 13.5, fontWeight: finie ? 600 : 400, whiteSpace:'nowrap' }}>
          Entrer dans mon jardin <span style={{ fontSize:17, lineHeight:1 }}>›</span>
        </button>
      </div>
    </div>
  )
}
