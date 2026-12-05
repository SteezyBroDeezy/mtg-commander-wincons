// Pulls real commander-legal cards straight from Scryfall's search API,
// ranked by EDHREC popularity, and filters out anything already in
// seed-commanders.json. Unlike the old per-name lookup approach, this
// gets full card data (oracle text, image, price, everything) in a
// handful of paginated requests instead of one request per card --
// no more risk of a misremembered name, since every result here is a
// real card Scryfall itself returned.
const fs = require('fs')
const path = require('path')

const SCRYFALL_HEADERS = {
  'User-Agent': 'mtg-commander-wincons/1.0 (github.com/SteezyBroDeezy/mtg-commander-wincons)',
  Accept: 'application/json',
}
const WANT_COUNT = parseInt(process.argv[2], 10) || 30
const SEED_PATH = path.join(__dirname, 'seed-commanders.json')
const OUT_PATH = path.join(__dirname, 'candidates-raw.json')

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function frontFaceName(card) {
  return card.card_faces ? card.card_faces[0].name : card.name
}

async function main() {
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'))
  const existing = new Set(seed.map((c) => c.name))

  const found = []
  let url = 'https://api.scryfall.com/cards/search?' + new URLSearchParams({
    q: 'is:commander -is:digital',
    order: 'edhrec',
    unique: 'cards',
  })

  let page = 0
  while (url && found.length < WANT_COUNT) {
    page++
    const res = await fetch(url, { headers: SCRYFALL_HEADERS })
    if (!res.ok) throw new Error(`Search failed: HTTP ${res.status}`)
    const data = await res.json()

    for (const card of data.data) {
      const name = frontFaceName(card)
      if (existing.has(name)) continue
      if (found.some((f) => frontFaceName(f) === name)) continue // dedupe within this run
      found.push(card)
      if (found.length >= WANT_COUNT) break
    }

    console.log(`page ${page}: ${data.data.length} results, ${found.length}/${WANT_COUNT} unused candidates so far`)
    url = data.has_more ? data.next_page : null
    if (url) await sleep(150)
  }

  const slim = found.map((card) => {
    const back = card.card_faces?.[1]?.image_uris ? card.card_faces[1] : null
    return {
      name: frontFaceName(card),
      type_line: card.type_line,
      color_identity: card.color_identity,
      mana_cost: card.mana_cost || (card.card_faces ? card.card_faces[0].mana_cost : ''),
      oracle_text: card.oracle_text || (card.card_faces || []).map((f) => `[${f.name}] ${f.oracle_text}`).join(' // '),
      image: card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal || null,
      back_image: back?.image_uris?.normal ?? null,
      back_name: back?.name ?? null,
      back_mana_cost: back?.mana_cost ?? null,
      back_type_line: back?.type_line ?? null,
      scryfall_uri: card.scryfall_uri,
      price_usd: card.prices?.usd ?? card.prices?.usd_foil ?? null,
      edhrec_rank: card.edhrec_rank ?? null,
    }
  })

  fs.writeFileSync(OUT_PATH, JSON.stringify(slim, null, 2))
  console.log(`\nWrote ${slim.length} candidates to scripts/candidates-raw.json`)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
