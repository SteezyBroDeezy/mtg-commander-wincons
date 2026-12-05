// Fetches real card data (image, mana cost, color identity, Scryfall link)
// for every commander in seed-commanders.json and writes the enriched
// result to site/data/commanders.json. This is the "living document" update
// path — add an entry to seed-commanders.json (name, tags, your own
// one-line summary of how it wins) and re-run this script; Scryfall stays
// the source of truth for everything else so the data can't drift from the
// real card.
//
// Scryfall asks for ~50-100ms between requests, so this fetches one card
// at a time with a delay rather than in parallel.
const fs = require('fs')
const path = require('path')

const SEED_PATH = path.join(__dirname, 'seed-commanders.json')
const CATEGORIES_PATH = path.join(__dirname, 'categories.json')
const OUT_PATH = path.join(__dirname, '..', 'site', 'data', 'commanders.json')
const REQUEST_DELAY_MS = 150
const MAX_RETRIES = 4

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Matches EDHREC's commander-page URL convention closely enough to be
// right most of the time — lowercase, strip punctuation, spaces to
// hyphens. Not guaranteed for every card; fix by hand if one's wrong.
function edhrecSlug(name) {
  return name
    .toLowerCase()
    .replace(/[''],?/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

// Scryfall rejects requests carrying a generic HTTP-library default
// User-Agent (HTTP 400, rule "generic_user_agent") — it wants something
// that identifies the calling application.
const SCRYFALL_HEADERS = {
  'User-Agent': 'mtg-commander-wincons/1.0 (github.com/SteezyBroDeezy/mtg-commander-wincons)',
  Accept: 'application/json',
}

// Scryfall's rate-limit error explicitly says ignoring it risks a network
// block, so a 429 here backs off and retries rather than failing fast —
// honoring Retry-After when present, otherwise a growing backoff.
async function fetchCard(name, attempt = 1) {
  const url = `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}`
  const res = await fetch(url, { headers: SCRYFALL_HEADERS })

  if (res.status === 429) {
    if (attempt > MAX_RETRIES) {
      throw new Error(`Scryfall still rate-limiting "${name}" after ${MAX_RETRIES} retries — stopping rather than risk a block`)
    }
    const retryAfterS = parseInt(res.headers.get('retry-after'), 10)
    const waitMs = Number.isFinite(retryAfterS) ? retryAfterS * 1000 : attempt * 5000
    process.stdout.write(`rate-limited, waiting ${Math.round(waitMs / 1000)}s... `)
    await sleep(waitMs)
    return fetchCard(name, attempt + 1)
  }

  if (!res.ok) {
    throw new Error(`Scryfall lookup failed for "${name}": HTTP ${res.status}`)
  }
  return res.json()
}

function cardImage(card) {
  if (card.image_uris) return card.image_uris.normal
  // Modal/transform double-faced cards (e.g. Tergrid, God of Fright //
  // Tergrid's Lantern) carry images per-face instead of at the top level.
  if (card.card_faces && card.card_faces[0].image_uris) {
    return card.card_faces[0].image_uris.normal
  }
  return null
}

// For a double-faced card, Scryfall's top-level "name" is "Front // Back" —
// use just the front face (the one that's actually the commander) for
// display and for the EDHREC slug.
function frontFaceName(card) {
  return card.card_faces ? card.card_faces[0].name : card.name
}

// Back-face data for the flip toggle — null for single-faced cards.
function backFaceData(card) {
  if (!card.card_faces || card.card_faces.length < 2) return null
  const back = card.card_faces[1]
  if (!back.image_uris) return null
  return {
    backName: back.name,
    backImage: back.image_uris.normal,
    backManaCost: back.mana_cost || '',
    backTypeLine: back.type_line,
  }
}

async function main() {
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'))
  const categories = JSON.parse(fs.readFileSync(CATEGORIES_PATH, 'utf8'))
  const categoryIds = new Set(categories.map((c) => c.id))

  const commanders = []
  for (const entry of seed) {
    for (const tag of entry.tags) {
      if (!categoryIds.has(tag)) {
        throw new Error(`"${entry.name}" uses unknown tag "${tag}" — add it to categories.json first`)
      }
    }

    process.stdout.write(`Fetching ${entry.name}... `)
    const card = await fetchCard(entry.name)
    console.log('ok')

    const displayName = frontFaceName(card)
    const back = backFaceData(card)

    commanders.push({
      name: displayName,
      manaCost: card.mana_cost || (card.card_faces ? card.card_faces[0].mana_cost : ''),
      typeLine: card.type_line,
      colorIdentity: card.color_identity,
      image: cardImage(card),
      backImage: back?.backImage ?? null,
      backName: back?.backName,
      backManaCost: back?.backManaCost,
      backTypeLine: back?.backTypeLine,
      priceUsd: card.prices?.usd ?? card.prices?.usd_foil ?? null,
      scryfallUrl: card.scryfall_uri,
      // A few commanders (mostly ones rarely played as the actual
      // commander, like combo pieces) live at EDHREC's /cards/ page
      // instead of /commanders/ — override per-entry in seed-commanders.json
      // with "edhrecUrl" when the guessed slug 404s.
      edhrecUrl: entry.edhrecUrl || `https://edhrec.com/commanders/${edhrecSlug(displayName)}`,
      tags: entry.tags,
      summary: entry.summary,
    })

    await sleep(REQUEST_DELAY_MS)
  }

  const output = { categories, commanders }
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true })
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + '\n')
  console.log(`\nWrote ${commanders.length} commanders to ${path.relative(process.cwd(), OUT_PATH)}`)
}

main().catch((err) => {
  console.error('\n' + err.message)
  process.exit(1)
})
