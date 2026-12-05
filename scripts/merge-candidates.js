// Merges scripts/candidates-raw.json (full card data already fetched via
// the Scryfall search API — no further Scryfall calls needed) into
// site/data/commanders.json, using each entry's summary/tags from
// scripts/seed-commanders.json. Much faster than re-running build-data.js's
// per-card lookup for data we already have in hand.
const fs = require('fs')
const path = require('path')

const CATEGORIES_PATH = path.join(__dirname, 'categories.json')
const SEED_PATH = path.join(__dirname, 'seed-commanders.json')
const RAW_PATH = path.join(__dirname, 'candidates-raw.json')
const OUT_PATH = path.join(__dirname, '..', 'site', 'data', 'commanders.json')

function edhrecSlug(name) {
  return name
    .toLowerCase()
    .replace(/[''],?/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

function main() {
  const categories = JSON.parse(fs.readFileSync(CATEGORIES_PATH, 'utf8'))
  const seedByName = new Map(JSON.parse(fs.readFileSync(SEED_PATH, 'utf8')).map((c) => [c.name, c]))
  const raw = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'))
  const existing = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
  const existingNames = new Set(existing.commanders.map((c) => c.name))

  let added = 0
  for (const card of raw) {
    if (existingNames.has(card.name)) continue
    const seedEntry = seedByName.get(card.name)
    if (!seedEntry) {
      console.log(`SKIP (not in seed-commanders.json yet): ${card.name}`)
      continue
    }
    existing.commanders.push({
      name: card.name,
      manaCost: card.mana_cost,
      typeLine: card.type_line,
      colorIdentity: card.color_identity,
      image: card.image,
      backImage: card.back_image ?? null,
      backName: card.back_name ?? undefined,
      backManaCost: card.back_mana_cost ?? undefined,
      backTypeLine: card.back_type_line ?? undefined,
      priceUsd: card.price_usd,
      scryfallUrl: card.scryfall_uri,
      edhrecUrl: seedEntry.edhrecUrl || `https://edhrec.com/commanders/${edhrecSlug(card.name)}`,
      tags: seedEntry.tags,
      summary: seedEntry.summary,
    })
    added++
  }

  existing.categories = categories
  fs.writeFileSync(OUT_PATH, JSON.stringify(existing, null, 2) + '\n')
  console.log(`Merged ${added} new commanders. Total now: ${existing.commanders.length}`)
}

main()
