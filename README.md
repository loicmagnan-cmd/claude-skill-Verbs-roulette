# claude-skill-Verbs-roulette

Tirage aléatoire + animation + rareté des verbes Claude.

Le mod **spinner-gacha** garde les verbes d'origine du spinner de Claude Code (« Sauteing… », « Cogitating… », « Clauding… ») et leur ajoute un système de rareté. À chaque prompt, une rareté est tirée au sort. Elle donne à la ligne du spinner sa couleur, son animation et son badge. À partir d'Epic, chaque rareté a en plus ses propres verbes exclusifs, dans le même style (mots-valises en *-ing* un peu clownesques, parfois franglais). Rare et Super Rare ont aussi les leurs, mais une fois sur deux seulement : l'autre fois, c'est le verbe d'origine. Certains verbes ont en plus leur propre animation (voir plus bas).

| Rareté | Taux | Verbe | Couleur | Animation |
|---|---|---|---|---|
| Common | 54,44 % | d'origine | — | aucune : la ligne de Claude Code telle quelle |
| Rare | 25 % | d'origine ou exclusif, 1 fois sur 2 (*Roro-ing*, *Tracassing*…) | bleu | le mot pulse entre deux tons |
| Super Rare | 12 % | d'origine ou exclusif, 1 fois sur 2 (*Valdinguing*, *GrosBSing*…) | violet | un reflet balaie les lettres |
| Epic | 5 % | exclusif (*Euhhhing*, *Baguetting*, *Gooning*…) | rose | reflet + étincelles ✦✧ |
| Legendary | 2,5 % | exclusif (*Carjacking*, *Saperlipopetting*…) | or | scintillement doré, badge inversé, notification |
| Mythic | 0,5 % | exclusif (*Spaghettifying*, *Ratatouilling*…) | arc-en-ciel | dégradé qui défile lettre par lettre, notification |
| Ancestral | 0,3 % | exclusif (*Goleming*, *Néanderthaling*…) | braise | **Tisonnerre**, un vieux dragon vert-de-gris à cornes de bélier, arrive en vol sur huit lignes, ses runes s'allument, puis il crache un torrent de feu qui s'écrase sur le mot : mur de flammes, lettres chauffées à blanc, braises qui s'envolent. Il repart au-dessus du brasier et le mot refroidit en charbons |
| Divin | 0,15 % | exclusif (*Alléluiaing*, *Chérubinning*…) | blanc-or | des anneaux de lumière s'ouvrent depuis le centre du mot, ailes °˖✧ |
| Ultime | 0,07 % | exclusif (*Top1-ing*, *Pouetpouetting*…) | néon cyan/magenta | surcharge néon : un scanner blanc glisse sur le mot, des faisceaux d'énergie l'alimentent, rails d'hyperespace au-dessus et en dessous, flash et onde de choc toutes les 4,6 s |
| Transcendant | 0,03 % | exclusif (*Lâcher-prise-ing*, *Ommmming*…) | aurore | un rideau d'aurore boréale ondule lentement sur trois lignes au-dessus du mot (vert en bas, violet en haut, étoiles entre les rayons), le mot flotte dans un ruban d'aurore, un anneau de lumière s'ouvre depuis le centre |
| **Fable de la Fontaine** | 0,01 % (1 sur 10 000) | un seul : *Once-Upon-A-Timing* | parchemin doré | manuscrit enluminé : la plume écrit le mot sur un parchemin (lettrine or sur rouge), l'encre sèche puis se dore, au-dessus, la fable se joue sur sept lignes : le Renard arrive au pied de l'arbre et flatte le Corbeau, qui chante ; le fromage tombe en arc avec une traînée dorée, le Renard l'attrape dans une gerbe d'étincelles, donne sa leçon et repart. Une morale s'écrit en dessous |

## Les verbes animés

Ces verbes ajoutent leur propre animation à celle de leur rareté, quelle qu'elle soit :

