// One-off backfill: uses Scryfall's /cards/collection endpoint (up to 75
// cards per request by name) to pull back-face data for every commander
// already in site/data/commanders.json, so double-faced cards (transform,
// modal DFC, flip) can show their back image too. Writes backImage/
// backName/backManaCost/backTypeLine, null when the card is single-faced.
//
// Much cheaper than build-data.js's one-request-per-card loop: 684 cards
// in ~10 requests instead of 684.
const fs = require('fs')
const path = require('path')

const SCRYFALL_HEADERS = {
  'User-Agent': 'mtg-commander-wincons/1.0 (github.com/SteezyBroDeezy/mtg-commander-wincons)',
  'Content-Type': 'application/json',
  Accept: 'application/json',
}
const OUT_PATH = path.join(__dirname, '..', 'site', 'data', 'commanders.json')
const BATCH_SIZE = 75

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function frontFaceName(card) {
  return card.card_faces ? card.card_faces[0].name : card.name
}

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

async function fetchBatch(names) {
  const res = await fetch('https://api.scryfall.com/cards/collection', {
    method: 'POST',
    headers: SCRYFALL_HEADERS,
    body: JSON.stringify({ identifiers: names.map((name) => ({ name })) }),
  })
  if (!res.ok) throw new Error(`Collection fetch failed: HTTP ${res.status}`)
  return res.json()
}

async function main() {
  const data = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
  const byFrontName = new Map(data.commanders.map((c) => [c.name, c]))
  const names = data.commanders.map((c) => c.name)

  let updated = 0
  let notFound = []

  for (let i = 0; i < names.length; i += BATCH_SIZE) {
    const batch = names.slice(i, i + BATCH_SIZE)
    process.stdout.write(`Fetching batch ${Math.floor(i / BATCH_SIZE) + 1} (${batch.length} cards)... `)
    const result = await fetchBatch(batch)
    notFound = notFound.concat(result.not_found || [])

    for (const card of result.data) {
      const front = frontFaceName(card)
      const commander = byFrontName.get(front)
      if (!commander) continue
      const back = backFaceData(card)
      if (back) {
        commander.backImage = back.backImage
        commander.backName = back.backName
        commander.backManaCost = back.backManaCost
        commander.backTypeLine = back.backTypeLine
        updated++
      } else {
        commander.backImage = null
      }
    }
    console.log('ok')
    await sleep(150)
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(data, null, 2) + '\n')
  console.log(`\nDone. ${updated} commanders have a back face.`)
  if (notFound.length) {
    console.log('Not found during collection lookup (left unchanged):', notFound.map((n) => n.name).join(', '))
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
