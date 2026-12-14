// Images des rituels : les originaux (PNG ~2,8 Mo) sont stockés dans Supabase Storage.
// Des copies allégées en WebP (480 px ~45 Ko, 1080 px ~170 Ko) sont servies par l'appli
// depuis /rituels-img/. Si une copie manque (image changée depuis l'admin), on retombe
// sur l'original via onError (voir surErreurImageRituel).
export function imageRituel(url, taille = 480) {
  if (!url || !url.includes('/rituel-images/')) return url
  const fichier = url.split('?')[0].split('/').pop()
  const base = fichier.replace(/\.[a-z0-9]+$/i, '')
  return `/rituels-img/${base}-${taille}.webp`
}

// À passer en onError d'un <img> : bascule une seule fois sur l'image d'origine
export function surErreurImageRituel(original) {
  return e => {
    const img = e.currentTarget
    if (original && img.dataset.repli !== '1') { img.dataset.repli = '1'; img.src = original }
  }
}
