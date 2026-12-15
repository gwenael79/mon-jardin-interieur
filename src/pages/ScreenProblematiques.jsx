// ─────────────────────────────────────────────────────────────────────────────
//  ScreenProblematiques.jsx  —  Écran "Trouve une réponse à ce que tu vis !"
//  Cartes de problématiques du quotidien (anxiété, sommeil, stress…)
//  Chaque carte ouvre une fiche solution : audio hypnose immédiat,
//  exercice express, et un outil de compréhension (texte ou vidéo coaching).
//
//  Table Supabase attendue : `problematiques`
//    id, ordre, statut ('actif'|'inactif'), categorie, emoji, titre, accroche,
//    symptomes (text[], 3 items), description,
//    audio_titre, audio_url, audio_duree_min, audio_is_premium (bool),
//    exercice_titre, exercice_texte, exercice_duree_min, exercice_is_premium (bool),
//    coaching_type ('texte'|'video'|'pdf' — onglet ouvert par défaut),
//    coaching_titre, coaching_texte, coaching_video_url, coaching_pdf_url, coaching_is_premium (bool)
//  → chaque outil (audio / exercice / compréhension) a son propre verrou premium,
//    indépendant des deux autres — une fiche peut mélanger free et premium.
//  → au moins un des 3 champs coaching_texte / coaching_video_url / coaching_pdf_url
//    doit être renseigné pour que la section "Pour mieux comprendre" affiche du contenu.
//  → gérable depuis l'admin : AdminActivitePage.jsx, onglet "🧭 Ce que tu vis".
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../core/supabaseClient'
import { useUnivers, useImageUnivers } from '../hooks/useAmbiance'

