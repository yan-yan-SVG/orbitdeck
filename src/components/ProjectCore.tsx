import React, { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Project, ProjectStatus } from '../types'
import { PRIORITY_META, STATUS_META } from '../types'

type ProjectCoreProps = {
  projects: Project[]
  accent?: string
  onOpenProject: (id: string) => void
}

type OrbitNode = {
  id: string
  mesh: THREE.Mesh
  glow: THREE.Sprite
  material: THREE.MeshPhysicalMaterial
  radius: number
  phase: number
  speed: number
  y: number
  tilt: number
  baseScale: number
}

const STATUS_ORBIT: Record<ProjectStatus, { radius: number; speed: number; tilt: number }> = {
  active: { radius: 1.58, speed: 0.24, tilt: -0.42 },
  planning: { radius: 1.92, speed: 0.15, tilt: 0.36 },
  blocked: { radius: 2.2, speed: 0.09, tilt: 0.58 },
  paused: { radius: 2.38, speed: 0.055, tilt: -0.5 },
  done: { radius: 2.62, speed: 0.035, tilt: 0.22 },
  archived: { radius: 2.75, speed: 0.025, tilt: -0.2 }
}

const STATUS_PRIORITY: Record<ProjectStatus, number> = {
  blocked: 0,
  active: 1,
  planning: 2,
  paused: 3,
  done: 4,
  archived: 5
}

function hashString(value: string) {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 4294967295
}

function toThreeColor(value: string, fallback = '#7c8cff') {
  try {
    return new THREE.Color(value || fallback)
  } catch {
    return new THREE.Color(fallback)
  }
}

function safeAccent(value?: string) {
  if (!value) return '#7c8cff'
  try {
    return new THREE.Color(value)
  } catch {
    return new THREE.Color('#7c8cff')
  }
}

function dueLabel(project: Project) {
  if (!project.dueDate) return '没有截止日'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(`${project.dueDate}T00:00:00`)
  if (Number.isNaN(due.getTime())) return '没有截止日'
  const days = Math.round((due.getTime() - today.getTime()) / 86400000)
  if (days < 0) return `${-days} 天逾期`
  if (days === 0) return '今天到期'
  if (days === 1) return '明天到期'
  return `${days} 天后到期`
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.18, 'rgba(255,255,255,.92)')
    gradient.addColorStop(0.48, 'rgba(255,255,255,.22)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeNodeGeometry(status: ProjectStatus) {
  switch (status) {
    case 'active':
      return new THREE.CapsuleGeometry(0.105, 0.24, 5, 14)
    case 'planning':
      return new THREE.OctahedronGeometry(0.2, 0)
    case 'blocked':
      return new THREE.TetrahedronGeometry(0.25, 0)
    case 'paused':
      return new THREE.TorusGeometry(0.18, 0.052, 8, 28)
    case 'done':
      return new THREE.IcosahedronGeometry(0.17, 1)
    default:
      return new THREE.SphereGeometry(0.16, 20, 16)
  }
}