| Verbe | Rareté | Animation |
|---|---|---|
| *Toutoutatating* | Epic | un ⚽ jongle au-dessus du mot, avec le compteur de jongles |
| *Gros-dogging* | Epic | un 🐕 court chercher son 🦴, le ramène et aboie « Ouaf ! » |
| *Tictacing* | Epic | une horloge 🕐 dont l'aiguille tourne, « tic », « tac » |
| *Tikitaking* | Legendary | un écusson rayé bleu et grenat, et un ⚽ qui circule en passes courtes entre quatre joueurs |
| *Patrick-brueling* | Legendary | 🧒 devant le mot, une main qui fait coucou 👋 et des notes ♪♫ après |
| *Dobraziling* | Mythic | le drapeau du Brésil flotte au vent au-dessus du mot |
| *Cappucining* | Mythic | un spawner fait apparaître un ☕ : « Cappuccino Assassino ! » 🔪, puis pouf |
| *Baddiesing* | Mythic | 💋 et 💅🏼 qui clignotent en alternance, cœur qui bat |
| *Big-goleming* | Ancestral | un 🪨 qui tremble, des rochers qui roulent au-dessus dans la poussière |
| *CraneChauveQuiReflecting* | Divin | une tête chauve dont le crâne brille : le reflet glisse et projette des rayons |
| *Top2-ing* | Ultime | un spawner fait apparaître un creeper pixel par pixel ; il siffle « sssSSS… », clignote en blanc, puis BOOM 💥 |
| *Rechering* | Transcendant | une pluie scintillante de poudre de perlimpinpin ✨ au-dessus du mot |

Elles s'ajoutent au-dessus de la ligne ou de part et d'autre du mot, et se définissent dans [`hooks/fx.ts`](hooks/fx.ts) (`VERB_FX`).

## Installation

À l'invite d'une session Claude Code dans un terminal :

```
/plugin install spinner-gacha --marketplace loicmagnan-cmd/claude-skill-Verbs-roulette
```

1. Réponds `y` pour ajouter le marketplace.
2. Choisis la portée. **user** (proposée en premier, Entrée) l'installe pour toutes tes sessions et tous tes projets.
3. Choisis l'**activation** :
   - `always` : le gacha tourne dans chaque session.
   - `session` : il reste éteint jusqu'à ce que tu tapes `/gacha on`, et seulement pour cette session.

Le mod est actif tout de suite. Tu peux changer l'activation plus tard dans `/config`.

Depuis un shell :

```
claude plugin install spinner-gacha --marketplace loicmagnan-cmd/claude-skill-Verbs-roulette
```

Ajoute `--config activation=session` pour le mode « session » (par défaut : `always`).

Dans l'application desktop, où `/plugin` ne s'exécute pas : clique sur **+** à côté de la zone de saisie, puis **Plugins**, **Add marketplace** avec `loicmagnan-cmd/claude-skill-Verbs-roulette`, puis **Add plugin**.

### Juste pour une session, sans installer

```
git clone https://github.com/loicmagnan-cmd/claude-skill-Verbs-roulette.git
claude --plugin-dir ./claude-skill-Verbs-roulette
```

### Mises à jour

À chaque lancement de Claude Code, le mod regarde si une version plus récente est publiée sur ce dépôt. L'option **Updates** (à l'installation, puis dans `/config`) décide de la suite :

- `ask` (par défaut) : il te propose la mise à jour : *Mettre à jour*, *Plus tard* ou *Ignorer cette version*.
- `auto` : il l'installe sans demander.
- `off` : il ne regarde jamais.

Une fois la mise à jour installée, tape `/reload-plugins` pour l'activer tout de suite, sinon elle le sera au prochain lancement. `/gacha update` cherche et installe à la demande.

Le mod télécharge seulement le `plugin.json` public du dépôt pour comparer les versions. L'installation passe par les commandes de Claude Code. Rien n'est vérifié en session non interactive (`claude -p`), ni si `DISABLE_AUTOUPDATER`, `DISABLE_UPDATES` ou `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` est défini.

