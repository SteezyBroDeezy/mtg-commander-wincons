# Commander Win Cons

A living catalog of EDH commanders, organized by **how they actually win**
instead of by color or tribe — commander damage, mill, drain, aristocrats,
combo, creature swarm, spellslinger, group slug, stax, commanders that dodge
board wipes, and grinding value engines.

Live site: https://steezybrodeezy.github.io/mtg-commander-wincons/

## Why this exists

It's easy to end up only building "go wide with tokens, lose to one board
wipe" commanders. This catalog exists to make it easy to browse *other*
ways a commander deck can close out a game — and to keep growing as new
ones get found, since this is meant to be edited, not a one-time list.

## How categorization works

Every commander gets one or more tags from a fixed set of win-condition
categories (defined in `scripts/categories.json`):

| Category | What it means |
|---|---|
| Commander Damage / Voltron | One creature, loaded up, hitting for 21 |
| Mill | Win by emptying a library instead of a life total |
| Drain / Lifeloss | Direct life loss outside of combat |
| Aristocrats / Sacrifice | Sac your own creatures for value and damage |
| Combo / Alt-Win | Infinite combos, or cards that just say "you win" |
| Creature Swarm | Go wide with tokens/tribal, swing with everything |
| Big Combat Damage | A few large threats closing the game in combat |
| Stax / Control | Resource denial and tempo disruption |
| Spellslinger | Instants/sorceries themselves trigger the payoff |
| Group Slug | Small repeated damage to every opponent, every turn |
| Dodges Board Wipes | Threats resilient against sweepers |
| Value Engine / Grind | Overwhelming resource advantage over time |

A commander can (and often should) carry more than one tag — Korvold is
both aristocrats *and* big combat damage, for instance.

## Adding a commander (this is the living-document part)

1. Open `scripts/seed-commanders.json` and add an entry:
   ```json
   {
     "name": "Exact Scryfall Card Name",
     "tags": ["aristocrats", "drain"],
     "summary": "One or two sentences on how it actually wins."
   }
   ```
   If the win-condition you want doesn't exist yet, add it to
   `scripts/categories.json` first (needs `id`, `label`, `blurb`, `color`).

2. Run the build script, which looks the card up on Scryfall for its real
   image, mana cost, color identity, and Scryfall link — nothing about the
   card itself is hand-typed, so it can't drift from the actual card:
   ```bash
   npm install
   npm run build-data
   ```

3. If the script prints an EDHREC 404-looking guess (rare — mostly happens
   for cards seldom played *as* the commander, like combo pieces), add an
   `"edhrecUrl"` override to that entry pointing at the right EDHREC page,
   then re-run `npm run build-data`.

4. Check `site/data/commanders.json` changed, then commit and push — GitHub
   Pages redeploys automatically.

## Tech

- Vanilla JS, no framework or build step for the site itself
- `scripts/build-data.js` is the only "build" — a Node script that fetches
  real card data from the Scryfall API and writes `site/data/commanders.json`
- All filtering (category, color identity, name search) runs client-side
- Service worker caches the app shell for offline browsing (card art itself
  is hotlinked from Scryfall and isn't cached, so images need a connection)

## Attribution

Card data and images come from the [Scryfall API](https://scryfall.com),
used under their
[data usage guidelines](https://scryfall.com/docs/api) (free, attribution
expected, no affiliation implied). Deck-popularity and category context
come from [EDHREC](https://edhrec.com) via outbound links only — nothing
is scraped or embedded from EDHREC. This project isn't affiliated with
either site or with Wizards of the Coast.
