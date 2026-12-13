# Images de la fleur — consignes de génération

21 images au total : 3 images communes (les débuts de la plante) + 3 images par variété × 6 variétés.

## Règles pour que les images se raccordent

- **Format carré 1536 × 1536**, PNG.
- **Même cadrage partout** : la plante au centre, sa base au sol aux trois quarts de la hauteur, du ciel et de la lumière au-dessus. L'appli recadre l'image selon l'écran : rien d'important sur les bords.
- **Même décor partout** : la prairie de `champs.png`, lumière dorée de fin d'après-midi venant du haut, arrière-plan flou (bokeh), petites fleurs des champs floues autour.
- Si ton générateur le permet : **donne `champs.png` comme image de référence de style** et garde **la même graine (seed)** pour toute la série.
- La plante doit **grandir d'une image à l'autre**, au même endroit.
- Pas de texte, pas de personnage, pas de cadre.

## Début commun à coller avant chaque consigne

> Photorealistic close-up of a single plant in the center of a wildflower meadow, soft golden late-afternoon light coming from above, dreamy shallow depth of field, creamy bokeh background with blurred small pink, white and yellow wildflowers, fresh green grass, warm luminous and peaceful atmosphere, square format, the plant base sits at three quarters of the image height, plenty of soft light above, no text, no people, no frame,

## Les 3 images communes

| Fichier | Fin de consigne |
|---|---|
| `commun-1-graine.png` | a tiny seed just sprouting from dark rich soil, a delicate pale green germ curling up, the soil visible at the base, very small and humble, hopeful |
| `commun-2-pousse.png` | a young seedling with two small round green leaves (cotyledons) on a short thin stem, emerging from the soil, fresh and tender |
| `commun-3-tige.png` | a young plant with a slender green stem about one third of the image height and four fresh green leaves, no flower yet, healthy and growing |

## Les 6 variétés — 3 images chacune

Pour chaque variété : `…-4-bouton.png` (bouton fermé), `…-5-eclosion.png` (fleur qui s'ouvre), `…-6-epanouie.png` (fleur épanouie, rayonnante).

| Variété | Fichiers | Fin de consigne (remplacer [STADE]) |
|---|---|---|
| Cosmos rose | `cosmos-4-bouton.png`, `cosmos-5-eclosion.png`, `cosmos-6-epanouie.png` | a single pink cosmos flower on a tall slender stem with a few narrow leaves, [STADE] |
| Marguerite | `marguerite-4-bouton.png`, … | a single white daisy with a golden yellow heart on a slender stem with a few leaves, [STADE] |
| Tulipe | `tulipe-4-bouton.png`, … | a single soft coral pink tulip on a strong green stem with two broad leaves, [STADE] |
| Coquelicot | `coquelicot-4-bouton.png`, … | a single red poppy with delicate silky petals and a dark heart on a thin hairy stem, [STADE] |
| Lavande | `lavande-4-bouton.png`, … | a single lavender plant with a few purple flower spikes on slender stems, [STADE] |
| Iris | `iris-4-bouton.png`, … | a single violet blue iris with elegant falling petals on a tall stem with sword-shaped leaves, [STADE] |

Remplacer [STADE] par :

- **bouton** : `closed flower bud just forming, petals still tightly wrapped, promise of bloom`
- **éclosion** : `flower half open, petals gently unfolding, first light touching the heart`
- **épanouie** : `flower fully open and radiant, glowing in the golden light, tiny sparkles of light and floating pollen around it, magnificent`

## Où déposer les images

Dans `mon-jardin/public/fleurs/`, avec exactement ces noms, en minuscules et sans accent.