**Si tu as une version antérieure à la 0.7.0**, elle ne sait pas encore se mettre à jour. Fais-le une dernière fois à la main, dans un shell :

```
claude plugin marketplace update verbs-roulette
claude plugin update spinner-gacha@verbs-roulette
```

### Désinstaller

```
/plugin uninstall spinner-gacha
```

## Commandes

| Commande | Effet |
|---|---|
| `/gacha` | taux, nombre de tirages par rareté (conservé entre les sessions), dernier tirage |
| `/gacha on` | active le gacha pour cette session |
| `/gacha off` | le coupe pour cette session : le spinner d'origine revient |
| `/gacha force <rareté>` | chaque prompt de la session tire cette rareté (ex. `/gacha force fable`, `ultimate`, `transcendent`), sans compter dans les stats |
| `/gacha force off` | retour au tirage normal |
| `/gacha update` | cherche une nouvelle version et l'installe |

## Bon à savoir

- En Common, rien ne change : c'est la ligne de Claude Code, compteur de tokens compris.
- À partir de Rare, le mod dessine sa propre ligne animée : le temps écoulé et le mode (thinking, running tools) restent, mais **le compteur de tokens n'est plus affiché**.
- Quand Claude Code affiche un message à lui (compaction…), le mod le laisse passer.
- Sur Desktop et VS Code, seul le verbe change, sans couleur ni animation.
- Si l'option d'animation réduite est activée, l'animation est figée.
- Les raretés Ancestral (9 lignes), Ultime (3 lignes), Transcendant (4 lignes) et Fable de la Fontaine (9 lignes) prennent plus de place qu'une ligne. Elles sont animées à 25 images par seconde, avec des fondus de couleur 24 bits : un terminal en couleurs vraies (Windows Terminal, CMD récent, iTerm2…) les rend au mieux.

## Voir les animations sans attendre le tirage

```
node tools/preview.ts               # Ancestral, Ultime, Transcendant et Fable à tour de rôle
node tools/preview.ts fable         # une seule : ancestral | ultimate | transcendent | fable
node tools/preview.ts verbs         # les verbes animés, l'un après l'autre
```

Ctrl+C pour quitter. Il faut Node 23.6 ou plus récent.

## Personnaliser

Tout se règle dans [`hooks/rarity.ts`](hooks/rarity.ts) (les animations d'Ancestral et des trois plus hautes raretés sont dans [`hooks/fx.ts`](hooks/fx.ts)) : les taux (`weight`, en centièmes de pourcent, total 10 000), les couleurs, les icônes, le type d'animation et les verbes exclusifs de chaque rareté. Une rareté avec `verbs: []` garde le verbe d'origine de Claude Code.

## Structure

```
.claude-plugin/
  plugin.json        manifeste du mod (+ option d'activation)
  marketplace.json   permet l'installation directe depuis ce dépôt
hooks/
  hooks.json         point d'entrée
  register.tsx       tirage à chaque prompt, commande /gacha, prise en main du spinner
  spinner-line.tsx   la ligne animée (module Client)
  fx.ts              les scènes d'Ancestral, Ultime, Transcendant et Fable, et les animations des verbes
  rarity.ts          raretés, taux, couleurs, verbes exclusifs
  update.ts          recherche et installation des mises à jour
types/index.d.ts     contrat d'état du mod
tests/gacha.test.tsx tests
tools/preview.ts     aperçu des scènes et des verbes animés dans le terminal
```

## Développement

```
claude plugin validate .
claude plugin test .
claude --plugin-dir .    # lance une session avec le mod chargé depuis ce dossier
```

Pour publier une mise à jour, augmente `version` dans `.claude-plugin/plugin.json` et pousse sur `main`. Sans nouveau numéro de version, les utilisateurs ne reçoivent rien.

## Licence

MIT
