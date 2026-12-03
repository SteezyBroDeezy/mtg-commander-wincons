// Sanity-checks tags against each commander's real oracle text, using
// keyword heuristics per category. This is a lint, not a fix: it prints
// anything that looks off for a human to go verify — a tag with no
// supporting keyword might be wrong, or might just be a build-around the
// keyword list doesn't anticipate, so nothing here gets changed
// automatically. Run after adding entries to seed-commanders.json and
// before trusting a new batch.
const fs = require('fs')
const path = require('path')

const DUMP_PATH = path.join(__dirname, 'oracle-dump.json')
const SEED_PATH = path.join(__dirname, 'seed-commanders.json')

// Loose keyword sets per tag — a tag is "unsupported" if its oracle text
// matches none of these. Intentionally permissive (OR, substring, not
// exhaustive) since the goal is catching obvious mismatches, not enforcing
// a strict grammar.
const TAG_KEYWORDS = {
  voltron: ['aura', 'equip', 'equipment', 'vehicle', 'commander damage'],
  mill: ['library', 'mill', 'graveyard from the top', 'puts cards into their graveyard', 'reveals cards from the top'],
  drain: ['loses that much life', 'loses life', 'life total'],
  aristocrats: ['sacrifice', 'dies', 'death'],
  combo: ['copy', 'untap', 'additional combat', 'extra combat', 'infinite', 'cost {1} less', 'cost less'],
  swarm: ['token', 'create a', 'populate'],
  'combat-damage': ['combat damage', 'power', 'attack', 'trample', 'double strike'],
  stax: ['can\'t', 'cost {1} more', 'sacrifices', 'each player'],
  spellslinger: ['instant', 'sorcery', 'spell you cast', 'spells you cast'],
  'group-slug': ['each opponent', 'deals damage to any target', 'deals damage to each'],
  'resilient-threat': ['indestructible', 'isn\'t a creature', 'escape', 'return it to its owner\'s hand', 'hexproof'],
  'value-engine': ['draw a card', 'draws a card', 'gain', 'enters'],
}

function loadOracleTextByName() {
  if (!fs.existsSync(DUMP_PATH)) return new Map()
  const dump = JSON.parse(fs.readFileSync(DUMP_PATH, 'utf8'))
  return new Map(dump.filter((c) => !c.error).map((c) => [c.name, c.oracle_text || '']))
}

function main() {
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'))
  const oracleByName = loadOracleTextByName()

  let flagCount = 0
  for (const entry of seed) {
    // oracle-dump.json only has the most recent research batch — if a
    // name isn't in it, there's nothing to cross-check it against here.
    const text = oracleByName.get(entry.name)
    if (text === undefined) continue

    const lowerText = text.toLowerCase()
    const unsupported = entry.tags.filter((tag) => {
      const keywords = TAG_KEYWORDS[tag]
      if (!keywords) return false
      return !keywords.some((kw) => lowerText.includes(kw))
    })

    if (unsupported.length > 0) {
      flagCount++
      console.log(`\n${entry.name}`)
      console.log(`  tags: ${entry.tags.join(', ')}`)
      console.log(`  possibly unsupported: ${unsupported.join(', ')}`)
      console.log(`  oracle text: ${text.replace(/\n/g, ' ')}`)
    }
  }

  console.log(`\n${flagCount} commander(s) flagged for review out of ${seed.length} total.`)
  console.log('A flag means the tag has no obvious keyword match — it may still be correct (a lot of synergy-based tags won\'t show up in a single card\'s own text). Treat this as "go double-check," not "this is wrong."')
}

main()
