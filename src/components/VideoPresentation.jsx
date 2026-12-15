import { useEffect } from 'react'
import { createPortal } from 'react-dom'

// Vidéo de présentation des étapes de l'appli (texte à l'écran + musique).
export const VIDEO_PRESENTATION = '/video/presentation-appli.mp4'

export function VideoPresentation({ onClose }) {
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  return createPortal(
    <div onClick={onClose} style={{
      position:'fixed', inset:0, zIndex:10000, background:'rgba(20,14,10,.72)',
      backdropFilter:'blur(10px)', WebkitBackdropFilter:'blur(10px)',
      display:'flex', alignItems:'center', justifyContent:'center', padding:16,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        position:'relative', width:'min(94vw, calc(min(92vh, 900px) * 9 / 16))', aspectRatio:'9 / 16',
        borderRadius:24, overflow:'hidden', background:'#faf5f2', boxShadow:'0 30px 90px rgba(0,0,0,.5)',
      }}>
        <video src={VIDEO_PRESENTATION} poster="/video/presentation-appli.jpg" autoPlay controls playsInline preload="auto"
          style={{ width:'100%', height:'100%', objectFit:'contain', display:'block', background:'#faf5f2' }}/>
        <button onClick={onClose} aria-label="Fermer la vidéo" style={{
          position:'absolute', top:12, right:12, width:38, height:38, padding:0, minWidth:0, borderRadius:'50%',
          border:'1px solid rgba(255,255,255,.6)', background:'rgba(30,22,12,.45)', color:'#fff',
          fontSize:16, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center',
        }}>✕</button>
      </div>
    </div>,
    document.body
  )
}