export function ProjectCore({ projects, accent, onOpenProject }: ProjectCoreProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const openProjectRef = useRef(onOpenProject)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  openProjectRef.current = onOpenProject

  const orderedProjects = useMemo(
    () =>
      [...projects]
        .filter((project) => !project.archived)
        .sort((a, b) => {
          const byStatus = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
          if (byStatus !== 0) return byStatus
          return b.progress - a.progress
        })
        .slice(0, 12),
    [projects]
  )

  const featured = hoveredId
    ? orderedProjects.find((project) => project.id === hoveredId) || orderedProjects[0]
    : orderedProjects[0]

  useEffect(() => {
    const host = hostRef.current
    if (!host || orderedProjects.length === 0) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      })
    } catch {
      setWebglUnavailable(true)
      return
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 60)
    const system = new THREE.Group()
    const core = new THREE.Group()
    scene.add(system)
    system.add(core)

    renderer.setClearColor(0x000000, 0)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.domElement.className = 'project-core__webgl'
    renderer.domElement.setAttribute('aria-hidden', 'true')
    host.replaceChildren(renderer.domElement)

    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = pmrem.fromScene(room, 0.035)
    scene.environment = environment.texture
    room.dispose?.()
    pmrem.dispose()

    const accentColor = safeAccent(accent)

    const ambient = new THREE.AmbientLight(0x8a9bcc, 0.6)
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.8)
    keyLight.position.set(3.8, 4.4, 5.5)
    const rimLight = new THREE.PointLight(accentColor, 22, 12, 1.8)
    rimLight.position.set(-3.2, 1.8, 2.4)
    const warmLight = new THREE.PointLight(0xffe6cc, 13, 10, 1.9)
    warmLight.position.set(3.3, -2.3, 1.5)
    scene.add(ambient, keyLight, rimLight, warmLight)

    const chromeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x80889d,
      metalness: 1,
      roughness: 0.17,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      iridescence: 0.22,
      iridescenceIOR: 1.3
    })
    const darkChromeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x151a24,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14
    })
    const accentMetal = new THREE.MeshPhysicalMaterial({
      color: accentColor,
      metalness: 0.72,
      roughness: 0.2,
      clearcoat: 0.7,
      emissive: accentColor,
      emissiveIntensity: 0.16
    })

    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.43, 2), darkChromeMaterial)
    const innerCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.245, 1),
      new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.82 })
    )
    const wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.65, 1),
      new THREE.MeshBasicMaterial({
        color: accentColor,
        wireframe: true,
        transparent: true,
        opacity: 0.13,
        depthWrite: false
      })
    )
    const sculpture = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.55, 0.105, 220, 24, 2, 3),
      chromeMaterial
    )
    sculpture.rotation.set(0.38, 0.2, -0.12)
    core.add(orb, innerCore, wire, sculpture)
    core.scale.setScalar(1.22)

    const rings: THREE.Mesh[] = []
    const ringSpecs = [
      { radius: 0.73, tube: 0.024, material: chromeMaterial, rotation: [0.3, 0, 0.2] as const },
      { radius: 0.89, tube: 0.018, material: accentMetal, rotation: [1.15, 0.2, 0.2] as const },
      { radius: 1.04, tube: 0.014, material: chromeMaterial, rotation: [0.4, 1.1, 0.5] as const }
    ]
    for (const spec of ringSpecs) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(spec.radius, spec.tube, 10, 180),
        spec.material
      )
      ring.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2])
      ring.userData.spin = (Math.random() - 0.5) * 0.09
      rings.push(ring)
      core.add(ring)
    }

    const glowTexture = makeGlowTexture()
    const coreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: accentColor,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
    coreGlow.scale.set(2.1, 2.1, 1)
    core.add(coreGlow)

    const orbitRadii = [...new Set(orderedProjects.map((project) => STATUS_ORBIT[project.status].radius))]
    const orbitTilts = new Map<number, number>()
    for (const project of orderedProjects) {
      orbitTilts.set(STATUS_ORBIT[project.status].radius, STATUS_ORBIT[project.status].tilt)
    }
    for (const radius of orbitRadii) {
      const points: THREE.Vector3[] = []
      for (let i = 0; i < 180; i += 1) {
        const angle = (i / 180) * Math.PI * 2
        points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius))
      }
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
      const line = new THREE.LineLoop(
        geometry,
        new THREE.LineDashedMaterial({
          color: radius < 2 ? 0xdce3ff : accentColor,
          transparent: true,
          opacity: radius < 2 ? 0.2 : 0.12,
          dashSize: 0.035,
          gapSize: 0.11,
          depthWrite: false
        })
      )
      line.computeLineDistances()
      system.add(line)
    }

    const pickables: THREE.Object3D[] = []
    const orbitNodes: OrbitNode[] = []
    const nodeGeometryCache = new Map<ProjectStatus, THREE.BufferGeometry>()

    orderedProjects.forEach((project, index) => {
      const orbit = STATUS_ORBIT[project.status]
      const seed = hashString(project.id)
      const color = toThreeColor(project.color)
      const baseScale = project.status === 'active' ? 1.2 : project.status === 'blocked' ? 0.94 : 0.98
      let geometry = nodeGeometryCache.get(project.status)
      if (!geometry) {
        geometry = makeNodeGeometry(project.status)
        nodeGeometryCache.set(project.status, geometry)
      }

      const material = new THREE.MeshPhysicalMaterial({
        color,
        metalness: project.status === 'paused' ? 0.38 : 0.62,
        roughness: project.status === 'paused' ? 0.4 : 0.29,
        clearcoat: 0.72,
        clearcoatRoughness: 0.16,
        envMapIntensity: 0.72,
        emissive: color,
        emissiveIntensity: project.status === 'active' ? 0.13 : 0.045
      })
      const mesh = new THREE.Mesh(geometry, material)
      const phase = index * 1.72 + seed * 1.7
      const y = (seed - 0.5) * 0.72 + (index % 2 === 0 ? 0.08 : -0.04)
      const radius = orbit.radius + (seed - 0.5) * 0.12
      const speed = orbit.speed * (0.82 + seed * 0.42)

      const tilt = orbit.tilt
      mesh.position.set(
        Math.cos(phase) * radius,
        Math.sin(phase) * Math.sin(tilt) * radius + y,
        Math.sin(phase) * Math.cos(tilt) * radius
      )
      mesh.rotation.set(seed * Math.PI, phase + Math.PI / 2, seed * 0.8)
      mesh.scale.setScalar(baseScale)
      mesh.userData.projectId = project.id
      mesh.userData.nodeRoot = true

      const hitTarget = new THREE.Mesh(
        new THREE.SphereGeometry(0.31, 12, 8),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      )
      hitTarget.userData.projectId = project.id
      mesh.add(hitTarget)
      pickables.push(hitTarget)

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color,
          transparent: true,
          opacity: project.status === 'active' ? 0.42 : project.status === 'paused' ? 0.12 : 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
      glow.scale.setScalar(project.status === 'active' ? 0.95 : 0.72)
      mesh.add(glow)

      system.add(mesh)
      orbitNodes.push({ id: project.id, mesh, glow, material, radius, phase, speed, y, tilt, baseScale })
    })

    let userRotX = 0.08
    let userRotY = -0.15
    let targetRotX = userRotX
    let targetRotY = userRotY
    let pointerX = 0
    let pointerY = 0
    let targetPointerX = 0
    let targetPointerY = 0
    let hovered = ''
    let dragging = false
    let dragDistance = 0
    let lastPointer = { x: 0, y: 0 }
    let frameId = 0
    let inView = true
    let disposed = false
    const clock = new THREE.Clock()
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2(2, 2)

    const setHover = (id: string | null) => {
      const next = id || ''
      if (hovered === next) return
      hovered = next
      setHoveredId(id)
      renderer.domElement.style.cursor = dragging ? 'grabbing' : id ? 'pointer' : 'grab'
    }

    const pickAt = (event: PointerEvent): string | null => {
      if (dragging && dragDistance > 5) return null
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(pickables, false)[0]
      const id = (hit?.object.userData.projectId as string | undefined) || null
      setHover(id)
      return id
    }

    const onPointerMove = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      targetPointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 2
      targetPointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 2
      if (dragging) {
        const dx = event.clientX - lastPointer.x
        const dy = event.clientY - lastPointer.y
        dragDistance += Math.abs(dx) + Math.abs(dy)
        targetRotY += dx * 0.006
        targetRotX = THREE.MathUtils.clamp(targetRotX + dy * 0.004, -0.58, 0.58)
        lastPointer = { x: event.clientX, y: event.clientY }
        renderer.domElement.style.cursor = 'grabbing'
      } else {
        pickAt(event)
      }
      if (reducedMotion) renderer.render(scene, camera)
    }

    const onPointerDown = (event: PointerEvent) => {
      dragging = true
      dragDistance = 0
      lastPointer = { x: event.clientX, y: event.clientY }
      renderer.domElement.setPointerCapture?.(event.pointerId)
      renderer.domElement.style.cursor = 'grabbing'
    }

    const onPointerUp = (event: PointerEvent) => {
      if (dragging && dragDistance <= 5) {
        const id = pickAt(event)
        if (id) openProjectRef.current(id)
      }
      dragging = false
      renderer.domElement.releasePointerCapture?.(event.pointerId)
      renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab'
    }

    const onPointerCancel = (event: PointerEvent) => {
      dragging = false
      dragDistance = 0
      renderer.domElement.releasePointerCapture?.(event.pointerId)
      setHover(null)
    }

    const onPointerLeave = () => {
      if (!dragging) {
        targetPointerX = 0
        targetPointerY = 0
        setHover(null)
      }
    }

    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    renderer.domElement.addEventListener('pointercancel', onPointerCancel)
    renderer.domElement.addEventListener('pointerleave', onPointerLeave)

    const resize = () => {
      const width = Math.max(1, host.clientWidth)
      const height = Math.max(1, host.clientHeight)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.position.z = Math.max(6.15, 3.02 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect))
      camera.position.y = 0.05
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
      if (reducedMotion) renderer.render(scene, camera)
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(host)
    resize()

    const render = () => {
      if (disposed) return
      const delta = Math.min(clock.getDelta(), 0.05)
      const time = clock.elapsedTime

      pointerX += (targetPointerX - pointerX) * Math.min(1, delta * 4.5)
      pointerY += (targetPointerY - pointerY) * Math.min(1, delta * 4.5)
      userRotX += (targetRotX - userRotX) * Math.min(1, delta * 5)
      userRotY += (targetRotY - userRotY) * Math.min(1, delta * 5)

      system.rotation.x = userRotX - pointerY * 0.035
      system.rotation.y = userRotY + Math.sin(time * 0.14) * 0.05 + pointerX * 0.055
      core.rotation.y = time * 0.12
      core.rotation.x = Math.sin(time * 0.34) * 0.09
      sculpture.rotation.x = 0.38 + Math.sin(time * 0.2) * 0.14
      sculpture.rotation.y = 0.2 + time * 0.09
      wire.rotation.y = -time * 0.16
      wire.rotation.z = time * 0.09
      for (const ring of rings) {
        ring.rotation.z += delta * (ring.userData.spin as number)
      }

      for (const node of orbitNodes) {
        const angle = node.phase + time * node.speed
        node.mesh.position.x = Math.cos(angle) * node.radius
        node.mesh.position.z = Math.sin(angle) * node.radius
        node.mesh.position.y = node.y + Math.sin(angle * 1.55 + node.phase) * 0.11
        node.mesh.rotation.y = -angle + Math.PI / 2
        node.mesh.rotation.x += delta * 0.07

        const isHovered = node.id === hovered
        const targetScale = node.baseScale * (isHovered ? 1.48 : 1)
        node.mesh.scale.x += (targetScale - node.mesh.scale.x) * Math.min(1, delta * 9)
        node.mesh.scale.y += (targetScale - node.mesh.scale.y) * Math.min(1, delta * 9)
        node.mesh.scale.z += (targetScale - node.mesh.scale.z) * Math.min(1, delta * 9)
        node.material.emissiveIntensity +=
          ((isHovered ? 0.62 : node.material.metalness > 0.7 ? 0.13 : 0.045) -
            node.material.emissiveIntensity) *
          Math.min(1, delta * 8)
        const glowTarget = isHovered ? 0.88 : node.glow.material.opacity > 0.3 ? 0.42 : 0.2
        node.glow.material.opacity += (glowTarget - node.glow.material.opacity) * Math.min(1, delta * 7)
      }

      renderer.render(scene, camera)
      frameId = requestAnimationFrame(render)
    }

    const start = () => {
      if (disposed || reducedMotion || frameId) return
      clock.getDelta()
      frameId = requestAnimationFrame(render)
    }
    const stop = () => {
      if (frameId) cancelAnimationFrame(frameId)
      frameId = 0
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting
        if (inView && !document.hidden) start()
        else stop()
      },
      { threshold: 0.06 }
    )
    observer.observe(host)

    const onVisibility = () => {
      if (document.hidden) stop()
      else if (inView) start()
    }
    document.addEventListener('visibilitychange', onVisibility)

    if (reducedMotion) {
      resize()
      renderer.render(scene, camera)
    } else {
      start()
    }

    return () => {
      disposed = true
      stop()
      observer.disconnect()
      resizeObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel)
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave)
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(material)) material.forEach((item) => item.dispose())
        else material?.dispose()
      })
      glowTexture.dispose()
      environment.texture.dispose()
      renderer.dispose()
      host.replaceChildren()
    }
  }, [orderedProjects, accent])

  if (orderedProjects.length === 0) return null

  return (
    <div className="project-core">
      <div ref={hostRef} className="project-core__canvas" />

      <div className="project-core__topology" aria-hidden="true">
        <span className="project-core__live" />
        <span>LIVE ORBITS</span>
        <span className="project-core__count">{String(orderedProjects.length).padStart(2, '0')}</span>
      </div>

      {!webglUnavailable ? (
        <>
          {featured && (
            <button
              type="button"
              className="project-core__readout"
              onClick={() => onOpenProject(featured.id)}
              aria-label={`打开项目：${featured.name}`}
            >
              <span className="project-core__readout-kicker">当前焦点</span>
              <span className="project-core__readout-title">
                <span className="project-core__node-dot" style={{ background: featured.color }} />
                {featured.name}
              </span>
              <span className="project-core__readout-meta">
                {STATUS_META[featured.status].label}
                <i />
                {featured.progress}% 完成
                <i />
                {dueLabel(featured)}
              </span>
              <span className="project-core__readout-track">
                <span style={{ width: `${featured.progress}%`, background: featured.color }} />
              </span>
              <span className="project-core__readout-action">
                <span>{featured.priority !== 'medium' ? PRIORITY_META[featured.priority].label : '打开项目'}</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>
          )}
          <div className="project-core__hint" aria-hidden="true">
            <span>拖拽旋转</span>
            <span>悬停识别</span>
            <span>点击打开</span>
          </div>
        </>
      ) : (
        <div className="project-core__fallback" aria-label="项目轨道静态视图">
          <div className="project-core__fallback-ring project-core__fallback-ring--a" />
          <div className="project-core__fallback-ring project-core__fallback-ring--b" />
          <div className="project-core__fallback-ring project-core__fallback-ring--c" />
          <div className="project-core__fallback-core" />
          {orderedProjects.map((project, index) => {
            const angle = (index / orderedProjects.length) * Math.PI * 2 - Math.PI / 2
            const radius = 34 + (index % 3) * 8
            return (
              <button
                key={project.id}
                type="button"
                className="project-core__fallback-node"
                title={`${project.name} · ${project.progress}%`}
                onClick={() => onOpenProject(project.id)}
                style={{
                  left: `${50 + Math.cos(angle) * radius}%`,
                  top: `${50 + Math.sin(angle) * radius * 0.64}%`,
                  background: project.color
                }}
              />
            )
          })}
        </div>
      )}

      <div className="sr-only" aria-label="可访问的项目轨道列表">
        {orderedProjects.map((project) => (
          <button key={project.id} type="button" onClick={() => onOpenProject(project.id)}>
            {project.name}，{STATUS_META[project.status].label}，进度 {project.progress}%
          </button>
        ))}
      </div>
    </div>
  )
}
