// src/hooks/useAmbiance.js
import { useState, useEffect } from 'react'
import { supabase } from '../core/supabaseClient'

const CACHE_KEY = 'mji_ambiance'

// ─────────────────────────────────────────────────────────────────────────────
//  useAmbiance — lit users.ambiance ('zen' | 'feerique'), cache localStorage
//  Défaut 'feerique' (univers historique avec lutin) si non renseigné.
// ─────────────────────────────────────────────────────────────────────────────
export function useAmbiance() {
  const [ambiance, setAmbiance] = useState(() => {
    try { return localStorage.getItem(CACHE_KEY) || 'feerique' } catch { return 'feerique' }
  })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase.from('users').select('ambiance').eq('id', user.id).maybeSingle()
      const val = data?.ambiance === 'zen' ? 'zen' : 'feerique'
      if (!cancelled) {
        setAmbiance(val)
        try { localStorage.setItem(CACHE_KEY, val) } catch {}
      }
    })()
    return () => { cancelled = true }
  }, [])

  return ambiance
}

// ─────────────────────────────────────────────────────────────────────────────
//  ambianceAsset — préfixe le nom de fichier par "zen-" en ambiance zen
//  ex: ambianceAsset('/stress1.png', 'zen') → '/zen-stress1.png'
// ─────────────────────────────────────────────────────────────────────────────
export function ambianceAsset(path, ambiance) {
  if (ambiance !== 'zen') return path
  const i = path.lastIndexOf('/')
  return path.slice(0, i + 1) + 'zen-' + path.slice(i + 1)
}

// ─────────────────────────────────────────────────────────────────────────────
//  Univers zen / féerique : palette, ton (féerique tutoie, zen vouvoie)
//  et images avec repli sur la version féerique tant que la version zen manque.
// ─────────────────────────────────────────────────────────────────────────────
export const PALETTES = {
  feerique: {
    accent:      '#7d4368',                           // pastille Premium, liens
    titreEm:     '#4a3860',                           // italique du titre
    banniere:    'linear-gradient(135deg,#7d4368,#a06a8c)',
    banniereOmbre: 'rgba(125,67,104,0.30)',
    audioFond:   'linear-gradient(135deg, #F1E6F3, #F9EAEE)',
    audioBord:   'rgba(180,130,170,0.25)',
    audioTitre:  '#5C3A66',
    audioTexte:  'rgba(74,38,86,0.85)',
    audioBouton: 'linear-gradient(135deg,#7B4FA8,#5C3A66)',
    halo1:       'rgba(160,130,220,.10)',
    halo2:       'rgba(20,150,140,.08)',
    particule:   'rgba(210,190,255,0.35)',
  },
  zen: {
    accent:      '#4f6b52',
    titreEm:     '#4f6b52',
    banniere:    'linear-gradient(135deg,#5e7a5f,#8aa588)',
    banniereOmbre: 'rgba(79,107,82,0.28)',
    audioFond:   'linear-gradient(135deg, #E9EFE6, #F3F1EA)',
    audioBord:   'rgba(120,150,120,0.28)',
    audioTitre:  '#3f5a43',
    audioTexte:  'rgba(50,72,54,0.85)',
    audioBouton: 'linear-gradient(135deg,#7d9a7a,#3f5a43)',
    halo1:       'rgba(150,175,140,.12)',
    halo2:       'rgba(200,185,150,.10)',
    particule:   'rgba(235,225,190,0.40)',
  },
}

export function useUnivers() {
  const ambiance = useAmbiance()
  const zen = ambiance === 'zen'
  return {
    ambiance, zen,
    palette: PALETTES[zen ? 'zen' : 'feerique'],
    // ton('Choisis ton rituel', 'Choisissez votre rituel')
    ton: (feerique, vous) => (zen ? vous : feerique),
  }
}

// Image de l'univers : la version « zen- » si elle existe, sinon l'image d'origine.
// (Sur Vercel une image absente renvoie la page HTML : le chargement échoue → repli.)
const _verifiees = {}
export function useImageUnivers(path, ambiance) {
  const zenPath = ambianceAsset(path, ambiance)
  const [src, setSrc] = useState(() => (zenPath === path || _verifiees[zenPath] === false) ? path : (_verifiees[zenPath] ? zenPath : path))
  useEffect(() => {
    if (zenPath === path) { setSrc(path); return }
    if (_verifiees[zenPath] !== undefined) { setSrc(_verifiees[zenPath] ? zenPath : path); return }
    const img = new Image()
    img.onload  = () => { _verifiees[zenPath] = true;  setSrc(zenPath) }
    img.onerror = () => { _verifiees[zenPath] = false; setSrc(path) }
    img.src = zenPath
  }, [path, zenPath])
  return src
}
