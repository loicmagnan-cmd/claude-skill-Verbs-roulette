# claude-skill-Verbs-roulette

Tirage aléatoire + animation + rareté des verbes Claude.

À chaque prompt, le mod **spinner-gacha** tire au sort le verbe affiché par le spinner de Claude Code (« Cogiter… », « Réveiller le dragon… »). La rareté du tirage fixe la couleur, l'animation et le badge de la ligne.

| Rareté | Taux | Couleur | Animation |
|---|---|---|---|
| Commun | 55 % | gris | aucune |
| Rare | 25 % | bleu | le mot pulse entre deux tons |
| Super rare | 12 % | violet | un reflet balaie les lettres |
| Épique | 5 % | rose | reflet + étincelles ✦✧ |
| Légendaire | 2,5 % | or | scintillement doré, badge inversé, notification |
| Mythique | 0,5 % | arc-en-ciel | dégradé qui défile lettre par lettre, notification |

La commande `/gacha` affiche les taux, le nombre de tirages obtenus par rareté (conservé entre les sessions) et le dernier tirage.

## Installation

À l'invite d'une session Claude Code dans un terminal :

```
/plugin install spinner-gacha --marketplace loicmagnan-cmd/claude-skill-Verbs-roulette
```

Réponds `y` pour ajouter le marketplace, puis choisis la portée (Entrée pour « user »). Le mod est actif tout de suite, et dans chaque nouvelle session ensuite.

Depuis un shell :

```
claude plugin install spinner-gacha --marketplace loicmagnan-cmd/claude-skill-Verbs-roulette
```

Dans l'application desktop, où `/plugin` ne s'exécute pas : clique sur **+** à côté de la zone de saisie, puis **Plugins**, **Add marketplace** avec `loicmagnan-cmd/claude-skill-Verbs-roulette`, puis **Add plugin**.

## Bon à savoir

- Dans le terminal, le mod redessine toute la ligne du spinner : le temps écoulé et le mode (réflexion, outils) restent, mais **le compteur de tokens n'est plus affiché**.
- Quand Claude Code affiche un message à lui (compaction…), le mod le laisse passer.
- Sur Desktop et VS Code, seul le verbe change, sans couleur ni animation.
- Si l'option d'animation réduite est activée, l'animation est figée.

## Personnaliser

Tout se règle dans [`hooks/rarity.ts`](hooks/rarity.ts) : les verbes, les taux (`weight`), les couleurs, les icônes et le type d'animation de chaque rareté.

## Structure

```
.claude-plugin/
  plugin.json        manifeste du mod
  marketplace.json   permet l'installation directe depuis ce dépôt
hooks/
  hooks.json         point d'entrée
  register.tsx       tirage à chaque prompt, commande /gacha, prise en main du spinner
  spinner-line.tsx   la ligne animée (module Client)
  rarity.ts          raretés, taux, couleurs, verbes
types/index.d.ts     contrat d'état du mod
tests/gacha.test.tsx tests (claude plugin test .)
```

## Développement

```
claude plugin validate .
claude plugin test .
claude --plugin-dir .    # lance une session avec le mod chargé depuis ce dossier
```

## Licence

MIT
