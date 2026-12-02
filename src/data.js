import bundledCsv from './data.csv?raw'
import { config } from './config.js'

export function parseCsv(text) {
  const clean = String(text).replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i]
    const next = clean[i + 1]

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"'
        i++
      } else if (char === '"') {
        inQuotes = false
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char === '\r') {
      if (next !== '\n') {
        row.push(field)
        rows.push(row)
        row = []
        field = ''
      }
    } else {
      field += char
    }
  }

  if (field.length || row.length) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter((entry) => entry.some((value) => value.trim() !== ''))
}

function parseMoney(value) {
  const number = Number(String(value).replace(/[^0-9.-]/g, ''))
  return Number.isFinite(number) ? number : 0
}

function normaliseKey(key) {
  return String(key).trim().toLowerCase().replace(/\s+/g, '')
}

function rowsToPeople(rows) {
  if (!rows.length) return []
  const header = rows[0].map(normaliseKey)
  const index = (name) => header.indexOf(normaliseKey(name))

  const keys = {
    name: index('Name'),
    photo: index('Photo'),
    age: index('Age'),
    country: index('Country'),
    interest: index('Interest'),
    netWorth: index('Net Worth'),
  }

  return rows
    .slice(1)
    .map((row, position) => {
      const take = (key) =>
        keys[key] >= 0 && row[keys[key]] != null ? String(row[keys[key]]).trim() : ''
      return {
        id: position + 1,
        name: take('name') || `Person ${position + 1}`,
        photo: take('photo'),
        age: take('age'),
        country: take('country'),
        interest: take('interest'),
        netWorth: parseMoney(take('netWorth')),
      }
    })
    .filter((person) => person.netWorth > 0 || person.name)
}

function sheetCsvUrl(sheetId, sheetName, gid) {
  if (/^https?:\/\//i.test(sheetId)) {
    if (sheetId.includes('output=csv')) return sheetId
    return `${sheetId}${sheetId.includes('?') ? '&' : '?'}output=csv`
  }
  if (sheetId.startsWith('2PACX')) {
    return `https://docs.google.com/spreadsheets/d/e/${sheetId}/pub?output=csv`
  }
  const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv`
  if (gid) return `${base}&gid=${encodeURIComponent(gid)}`
  return `${base}&sheet=${encodeURIComponent(sheetName)}`
}

async function apiError(response) {
  try {
    const body = await response.json()
    return body?.error?.message || body?.error?.status || ''
  } catch {
    return ''
  }
}

async function fetchPublicSheet() {
  let response
  try {
    response = await fetch(sheetCsvUrl(config.sheetId, config.sheetName, config.sheetGid))
  } catch {
    throw new Error('public CSV blocked (sheet is probably not link-shared)')
  }
  if (!response.ok) throw new Error(`public CSV responded ${response.status}`)
  const text = await response.text()
  if (/^\s*</.test(text)) throw new Error('sheet is private (sign-in page returned)')
  const people = rowsToPeople(parseCsv(text))
  if (!people.length) throw new Error('sheet contains no rows')
  return people
}

async function fetchSheetWithToken(accessToken) {
  const headers = { Authorization: `Bearer ${accessToken}` }
  const id = encodeURIComponent(config.sheetId)

  let range = 'A:Z'
  if (config.sheetGid) {
    const metaResponse = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=sheets.properties`,
      { headers },
    )
    if (!metaResponse.ok) {
      const detail = await apiError(metaResponse)
      throw new Error(
        `Sheets API metadata responded ${metaResponse.status}${detail ? `: ${detail}` : ''}`,
      )
    }
    const meta = await metaResponse.json()
    const tab = meta.sheets?.find(
      (sheet) => String(sheet.properties?.sheetId) === String(config.sheetGid),
    )
    if (tab?.properties?.title) {
      range = `'${tab.properties.title.replace(/'/g, "''")}'`
    }
  } else if (config.sheetName) {
    range = config.sheetName
  }

  const valuesResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(range)}?majorDimension=ROWS`,
    { headers },
  )
  if (!valuesResponse.ok) {
    const detail = await apiError(valuesResponse)
    throw new Error(
      `Sheets API values responded ${valuesResponse.status}${detail ? `: ${detail}` : ''}`,
    )
  }
  const payload = await valuesResponse.json()
  const people = rowsToPeople(payload.values || [])
  if (!people.length) throw new Error('sheet contains no rows')
  return people
}

export async function loadPeople({ accessToken = '', allowBundled = true } = {}) {
  const errors = []

  if (config.sheetId) {
    try {
      return { people: await fetchPublicSheet(), source: 'Google Sheet' }
    } catch (error) {
      errors.push(error.message)
    }

    if (accessToken) {
      try {
        return { people: await fetchSheetWithToken(accessToken), source: 'Google Sheet (OAuth)' }
      } catch (error) {
        errors.push(error.message)
      }
    }
  }

  if (allowBundled) {
    return {
      people: rowsToPeople(parseCsv(bundledCsv)),
      source: 'Bundled CSV',
      warning: errors.join(' · '),
    }
  }

  throw new Error(errors.join(' · ') || 'No Google Sheet configured')
}

export function netWorthTier(netWorth) {
  if (netWorth < 100000) return 'red'
  if (netWorth > 200000) return 'green'
  return 'orange'
}

export function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)
}

const FLAGS = { CN: '🇨🇳', IN: '🇮🇳', MY: '🇲🇾', US: '🇺🇸' }

export function countryFlag(code) {
  if (!code) return ''
  if (FLAGS[code]) return FLAGS[code]
  if (code.length !== 2) return code
  return String.fromCodePoint(
    ...code
      .toUpperCase()
      .split('')
      .map((char) => 127397 + char.charCodeAt(0)),
  )
}