const css = `
.pbm-root { font-family:'Jost',sans-serif; color:#2A1F18; width:100%; }
.pbm-root button { font-family:'Jost',sans-serif !important; }
.pbm-wrap { max-width:1040px; margin:0 auto; padding:26px 26px 48px; }

/* ── En-tête ── */
.pbm-cap { display:inline-flex; align-items:center; gap:8px; padding:6px 14px; border-radius:100px;
  background:rgba(255,255,255,.72); border:1px solid rgba(255,255,255,.95); box-shadow:0 2px 10px rgba(60,40,30,.06);
  font-size:11.5px; font-weight:600; letter-spacing:.16em; text-transform:uppercase; }
.pbm-h1 { font-family:'Cormorant Garamond',serif; font-weight:500; font-size:40px; line-height:1.08; color:#2A1F18; margin:14px 0 10px; }
.pbm-h1 em { font-style:italic; }
.pbm-intro { font-size:16.5px; line-height:1.65; color:rgba(42,31,24,.78); max-width:640px; margin:0; }

/* ── Filtres ── */
.pbm-panel { margin:22px 0 20px; border-radius:20px; padding:16px 18px 14px;
  background:rgba(255,255,255,.58); backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px);
  border:1px solid rgba(255,255,255,.85); box-shadow:0 4px 18px rgba(60,40,30,.06); }
.pbm-label { font-size:11px; font-weight:600; letter-spacing:.16em; text-transform:uppercase; color:rgba(42,31,24,.55); margin-bottom:10px; }
.pbm-chips { display:flex; flex-wrap:wrap; gap:8px; }
.pbm-chip { display:inline-flex; align-items:center; gap:7px; padding:8px 15px; border-radius:100px; cursor:pointer;
  font-size:14px; font-weight:500; border:1px solid rgba(42,31,24,.10); background:rgba(255,255,255,.85); color:#2A1F18;
  transition:transform .15s ease, box-shadow .15s ease, background .15s ease; }
.pbm-chip:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(60,40,30,.10); }
.pbm-chip-n { font-size:12px; font-weight:600; opacity:.6; }

/* ── Grille ── */
.pbm-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(290px, 1fr)); gap:16px; }
.pbm-card { position:relative; display:flex; flex-direction:column; gap:12px; padding:18px 18px 16px; border-radius:20px; cursor:pointer;
  background:rgba(255,255,255,.88); border:1px solid rgba(255,255,255,.95); box-shadow:0 4px 16px rgba(60,40,30,.07);
  transition:transform .22s cubic-bezier(.22,1,.36,1), box-shadow .22s ease; overflow:hidden; text-align:left; }
.pbm-card::before { content:''; position:absolute; left:0; top:0; bottom:0; width:4px; background:var(--c); opacity:.85; }
.pbm-card:hover { transform:translateY(-3px); box-shadow:0 16px 34px -12px color-mix(in srgb, var(--c) 45%, transparent); }
.pbm-card-top { display:flex; align-items:center; gap:13px; }
.pbm-emo { flex-shrink:0; width:50px; height:50px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:24px;
  background:color-mix(in srgb, var(--c) 16%, white); border:1px solid color-mix(in srgb, var(--c) 30%, transparent); }
.pbm-cat { font-size:11px; font-weight:700; letter-spacing:.14em; text-transform:uppercase; color:var(--c); margin-bottom:3px; }
.pbm-titre { font-family:'Cormorant Garamond',serif; font-size:23px; font-weight:600; line-height:1.12; color:#2A1F18; }
.pbm-accroche { font-family:'Cormorant Garamond',serif; font-style:italic; font-size:17.5px; line-height:1.4; color:rgba(42,31,24,.80); margin:0; }
.pbm-sym { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:6px; }
.pbm-sym li { position:relative; padding-left:16px; font-size:14px; line-height:1.5; color:rgba(42,31,24,.74); }
.pbm-sym li::before { content:''; position:absolute; left:2px; top:8px; width:6px; height:6px; border-radius:50%; background:var(--c); opacity:.7; }
.pbm-foot { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:auto; padding-top:10px; border-top:1px solid rgba(42,31,24,.07); }
.pbm-duree { font-size:13px; color:rgba(42,31,24,.6); }
.pbm-voir { font-size:14px; font-weight:600; color:var(--c); white-space:nowrap; }

/* ── Squelettes ── */
@keyframes pbmPulse { 0%,100%{opacity:.55} 50%{opacity:.9} }
.pbm-skel { height:190px; border-radius:20px; background:rgba(255,255,255,.6); animation:pbmPulse 1.6s ease-in-out infinite; }

/* ── Fiche ── */
.pbm-overlay { position:fixed; inset:0; z-index:9000; display:flex; align-items:center; justify-content:center; padding:24px;
  background:rgba(30,22,16,.45); backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px); animation:pbmFade .25s ease both; }
@keyframes pbmFade { from{opacity:0} to{opacity:1} }
.pbm-sheet { position:relative; width:100%; max-width:720px; max-height:92vh; overflow:auto; border-radius:26px; background:#fbf7f2;
  box-shadow:0 30px 90px rgba(0,0,0,.28); animation:pbmUp .38s cubic-bezier(.22,1,.36,1) both; }
@keyframes pbmUp { from{transform:translateY(36px);opacity:0} to{transform:none;opacity:1} }
.pbm-hero { position:relative; padding:34px 32px 26px; }
.pbm-x { position:absolute; top:16px; right:16px; width:38px; height:38px; padding:0; min-width:0; border-radius:50%; cursor:pointer;
  border:1px solid rgba(42,31,24,.10); background:rgba(255,255,255,.85); color:#2A1F18; font-size:15px;
  display:flex; align-items:center; justify-content:center; box-shadow:0 2px 10px rgba(60,40,30,.10); }
.pbm-hero-emo { width:72px; height:72px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:34px;
  background:#fff; box-shadow:0 10px 26px color-mix(in srgb, var(--c) 30%, transparent); border:1px solid color-mix(in srgb, var(--c) 25%, transparent); }
.pbm-hero-titre { font-family:'Cormorant Garamond',serif; font-size:38px; font-weight:600; line-height:1.05; color:#2A1F18; margin:14px 0 0; }
.pbm-hero-acc { font-family:'Cormorant Garamond',serif; font-style:italic; font-size:20px; color:rgba(42,31,24,.78); margin:8px 0 0; }
.pbm-desc { font-size:16px; line-height:1.75; color:rgba(42,31,24,.82); margin:16px 0 0; }
.pbm-bloc { margin:0 24px 18px; padding:20px 22px; border-radius:20px; background:#fff; box-shadow:0 4px 18px rgba(60,40,30,.06); border:1px solid rgba(42,31,24,.05); }
.pbm-bloc-head { display:flex; align-items:center; gap:12px; margin-bottom:12px; }
.pbm-bloc-ico { width:40px; height:40px; border-radius:50%; flex-shrink:0; display:flex; align-items:center; justify-content:center; font-size:18px;
  background:color-mix(in srgb, var(--c) 14%, white); }
.pbm-bloc-lab { font-size:12px; font-weight:700; letter-spacing:.14em; text-transform:uppercase; color:var(--c); }
.pbm-bloc-meta { font-family:'Cormorant Garamond',serif; font-size:20px; font-weight:600; color:#2A1F18; line-height:1.2; margin-top:1px; }
.pbm-pill { margin-left:auto; flex-shrink:0; padding:4px 11px; border-radius:100px; font-size:12.5px; font-weight:600; color:var(--c);
  background:color-mix(in srgb, var(--c) 12%, white); }
.pbm-texte { font-size:16px; line-height:1.8; color:rgba(42,31,24,.86); margin:0; white-space:pre-line; }
.pbm-tabs { display:flex; gap:6px; margin-bottom:14px; }
.pbm-tab { padding:7px 15px; border-radius:100px; font-size:13.5px; font-weight:500; cursor:pointer; border:1px solid rgba(42,31,24,.12); background:#fff; color:#2A1F18; }
.pbm-fin { display:flex; justify-content:center; padding:6px 24px 28px; }
.pbm-fin button { padding:13px 34px; border-radius:100px; border:none; cursor:pointer; color:#fff; font-size:15px; font-weight:600; letter-spacing:.02em; }

/* ── Verrou / bientôt ── */
.pbm-soon { padding:16px; border-radius:14px; text-align:center; background:rgba(42,31,24,.04); font-style:italic; color:rgba(42,31,24,.6); font-size:15px; }

@media(max-width:640px) {
  .pbm-wrap { padding:20px 16px 40px; }
  .pbm-h1 { font-size:31px; }
  .pbm-intro { font-size:15px; }
  .pbm-panel { padding:14px 12px 12px; }
  .pbm-chip { padding:7px 12px; font-size:13.5px; }
  .pbm-grid { grid-template-columns:1fr; gap:12px; }
  .pbm-overlay { padding:0; align-items:flex-end; }
  .pbm-sheet { max-height:94vh; border-radius:26px 26px 0 0; }
  .pbm-hero { padding:30px 20px 22px; }
  .pbm-hero-titre { font-size:31px; }
  .pbm-bloc { margin:0 14px 14px; padding:18px 16px; }
}
`

