import * as THREE from 'three'

export const LAYOUTS = ['Table', 'Sphere', 'Helix', 'Grid']

const TABLE_COLS = 20
const TABLE_ROWS = 10
const TABLE_SPACING_X = 148
const TABLE_SPACING_Y = 178

const SPHERE_RADIUS = 1050

const HELIX_RADIUS = 720
const HELIX_VERTICAL = 9
const HELIX_ANGLE = 0.155

const GRID_X = 5
const GRID_Y = 4
const GRID_Z = 10
const GRID_SPACING_X = 200
const GRID_SPACING_Y = 220
const GRID_SPACING_Z = 200

export const CAMERA_VIEWS = {
  Table: { position: [0, 0, 3100], target: [0, 0, 0], width: 3300, height: 1950 },
  Sphere: { position: [0, 0, 3800], target: [0, 0, 0], width: 2300, height: 2300 },
  Helix: { position: [0, 0, 3600], target: [0, 0, 0], width: 1800, height: 2450 },
  Grid: { position: [1850, 1350, 2500], target: [0, 0, 0], width: 2200, height: 2100 },
}

function tablePosition(index) {
  const col = index % TABLE_COLS
  const row = Math.floor(index / TABLE_COLS) % TABLE_ROWS
  return [
    (col - (TABLE_COLS - 1) / 2) * TABLE_SPACING_X,
    ((TABLE_ROWS - 1) / 2 - row) * TABLE_SPACING_Y,
    0,
  ]
}

function spherePosition(index, total) {
  const phi = Math.acos(-1 + (2 * index) / total)
  const theta = Math.sqrt(total * Math.PI) * phi
  return [
    SPHERE_RADIUS * Math.cos(theta) * Math.sin(phi),
    SPHERE_RADIUS * Math.sin(theta) * Math.sin(phi),
    SPHERE_RADIUS * Math.cos(phi),
  ]
}

function helixPosition(index, total) {
  const strand = index % 2
  const step = Math.floor(index / 2)
  const angle = step * HELIX_ANGLE + (strand === 0 ? 0 : Math.PI)
  const y = (index - (total - 1) / 2) * HELIX_VERTICAL
  return [
    HELIX_RADIUS * Math.cos(angle),
    y,
    HELIX_RADIUS * Math.sin(angle),
  ]
}

function gridPosition(index) {
  const x = index % GRID_X
  const y = Math.floor(index / GRID_X) % GRID_Y
  const z = Math.floor(index / (GRID_X * GRID_Y))
  return [
    (x - (GRID_X - 1) / 2) * GRID_SPACING_X,
    ((GRID_Y - 1) / 2 - y) * GRID_SPACING_Y,
    (z - (GRID_Z - 1) / 2) * GRID_SPACING_Z,
  ]
}

export function buildTargets(layout, total) {
  const targets = []
  for (let index = 0; index < total; index++) {
    let position
    if (layout === 'Table') position = tablePosition(index)
    else if (layout === 'Sphere') position = spherePosition(index, total)
    else if (layout === 'Helix') position = helixPosition(index, total)
    else position = gridPosition(index)
    targets.push(new THREE.Vector3(...position))
  }
  return targets
}
