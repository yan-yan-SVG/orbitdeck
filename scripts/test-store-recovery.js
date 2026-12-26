'use strict'

const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { Store, defaultState, normalizeProject } = require('../electron/store')

function makeDir(label) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `orbitdeck-${label}-`))
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8')
}

function withProject(name) {
  const state = defaultState()
  state.projects = [normalizeProject({ id: `prj-${name}`, name })]
  return state
}

const roots = []

try {
  {
    const dir = makeDir('normal')
    roots.push(dir)
    const file = path.join(dir, 'orbitdeck-data.json')
    writeJson(file, withProject('normal'))
    const store = new Store(file)
    assert.equal(store.loadError, null)
    assert.equal(store.state.projects.length, 1)
    assert.ok(fs.existsSync(path.join(dir, 'orbitdeck-recovery.json')))
  }

  {
    const dir = makeDir('backup')
    roots.push(dir)
    const file = path.join(dir, 'orbitdeck-data.json')
    fs.writeFileSync(file, '{broken', 'utf8')
    writeJson(path.join(dir, 'backups', 'orbitdeck-2026-01-02.json'), defaultState())
    writeJson(path.join(dir, 'backups', 'orbitdeck-2026-01-01.json'), withProject('backup'))
    const store = new Store(file)
    assert.equal(store.loadError, null)
    assert.equal(store.state.projects[0].name, 'backup')
  }

  {
    const dir = makeDir('recovery')
    roots.push(dir)
    const file = path.join(dir, 'orbitdeck-data.json')
    writeJson(path.join(dir, 'orbitdeck-recovery.json'), withProject('recovery'))
    const store = new Store(file)
    assert.equal(store.loadError, null)
    assert.equal(store.state.projects[0].name, 'recovery')
  }

  {
    const dir = makeDir('empty-reset')
    roots.push(dir)
    const file = path.join(dir, 'orbitdeck-data.json')
    writeJson(file, defaultState())
    writeJson(path.join(dir, 'orbitdeck-recovery.json'), withProject('too-old'))
    const store = new Store(file)
    assert.equal(store.loadError, null)
    assert.equal(store.state.projects.length, 0)
  }

  {
    const dir = makeDir('restore-empty')
    roots.push(dir)
    const file = path.join(dir, 'orbitdeck-data.json')
    writeJson(file, defaultState())
    writeJson(path.join(dir, 'orbitdeck-recovery.json'), withProject('restore-me'))
    const store = new Store(file)
    assert.equal(store.state.projects.length, 0)
    const health = store.health()
    assert.equal(health.main.projects, 0)
    assert.equal(health.recovery.projects, 1)
    const restored = store.restoreBestSnapshot()
    assert.ok(restored)
    assert.equal(restored.projects[0].name, 'restore-me')
    assert.equal(new Store(file).state.projects[0].name, 'restore-me')
  }

  {
    const dir = makeDir('restore-backup')
    roots.push(dir)
    const file = path.join(dir, 'orbitdeck-data.json')
    writeJson(file, defaultState())
    writeJson(path.join(dir, 'backups', 'orbitdeck-2026-02-01.json'), withProject('backup-restore'))
    const store = new Store(file)
    const health = store.health()
    assert.equal(health.backup.projects, 1)
    const restored = store.restoreBestSnapshot()
    assert.ok(restored)
    assert.equal(restored.projects[0].name, 'backup-restore')
  }

  {
    const dir = makeDir('unreadable')
    roots.push(dir)
    const file = path.join(dir, 'orbitdeck-data.json')
    fs.mkdirSync(file)
    const store = new Store(file)
    assert.ok(store.loadError)
    assert.ok(fs.statSync(file).isDirectory())
  }

  console.log('store recovery tests passed')
} finally {
  for (const dir of roots) {
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch (_) {
      /* ignore */
    }
  }
}
