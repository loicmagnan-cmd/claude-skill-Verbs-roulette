# claude-skill-Verbs-roulette

Tirage aléatoire + animation + rareté des verbes Claude.

Le mod **spinner-gacha** garde les verbes d'origine du spinner de Claude Code (« Sauteing… », « Cogitating… », « Clauding… ») et leur ajoute un système de rareté. À chaque prompt, une rareté est tirée au sort. Elle donne à la ligne du spinner sa couleur, son animation et son badge. À partir d'Epic, chaque rareté a en plus ses propres verbes exclusifs, dans le même style (mots-valises en *-ing* un peu clownesques, parfois franglais).

| Rareté | Taux | Verbe | Couleur | Animation |
|---|---|---|---|---|
| Common | 54,44 % | d'origine | — | aucune : la ligne de Claude Code telle quelle |
| Rare | 25 % | d'origine | bleu | le mot pulse entre deux tons |
| Super Rare | 12 % | d'origine | violet | un reflet balaie les lettres |
| Epic | 5 % | exclusif (*Euhhhing*, *Baguetting*, *Gooning*…) | rose | reflet + étincelles ✦✧ |
| Legendary | 2,5 % | exclusif (*Carjacking*, *Saperlipopetting*…) | or | scintillement doré, badge inversé, notification |
| Mythic | 0,5 % | exclusif (*Spaghettifying*, *Ratatouilling*…) | arc-en-ciel | dégradé qui défile lettre par lettre, notification |
| Ancestral | 0,3 % | exclusif (*Goleming*, *Néanderthaling*…) | braise | les lettres crépitent comme des charbons, runes ᚠᚢᚦ, étincelles qui s'envolent |
| Divin | 0,15 % | exclusif (*Alléluiaing*, *Chérubinning*…) | blanc-or | des anneaux de lumière s'ouvrent depuis le centre du mot, ailes °˖✧ |
| Ultime | 0,07 % | exclusif (*Top1-ing*, *Pouetpouetting*…) | néon cyan/magenta | glitch : le mot se corrompt puis se répare lettre par lettre |
| Transcendant | 0,03 % | exclusif (*Lâcher-prise-ing*, *Ommmming*…) | aurore | bande arc-en-ciel en fond qui dérive, flash blanc, deux comètes en orbite |
| **Fable de la Fontaine** | 0,01 % (1 sur 10 000) | un seul : *Once-Upon-A-Timing* | parchemin doré | le mot s'écrit à la plume, le Corbeau lâche le fromage au Renard au-dessus, une morale de La Fontaine en dessous |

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

### Mettre à jour / désinstaller

```
/plugin marketplace update verbs-roulette
/plugin uninstall spinner-gacha
```

## Commandes

| Commande | Effet |
|---|---|
| `/gacha` | taux, nombre de tirages par rareté (conservé entre les sessions), dernier tirage |
| `/gacha on` | active le gacha pour cette session |
| `/gacha off` | le coupe pour cette session : le spinner d'origine revient |

## Bon à savoir

- En Common, rien ne change : c'est la ligne de Claude Code, compteur de tokens compris.
- À partir de Rare, le mod dessine sa propre ligne animée : le temps écoulé et le mode (thinking, running tools) restent, mais **le compteur de tokens n'est plus affiché**.
- Quand Claude Code affiche un message à lui (compaction…), le mod le laisse passer.
- Sur Desktop et VS Code, seul le verbe change, sans couleur ni animation.
- Si l'option d'animation réduite est activée, l'animation est figée.
- La rareté Fable de la Fontaine occupe trois lignes au lieu d'une.

## Personnaliser

Tout se règle dans [`hooks/rarity.ts`](hooks/rarity.ts) : les taux (`weight`, en centièmes de pourcent, total 10 000), les couleurs, les icônes, le type d'animation et les verbes exclusifs de chaque rareté. Une rareté avec `verbs: []` garde le verbe d'origine de Claude Code.

## Structure

```
.claude-plugin/
  plugin.json        manifeste du mod (+ option d'activation)
  marketplace.json   permet l'installation directe depuis ce dépôt
hooks/
  hooks.json         point d'entrée
  register.tsx       tirage à chaque prompt, commande /gacha, prise en main du spinner
  spinner-line.tsx   la ligne animée (module Client)
  rarity.ts          raretés, taux, couleurs, verbes exclusifs
types/index.d.ts     contrat d'état du mod
tests/gacha.test.tsx tests
```

## Développement

```
claude plugin validate .
claude plugin test .
claude --plugin-dir .    # lance une session avec le mod chargé depuis ce dossier
```

## Licence

MIT
