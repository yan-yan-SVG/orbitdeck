'use strict'

const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const {
  DATA_FILE,
  RECOVERY_FILE,
  prepareDataDir,
  resolveDataDir
} = require('../electron/data-location')

function makeDir(label) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `orbitdeck-location-${label}-`))
}

function state(count, prefix, updatedAt) {
  return {
    projects: Array.from({ length: count }, (_, i) => ({ id: `${prefix}-p${i}`, name: `${prefix}-${i}` })),
    tasks: [],
    logs: [],
    updatedAt
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8')
}

function counts(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8')).projects.length
}

const roots = []

try {
  assert.equal(
    resolveDataDir({
      userDataDir: 'C:\\Users\\tester\\AppData\\Roaming\\OrbitDeck',
      exePath: 'D:\\OrbitDeck\\OrbitDeck.exe',
      documentsDir: 'C:\\Users\\tester\\Documents',
      env: {}
    }),
    'D:\\OrbitDeckData'
  )

  assert.equal(
    resolveDataDir({
      userDataDir: 'C:\\Users\\tester\\AppData\\Roaming\\OrbitDeck',
      exePath: 'C:\\Program Files\\OrbitDeck\\OrbitDeck.exe',
      documentsDir: 'C:\\Users\\tester\\Documents',
      env: {}
    }),
    'C:\\Users\\tester\\Documents\\OrbitDeck数据'
  )

  const overrideDir = path.join(os.tmpdir(), 'orbitdeck-custom-location')
  assert.equal(
    resolveDataDir({
      userDataDir: 'C:\\Users\\tester\\AppData\\Roaming\\OrbitDeck',
      exePath: 'D:\\OrbitDeck\\OrbitDeck.exe',
      documentsDir: 'C:\\Users\\tester\\Documents',
      env: { ORBITDECK_DATA_DIR: overrideDir }
    }),
    path.resolve(overrideDir)
  )

  {
    const root = makeDir('latest')
    roots.push(root)
    const userDataDir = path.join(root, 'AppData', 'OrbitDeck')
    const documentsDir = path.join(root, 'Documents')
    const dataDir = path.join(root, 'StableData')
    const legacyFile = path.join(userDataDir, DATA_FILE)
    const legacyBackups = path.join(userDataDir, 'backups')
    const documentsBackups = path.join(documentsDir, 'OrbitDeck数据备份')

    writeJson(legacyFile, state(1, 'legacy-main', '2026-03-01T00:00:00.000Z'))
    writeJson(path.join(legacyBackups, 'orbitdeck-old.json'), state(2, 'legacy-backup', '2026-03-02T00:00:00.000Z'))
    writeJson(
      path.join(documentsBackups, 'orbitdeck-data-newest.json'),
      state(3, 'documents-newest', '2026-03-03T00:00:00.000Z')
    )
    fs.writeFileSync(path.join(documentsBackups, 'broken.json'), '{broken', 'utf8')

    const prepared = prepareDataDir({
      userDataDir,
      exePath: 'D:\\OrbitDeck\\OrbitDeck.exe',
      documentsDir,
      version: 'test',
      argv: ['OrbitDeck.exe'],
      env: { ORBITDECK_DATA_DIR: dataDir }
    })

    assert.equal(prepared.action, 'migrated')
    assert.equal(prepared.file, path.join(dataDir, DATA_FILE))
    assert.equal(prepared.summary.projects, 3)
    assert.equal(counts(path.join(dataDir, DATA_FILE)), 3)
    assert.equal(counts(path.join(dataDir, RECOVERY_FILE)), 3)
    assert.ok(fs.existsSync(path.join(dataDir, '.orbitdeck-initialized')))
    assert.ok(fs.existsSync(path.join(dataDir, 'backups', 'orbitdeck-old.json')))
    assert.ok(fs.existsSync(path.join(dataDir, 'backups', 'orbitdeck-data-newest.json')))
    assert.ok(fs.existsSync(prepared.diagnosticsPath))
    const lastLine = fs.readFileSync(prepared.diagnosticsPath, 'utf8').trim().split(/\r?\n/).pop()
    assert.equal(JSON.parse(lastLine).canonical.projects, 3)

    // 初始化后主文件为空代表用户明确重置，不能因为旧数据还在就自动复活。
    writeJson(path.join(dataDir, DATA_FILE), state(0, 'empty', '2026-03-04T00:00:00.000Z'))
    writeJson(path.join(documentsBackups, 'orbitdeck-newer.json'), state(9, 'should-not-win', '2026-03-05T00:00:00.000Z'))
    const second = prepareDataDir({
      userDataDir,
      exePath: 'D:\\OrbitDeck\\OrbitDeck.exe',
      documentsDir,
      version: 'test',
      env: { ORBITDECK_DATA_DIR: dataDir }
    })
    assert.equal(second.action, 'use-existing')
    assert.equal(second.summary.projects, 0)
    assert.equal(counts(path.join(dataDir, DATA_FILE)), 0)
  }

  {
    const root = makeDir('recovery')
    roots.push(root)
    const userDataDir = path.join(root, 'AppData', 'OrbitDeck')
    const documentsDir = path.join(root, 'Documents')
    const dataDir = path.join(root, 'StableData')

    fs.mkdirSync(userDataDir, { recursive: true })
    fs.writeFileSync(path.join(userDataDir, DATA_FILE), '{broken', 'utf8')
    writeJson(path.join(userDataDir, RECOVERY_FILE), state(4, 'recovery-main', '2026-04-01T00:00:00.000Z'))

    const prepared = prepareDataDir({
      userDataDir,
      exePath: 'C:\\Program Files\\OrbitDeck\\OrbitDeck.exe',
      documentsDir,
      version: 'test',
      env: { ORBITDECK_DATA_DIR: dataDir }
    })

    assert.equal(prepared.summary.projects, 4)
    assert.equal(counts(path.join(dataDir, DATA_FILE)), 4)
    assert.equal(counts(path.join(dataDir, RECOVERY_FILE)), 4)
  }

  {
    const root = makeDir('canonical-recovery')
    roots.push(root)
    const userDataDir = path.join(root, 'AppData', 'OrbitDeck')
    const documentsDir = path.join(root, 'Documents')
    const dataDir = path.join(root, 'StableData')
    writeJson(path.join(dataDir, RECOVERY_FILE), state(5, 'partial-target', '2026-05-01T00:00:00.000Z'))

    const prepared = prepareDataDir({
      userDataDir,
      exePath: 'D:\\OrbitDeck\\OrbitDeck.exe',
      documentsDir,
      version: 'test',
      env: { ORBITDECK_DATA_DIR: dataDir }
    })

    assert.equal(prepared.summary.projects, 5)
    assert.equal(prepared.action, 'migrated')
  }

  console.log('data location tests passed')
} finally {
  for (const dir of roots) {
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch (_) {
      /* ignore */
    }
  }
}
