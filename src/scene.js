import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js'
import { buildTargets, CAMERA_VIEWS, LAYOUTS } from './layouts.js'
import { netWorthTier, formatMoney, countryFlag } from './data.js'

function createElement(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function createTile(person) {
  const tier = netWorthTier(person.netWorth)
  const tile = createElement('div', `tile tile-${tier}`)

  const head = createElement('div', 'tile-head')
  head.appendChild(createElement('span', 'tile-rank', `#${String(person.id).padStart(3, '0')}`))
  head.appendChild(createElement('span', 'tile-flag', countryFlag(person.country)))
  tile.appendChild(head)

  const avatar = createElement('div', 'tile-avatar')
  avatar.appendChild(createElement('span', 'tile-initials', initials(person.name)))

  if (person.photo) {
    const image = document.createElement('img')
    image.alt = person.name
    image.loading = 'lazy'
    image.decoding = 'async'
    image.src = person.photo
    image.addEventListener('error', () => image.remove())
    avatar.appendChild(image)
  }
  tile.appendChild(avatar)

  tile.appendChild(createElement('div', 'tile-name', person.name))
  tile.appendChild(createElement('div', 'tile-worth', formatMoney(person.netWorth)))
  tile.appendChild(
    createElement(
      'div',
      'tile-meta',
      [person.age, person.country, person.interest].filter(Boolean).join(' · '),
    ),
  )

  return tile
}

export function createScene({ container, people, initialLayout = 'Table' }) {
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 20000)
  camera.position.set(...CAMERA_VIEWS.Table.position)

  const scene = new THREE.Scene()

  const renderer = new CSS3DRenderer()
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.domElement.style.position = 'fixed'
  renderer.domElement.style.inset = '0'
  container.appendChild(renderer.domElement)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.55
  controls.zoomSpeed = 0.7
  controls.minDistance = 900
  controls.maxDistance = 9000
  controls.target.set(0, 0, 0)

  const objects = people.map((person) => {
    const object = new CSS3DObject(createTile(person))
    object.userData.target = new THREE.Vector3()
    scene.add(object)
    return object
  })

  const startTargets = buildTargets(initialLayout, objects.length)
  objects.forEach((object, index) => {
    object.userData.target.copy(startTargets[index])
    object.position.copy(startTargets[index])
  })

  let currentLayout = initialLayout
  let cameraTween = null
  const clock = new THREE.Clock()

  function fittedView(layout) {
    const view = CAMERA_VIEWS[layout]
    const position = new THREE.Vector3(...view.position)
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const worldHeight = 2 * position.length() * tan
    const worldWidth = worldHeight * camera.aspect
    let factor = 1
    if (view.width && worldWidth < view.width) factor = Math.max(factor, view.width / worldWidth)
    if (view.height && worldHeight < view.height) {
      factor = Math.max(factor, view.height / worldHeight)
    }
    return {
      position: position.multiplyScalar(factor),
      target: new THREE.Vector3(...view.target),
    }
  }

  function applyLayout(layout) {
    const targets = buildTargets(layout, objects.length)
    objects.forEach((object, index) => {
      object.userData.target.copy(targets[index])
    })

    const view = fittedView(layout)
    cameraTween = {
      from: camera.position.clone(),
      to: view.position,
      targetFrom: controls.target.clone(),
      targetTo: view.target,
      t: 0,
    }
    controls.enabled = false
    currentLayout = layout
  }

  function animate() {
    const delta = Math.min(clock.getDelta(), 0.05)

    objects.forEach((object) => {
      object.position.lerp(object.userData.target, 1 - Math.pow(0.02, delta))
    })

    if (cameraTween) {
      cameraTween.t = Math.min(1, cameraTween.t + delta / 1.1)
      const eased = 1 - Math.pow(1 - cameraTween.t, 3)
      camera.position.lerpVectors(cameraTween.from, cameraTween.to, eased)
      controls.target.lerpVectors(cameraTween.targetFrom, cameraTween.targetTo, eased)
      if (cameraTween.t >= 1) {
        cameraTween = null
        controls.enabled = true
      }
    }

    controls.update()
    renderer.render(scene, camera)
    requestAnimationFrame(animate)
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  }

  window.addEventListener('resize', resize)

  const startView = fittedView(initialLayout)
  camera.position.copy(startView.position)
  controls.target.copy(startView.target)
  controls.update()

  animate()

  return {
    setLayout: applyLayout,
    getLayout: () => currentLayout,
    layouts: LAYOUTS,
    dispose() {
      window.removeEventListener('resize', resize)
      controls.dispose()
      renderer.domElement.remove()
    },
  }
}