// ── Catégories ────────────────────────────────────────────────────────────────
// Exportée pour être réutilisée par l'éditeur admin (AdminActivitePage.jsx) — source unique.
export const PROBLEMATIQUE_CATEGORIES = ['Émotions', 'Sommeil', 'Stress', 'Confiance', 'Relations']

// ── Couleur et pictogramme par catégorie ─────────────────────────────────────
export const CAT_COLOR = {
  'Émotions':  '#b4628c',
  'Sommeil':   '#5f6fa8',
  'Stress':    '#3f8a86',
  'Confiance': '#b0812c',
  'Relations': '#5c8a58',
}
const CAT_ICON = { 'Émotions':'💗', 'Sommeil':'🌙', 'Stress':'🍃', 'Confiance':'✨', 'Relations':'🤝' }

// « Écoute immédiate » (audio de chaque fiche) masquée pour l'instant — repasser à true pour la réafficher
const AFFICHER_ECOUTE = false

// ── Composant principal ──────────────────────────────────────────────────────
export function ScreenProblematiques({ track, isPremium = false, onUpgrade }) {
  const { ambiance, palette, ton } = useUnivers()
  const fond = useImageUnivers('/fondchoix.png', ambiance)
  const [cat, setCat] = useState(null)
  const [problematiques, setProblematiques] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    setLoading(true)
    supabase.from('problematiques').select('*')
      .eq('statut', 'actif')
      .order('ordre', { ascending: true })
      .then(({ data, error }) => {
        setLoading(false)
        if (!error) setProblematiques(data ?? [])
      })
  }, [])

  const compte = useMemo(() => {
    const c = {}; problematiques.forEach(p => { c[p.categorie] = (c[p.categorie] || 0) + 1 }); return c
  }, [problematiques])
  const filtered = useMemo(() => cat ? problematiques.filter(p => p.categorie === cat) : problematiques, [problematiques, cat])

  function openCard(p) {
    setSelected(p)
    track?.('problematique_open', { problematique_id: p.id, titre: p.titre }, 'problematiques', 'engagement')
  }

  const chip = (actif, couleur) => actif
    ? { background: couleur, color:'#fff', borderColor: couleur, boxShadow:`0 6px 16px ${couleur}40` }
    : undefined

  return (
    <div className="pbm-root" style={{
      overflowY:'auto', height:'100%',
      backgroundColor: ambiance === 'zen' ? '#eef0e8' : '#f7f0e6',
      backgroundImage:`linear-gradient(rgba(255,251,244,0.62),rgba(255,251,244,0.62)), url(${fond})`,
      backgroundSize:'cover', backgroundPosition:'center top', backgroundAttachment:'local',
    }}>
      <style>{css}</style>
      <div className="pbm-wrap">

        {/* ── En-tête ── */}
        <div className="pbm-cap" style={{ color: palette.accent }}>🧭 Solutions express{problematiques.length ? ` · ${problematiques.length} fiches` : ''}</div>
        <h1 className="pbm-h1">
          {ton('Trouve une réponse', 'Trouvez une réponse')} <em style={{ color: palette.titreEm }}>{ton('à ce que tu vis', 'à ce que vous vivez')}</em>
        </h1>
        <p className="pbm-intro">
          {ton(
            'Choisis ce qui te perturbe en ce moment : tu reçois un exercice express et des clés pour mieux comprendre ce que tu traverses.',
            'Choisissez ce qui vous perturbe en ce moment : vous recevez un exercice express et des clés pour mieux comprendre ce que vous traversez.'
          )}
        </p>

        {/* ── Filtres ── */}
        <div className="pbm-panel">
          <div className="pbm-label">{ton('Ce que tu traverses', 'Ce que vous traversez')}</div>
          <div className="pbm-chips">
            <button className="pbm-chip" onClick={() => setCat(null)} style={chip(!cat, palette.accent)}>✦ Toutes <span className="pbm-chip-n">{problematiques.length || ''}</span></button>
            {PROBLEMATIQUE_CATEGORIES.map(c => (
              <button key={c} className="pbm-chip" onClick={() => setCat(c)} style={chip(cat === c, CAT_COLOR[c])}>
                <span aria-hidden="true">{CAT_ICON[c]}</span> {c} <span className="pbm-chip-n">{compte[c] || ''}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Grille ── */}
        {loading ? (
          <div className="pbm-grid">{[0,1,2,3].map(i => <div key={i} className="pbm-skel" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="pbm-soon">Aucune fiche dans cette catégorie pour le moment.</div>
        ) : (
          <div className="pbm-grid">
            {filtered.map(p => {
              const c = CAT_COLOR[p.categorie] ?? palette.accent
              const sym = (p.symptomes ?? []).filter(Boolean).slice(0, 3)
              return (
                <div key={p.id} className="pbm-card" role="button" tabIndex={0} onClick={() => openCard(p)}
                  onKeyDown={e => { if (e.key === 'Enter') openCard(p) }} style={{ '--c': c }}>
                  <div className="pbm-card-top">
                    <div className="pbm-emo" aria-hidden="true">{p.emoji || CAT_ICON[p.categorie] || '🧭'}</div>
                    <div style={{ minWidth:0 }}>
                      <div className="pbm-cat">{p.categorie}</div>
                      <div className="pbm-titre">{p.titre}</div>
                    </div>
                  </div>
                  {p.accroche && <p className="pbm-accroche">{p.accroche}</p>}
                  {sym.length > 0 && <ul className="pbm-sym">{sym.map((x, i) => <li key={i}>{x}</li>)}</ul>}
                  <div className="pbm-foot">
                    <span className="pbm-duree">{p.exercice_duree_min ? `⏱ ${p.exercice_duree_min} min d’exercice` : ''}</span>
                    <span className="pbm-voir">{ton('Voir ma réponse', 'Voir ma réponse')} ›</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {selected && (
        <ProblematiqueModal problematique={selected} onClose={() => setSelected(null)} track={track} isPremium={isPremium} onUpgrade={onUpgrade} />
      )}
    </div>
  )
}

// ── Fiche solution ───────────────────────────────────────────────────────────
const COACHING_FORMATS = [
  { id: 'texte', label: '📝 Texte', field: 'coaching_texte' },
  { id: 'video', label: '🎬 Vidéo', field: 'coaching_video_url' },
  { id: 'pdf',   label: '📄 PDF',   field: 'coaching_pdf_url' },
]

function Bloc({ ico, lab, meta, pill, children }) {
  return (
    <div className="pbm-bloc">
      <div className="pbm-bloc-head">
        <div className="pbm-bloc-ico" aria-hidden="true">{ico}</div>
        <div style={{ minWidth:0 }}>
          <div className="pbm-bloc-lab">{lab}</div>
          {meta && <div className="pbm-bloc-meta">{meta}</div>}
        </div>
        {pill && <span className="pbm-pill">{pill}</span>}
      </div>
      {children}
    </div>
  )
}

function ProblematiqueModal({ problematique: p, onClose, track }) {
  const { palette } = useUnivers()
  const availableFormats = COACHING_FORMATS.filter(f => p[f.field])
  const [coachingTab, setCoachingTab] = useState(
    availableFormats.find(f => f.id === p.coaching_type)?.id ?? availableFormats[0]?.id ?? 'texte'
  )
  const c = CAT_COLOR[p.categorie] ?? palette.accent

  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  return createPortal(
    <div className="pbm-root pbm-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <style>{css}</style>
      <div className="pbm-sheet" style={{ '--c': c }}>

        <div className="pbm-hero" style={{ background:`linear-gradient(170deg, ${c}26 0%, ${c}0d 60%, transparent 100%)` }}>
          <button className="pbm-x" onClick={onClose} aria-label="Fermer">✕</button>
          <div className="pbm-hero-emo" aria-hidden="true">{p.emoji || CAT_ICON[p.categorie] || '🧭'}</div>
          <div className="pbm-cat" style={{ marginTop:16 }}>{p.categorie}</div>
          <h2 className="pbm-hero-titre">{p.titre}</h2>
          {p.accroche && <p className="pbm-hero-acc">{p.accroche}</p>}
          {p.description && <p className="pbm-desc">{p.description}</p>}
        </div>

        {AFFICHER_ECOUTE && p.audio_url && (
          <Bloc ico="🎧" lab="Écoute immédiate" meta={p.audio_titre} pill={p.audio_duree_min ? `${p.audio_duree_min} min` : null}>
            <audio controls controlsList="nodownload" onContextMenu={e => e.preventDefault()} src={p.audio_url} style={{ width:'100%' }}
              onPlay={() => track?.('problematique_audio_play', { problematique_id: p.id }, 'problematiques', 'engagement')} />
          </Bloc>
        )}

        <Bloc ico="🧘" lab="Exercice express" meta={p.exercice_titre} pill={p.exercice_duree_min ? `⏱ ${p.exercice_duree_min} min` : null}>
          {p.exercice_texte ? <p className="pbm-texte">{p.exercice_texte}</p> : <div className="pbm-soon">Exercice bientôt disponible.</div>}
        </Bloc>

        <Bloc ico="📖" lab="Pour mieux comprendre" meta={p.coaching_titre}>
          {availableFormats.length > 1 && (
            <div className="pbm-tabs">
              {availableFormats.map(f => (
                <button key={f.id} className="pbm-tab" onClick={() => setCoachingTab(f.id)}
                  style={coachingTab === f.id ? { background:c, color:'#fff', borderColor:c } : undefined}>{f.label}</button>
              ))}
            </div>
          )}
          {availableFormats.length === 0 ? (
            <div className="pbm-soon">Contenu bientôt disponible.</div>
          ) : coachingTab === 'video' ? (
            <video controls controlsList="nodownload" onContextMenu={e => e.preventDefault()} src={p.coaching_video_url} style={{ width:'100%', borderRadius:14, background:'#000' }}
              onPlay={() => track?.('problematique_coaching_play', { problematique_id: p.id, type: 'video' }, 'problematiques', 'engagement')} />
          ) : coachingTab === 'pdf' ? (
            <a href={p.coaching_pdf_url} target="_blank" rel="noreferrer"
              onClick={() => track?.('problematique_coaching_play', { problematique_id: p.id, type: 'pdf' }, 'problematiques', 'engagement')}
              style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'12px 18px', borderRadius:100, background:`${c}14`, color:c, fontSize:15, fontWeight:600, textDecoration:'none' }}>
              📄 Ouvrir le PDF
            </a>
          ) : (
            <p className="pbm-texte">{p.coaching_texte}</p>
          )}
        </Bloc>

        <div className="pbm-fin">
          <button onClick={onClose} style={{ background: palette.banniere, boxShadow:`0 10px 26px ${palette.banniereOmbre}` }}>Merci, je referme</button>
        </div>
      </div>
    </div>,
    document.body
  )
}
