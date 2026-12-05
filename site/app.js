// Commander Win Cons — filters a curated commander list by win-condition
// category, color identity, and name search. The data itself (categories +
// commanders) lives in data/commanders.json, built from Scryfall by
// scripts/build-data.js — this file only renders and filters it.

const WUBRG_ORDER = ['W', 'U', 'B', 'R', 'G']
const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' }

const els = {
  searchBox: document.getElementById('searchBox'),
  categoryFilters: document.getElementById('categoryFilters'),
  colorFilters: document.getElementById('colorFilters'),
  colorModeBtn: document.getElementById('colorModeBtn'),
  clearFiltersBtn: document.getElementById('clearFiltersBtn'),
  resultCount: document.getElementById('resultCount'),
  legend: document.getElementById('legend'),
  cardGrid: document.getElementById('cardGrid'),
  emptyState: document.getElementById('emptyState'),
}

let categories = []
let commanders = []
let categoryById = new Map()

const state = {
  search: '',
  activeCategories: new Set(),
  activeColors: new Set(),
  // 'any' — commander's identity overlaps the selected colors at all
  // (e.g. selecting W finds every white commander, mono or multicolor).
  // 'exact' — commander's identity is precisely the selected colors, no
  // more, no less (e.g. selecting W+U finds only Azorius commanders).
  colorMode: 'any',
}

function renderCategoryChips() {
  els.categoryFilters.innerHTML = ''
  for (const cat of categories) {
    const chip = document.createElement('button')
    chip.type = 'button'
    chip.className = 'chip'
    chip.textContent = cat.label
    chip.title = cat.blurb
    chip.style.setProperty('--chip-color', cat.color)
    chip.setAttribute('aria-pressed', 'false')
    chip.addEventListener('click', () => {
      if (state.activeCategories.has(cat.id)) {
        state.activeCategories.delete(cat.id)
        chip.setAttribute('aria-pressed', 'false')
      } else {
        state.activeCategories.add(cat.id)
        chip.setAttribute('aria-pressed', 'true')
      }
      render()
    })
    els.categoryFilters.appendChild(chip)
  }
}

function renderColorChips() {
  els.colorFilters.innerHTML = ''
  for (const color of WUBRG_ORDER) {
    const chip = document.createElement('button')
    chip.type = 'button'
    chip.className = 'chip'
    chip.textContent = COLOR_NAMES[color]
    chip.setAttribute('aria-pressed', 'false')
    chip.addEventListener('click', () => {
      if (state.activeColors.has(color)) {
        state.activeColors.delete(color)
        chip.setAttribute('aria-pressed', 'false')
      } else {
        state.activeColors.add(color)
        chip.setAttribute('aria-pressed', 'true')
      }
      render()
    })
    els.colorFilters.appendChild(chip)
  }
}

function renderLegend() {
  els.legend.innerHTML = ''
  for (const cat of categories) {
    const item = document.createElement('span')
    item.className = 'legend-item'
    const swatch = document.createElement('span')
    swatch.className = 'legend-swatch'
    swatch.style.background = cat.color
    item.appendChild(swatch)
    item.append(cat.label)
    els.legend.appendChild(item)
  }
}

function matchesFilters(commander) {
  if (state.search) {
    if (!commander.name.toLowerCase().includes(state.search)) return false
  }
  if (state.activeCategories.size > 0) {
    const hasTag = commander.tags.some((t) => state.activeCategories.has(t))
    if (!hasTag) return false
  }
  if (state.activeColors.size > 0) {
    if (state.colorMode === 'exact') {
      const identity = commander.colorIdentity
      if (identity.length !== state.activeColors.size) return false
      if (!identity.every((c) => state.activeColors.has(c))) return false
    } else {
      const hasColor = commander.colorIdentity.some((c) => state.activeColors.has(c))
      if (!hasColor) return false
    }
  }
  return true
}

function commanderCard(commander) {
  const card = document.createElement('article')
  card.className = 'commander-card'

  if (commander.image) {
    const imageWrap = document.createElement('div')
    imageWrap.className = 'image-wrap'

    const img = document.createElement('img')
    img.src = commander.image
    img.alt = commander.name
    img.loading = 'lazy'
    imageWrap.appendChild(img)

    if (commander.backImage) {
      let showingBack = false
      const flipBtn = document.createElement('button')
      flipBtn.type = 'button'
      flipBtn.className = 'flip-btn'
      flipBtn.title = `Flip to see ${commander.backName}`
      flipBtn.setAttribute('aria-label', `Flip card to see ${commander.backName}`)
      flipBtn.textContent = '⟳'
      flipBtn.addEventListener('click', () => {
        showingBack = !showingBack
        img.src = showingBack ? commander.backImage : commander.image
        img.alt = showingBack ? commander.backName : commander.name
      })
      imageWrap.appendChild(flipBtn)
    }

    card.appendChild(imageWrap)
  }

  const body = document.createElement('div')
  body.className = 'body'

  const h3 = document.createElement('h3')
  h3.textContent = commander.name
  body.appendChild(h3)

  const manaRow = document.createElement('div')
  manaRow.className = 'mana-row'

  const mana = document.createElement('span')
  mana.className = 'mana-cost'
  mana.textContent = commander.manaCost || ''
  manaRow.appendChild(mana)

  if (commander.priceUsd != null) {
    const price = document.createElement('span')
    price.className = 'price-badge'
    price.textContent = `$${Number(commander.priceUsd).toFixed(2)}`
    manaRow.appendChild(price)
  }

  body.appendChild(manaRow)

  const tagRow = document.createElement('div')
  tagRow.className = 'tag-row'
  for (const tagId of commander.tags) {
    const cat = categoryById.get(tagId)
    if (!cat) continue
    const pill = document.createElement('span')
    pill.className = 'tag-pill'
    pill.textContent = cat.label
    pill.style.background = cat.color
    tagRow.appendChild(pill)
  }
  body.appendChild(tagRow)

  const summary = document.createElement('p')
  summary.className = 'summary'
  summary.textContent = commander.summary
  body.appendChild(summary)

  const links = document.createElement('div')
  links.className = 'card-links'

  const edhrecLink = document.createElement('a')
  edhrecLink.href = commander.edhrecUrl
  edhrecLink.target = '_blank'
  edhrecLink.rel = 'noopener'
  edhrecLink.textContent = 'EDHREC'
  links.appendChild(edhrecLink)

  const scryfallLink = document.createElement('a')
  scryfallLink.href = commander.scryfallUrl
  scryfallLink.target = '_blank'
  scryfallLink.rel = 'noopener'
  scryfallLink.textContent = 'Scryfall'
  links.appendChild(scryfallLink)

  body.appendChild(links)
  card.appendChild(body)
  return card
}

function render() {
  const filtered = commanders.filter(matchesFilters)
  els.cardGrid.innerHTML = ''
  for (const commander of filtered) {
    els.cardGrid.appendChild(commanderCard(commander))
  }
  els.emptyState.hidden = filtered.length > 0
  els.resultCount.textContent = `${filtered.length} of ${commanders.length} commanders`
}

els.searchBox.addEventListener('input', (e) => {
  state.search = e.target.value.trim().toLowerCase()
  render()
})

els.colorModeBtn.addEventListener('click', () => {
  state.colorMode = state.colorMode === 'any' ? 'exact' : 'any'
  updateColorModeBtn()
  render()
})

function updateColorModeBtn() {
  const isExact = state.colorMode === 'exact'
  els.colorModeBtn.textContent = isExact ? 'Match: Exactly selected' : 'Match: Any selected'
  els.colorModeBtn.setAttribute('aria-pressed', String(isExact))
  els.colorModeBtn.title = isExact
    ? 'Showing only commanders whose color identity is precisely the colors selected'
    : 'Showing commanders that include any of the selected colors'
}

els.clearFiltersBtn.addEventListener('click', () => {
  state.search = ''
  state.activeCategories.clear()
  state.activeColors.clear()
  state.colorMode = 'any'
  els.searchBox.value = ''
  els.categoryFilters.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'))
  els.colorFilters.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'))
  updateColorModeBtn()
  render()
})

async function init() {
  const res = await fetch('data/commanders.json')
  const data = await res.json()
  categories = data.categories
  commanders = data.commanders.sort((a, b) => a.name.localeCompare(b.name))
  categoryById = new Map(categories.map((c) => [c.id, c]))

  renderCategoryChips()
  renderColorChips()
  renderLegend()
  render()
}

init().catch((err) => {
  els.cardGrid.innerHTML = ''
  els.emptyState.hidden = false
  els.emptyState.textContent = `Couldn't load commander data: ${err.message}`
})

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {})
  })
}
