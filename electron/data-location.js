'use strict'

const fs = require('fs')
const path = require('path')

const DATA_FILE = 'orbitdeck-data.json'
const RECOVERY_FILE = 'orbitdeck-recovery.json'
const INIT_MARKER = '.orbitdeck-initialized'

function timestamp() {
  return new Date().toISOString()
}

function statSafe(file) {
  try {
    return fs.statSync(file)
  } catch (_) {
    return null
  }
}

function readStateSummary(file) {
  const stat = statSafe(file)
  if (!stat || !stat.isFile()) {
    return {
      file,
      exists: false,
      size: 0,
      mtime: null,
      projects: 0,
      tasks: 0,
      logs: 0,
      updatedAt: null,
      empty: true
    }
  }
  try {
    const state = JSON.parse(fs.readFileSync(file, 'utf8'))
    const projects = Array.isArray(state.projects) ? state.projects.length : 0
    const tasks = Array.isArray(state.tasks) ? state.tasks.length : 0
    const logs = Array.isArray(state.logs) ? state.logs.length : 0
    return {
      file,
      exists: true,
      size: stat.size,
      mtime: stat.mtime.toISOString(),
      projects,
      tasks,
      logs,
      updatedAt: typeof state.updatedAt === 'string' ? state.updatedAt : null,
      empty: projects === 0 && tasks === 0 && logs === 0
    }
  } catch (err) {
    return {
      file,
      exists: true,
      size: stat.size,
      mtime: stat.mtime.toISOString(),
      projects: 0,
      tasks: 0,
      logs: 0,
      updatedAt: null,
      empty: true,
      error: err.message
    }
  }
}

function candidateTime(info) {
  const parsed = Date.parse(info.updatedAt || info.mtime || '')
  return Number.isFinite(parsed) ? parsed : 0
}

function copyStateFile(source, target) {
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const tmp = `${target}.migrate-${process.pid}.tmp`
  fs.copyFileSync(source, tmp)
  fs.renameSync(tmp, target)
}

function jsonFiles(dir) {
  try {
    return fs
      .readdirSync(dir)
      .filter((name) => name.toLowerCase().endsWith('.json'))
      .map((name) => path.join(dir, name))
  } catch (_) {
    return []
  }
}

function copyMissingJsonFiles(sourceDir, targetDir) {
  const files = jsonFiles(sourceDir)
  if (!files.length) return 0
  let copied = 0
  fs.mkdirSync(targetDir, { recursive: true })
  for (const source of files) {
    const target = path.join(targetDir, path.basename(source))
    try {
      fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL)
      copied += 1
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err
    }
  }
  return copied
}

function appendDiagnostics(dir, payload) {
  const file = path.join(dir, 'diagnostics.log')
  try {
    fs.mkdirSync(dir, { recursive: true })
    const info = statSafe(file)
    if (info && info.size > 2 * 1024 * 1024) {
      fs.renameSync(file, path.join(dir, 'diagnostics.old.log'))
    }
    fs.appendFileSync(file, `${JSON.stringify(payload)}\n`, 'utf8')
  } catch (_) {
    /* diagnostics must never block startup */
  }
  return file
}

/**
 * 用户数据默认放在安装盘根目录的 OrbitDeckData（例如 D:\OrbitDeckData）。
 * 该目录不属于 AppData，不受 MSIX / 安全软件对 %APPDATA% 的隔离影响。
 * C 盘安装时退回到“文档\OrbitDeck数据”，避免写入 Program Files。
 */
function resolveDataDir({ userDataDir, exePath, documentsDir, env = process.env }) {
  const override = env && env.ORBITDECK_DATA_DIR
  if (override && override.trim()) return path.resolve(override.trim())

  const exeRoot = path.parse(path.resolve(exePath || process.execPath)).root
  const drive = exeRoot.replace(/[\\/]+$/, '')
  if (drive && drive.toLowerCase() !== 'c:') return path.join(exeRoot, 'OrbitDeckData')
  if (documentsDir) return path.join(documentsDir, 'OrbitDeck数据')

  const fallbackRoot = path.parse(path.resolve(userDataDir)).root
  return path.join(fallbackRoot, 'OrbitDeckData')
}

/**
 * 建立稳定的数据目录，并在首次运行时从旧 AppData / 恢复快照 / 用户备份
 * 中选择最新的一份非空数据迁入。旧文件只读保留，不删除。
 */
function prepareDataDir({
  userDataDir,
  exePath,
  documentsDir,
  version = 'unknown',
  argv = [],
  env = process.env
}) {
  const dataDir = resolveDataDir({ userDataDir, exePath, documentsDir, env })
  fs.mkdirSync(dataDir, { recursive: true })

  const dataFile = path.join(dataDir, DATA_FILE)
  const recoveryFile = path.join(dataDir, RECOVERY_FILE)
  const markerFile = path.join(dataDir, INIT_MARKER)
  const legacyFile = path.join(userDataDir, DATA_FILE)
  const legacyRecovery = path.join(userDataDir, RECOVERY_FILE)
  const legacyBackups = path.join(userDataDir, 'backups')
  const dataBackups = path.join(dataDir, 'backups')
  const documentsBackups = documentsDir ? path.join(documentsDir, 'OrbitDeck数据备份') : null
  const initialized = fs.existsSync(markerFile)

  const before = readStateSummary(dataFile)
  let migratedFrom = null
  let recoverySource = null
  let action = 'use-existing'

  // 数据目录首次建立时才迁移。初始化标记存在后，即使用户主动清空或删除了
  // 主数据，也不再把旧 AppData 中的数据“复活”回来。
  const shouldMigrate = !initialized && (!before.exists || before.empty)
  const candidates = shouldMigrate
    ? [
        readStateSummary(legacyFile),
        readStateSummary(legacyRecovery),
        readStateSummary(recoveryFile),
        ...(documentsBackups ? jsonFiles(documentsBackups).map(readStateSummary) : []),
        ...jsonFiles(dataBackups).map(readStateSummary),
        ...jsonFiles(legacyBackups).map(readStateSummary)
      ]
        .filter((info) => info.exists && !info.empty && !info.error)
        .sort((a, b) => candidateTime(b) - candidateTime(a))
    : []

  if (candidates.length) {
    copyStateFile(candidates[0].file, dataFile)
    migratedFrom = candidates[0].file
    action = 'migrated'
  }

  let recovery = readStateSummary(recoveryFile)
  if (recovery.empty) {
    // 恢复快照选择最新的一份非空快照；旧主文件、旧恢复快照、备份都可作为来源。
    const recoveryCandidates = [
      readStateSummary(dataFile),
      readStateSummary(legacyRecovery),
      ...(documentsBackups ? jsonFiles(documentsBackups).map(readStateSummary) : []),
      ...jsonFiles(dataBackups).map(readStateSummary),
      ...jsonFiles(legacyBackups).map(readStateSummary)
    ]
      .filter((info) => info.exists && !info.empty && !info.error)
      .sort((a, b) => candidateTime(b) - candidateTime(a))
    if (recoveryCandidates.length) {
      recoverySource = recoveryCandidates[0].file
      copyStateFile(recoverySource, recoveryFile)
    }
  }

  let copiedBackups = 0
  for (const sourceDir of [documentsBackups, legacyBackups]) {
    if (!sourceDir) continue
    try {
      copiedBackups += copyMissingJsonFiles(sourceDir, dataBackups)
    } catch (_) {
      /* 备份复制失败不应阻塞启动 */
    }
  }

  try {
    if (!fs.existsSync(markerFile)) fs.writeFileSync(markerFile, `${timestamp()}\n`, 'utf8')
  } catch (_) {
    /* ignore */
  }

  const summary = readStateSummary(dataFile)
  const legacy = readStateSummary(legacyFile)
  const recoverySummary = readStateSummary(recoveryFile)
  const record = {
    at: timestamp(),
    version,
    exePath,
    argv,
    userDataDir,
    appData: env && env.APPDATA ? env.APPDATA : null,
    dataDir,
    dataFile,
    action,
    migratedFrom,
    recoverySource,
    copiedBackups,
    initialized,
    migratedCandidates: candidates.slice(0, 8).map((info) => ({
      file: info.file,
      projects: info.projects,
      tasks: info.tasks,
      logs: info.logs,
      updatedAt: info.updatedAt,
      mtime: info.mtime
    })),
    canonical: summary,
    legacy,
    recovery: recoverySummary,
    session: {
      username: env && env.USERNAME ? env.USERNAME : null,
      userdomain: env && env.USERDOMAIN ? env.USERDOMAIN : null,
      sessionname: env && env.SESSIONNAME ? env.SESSIONNAME : null,
      appdata: env && env.APPDATA ? env.APPDATA : null,
      localappdata: env && env.LOCALAPPDATA ? env.LOCALAPPDATA : null
    }
  }
  const diagnosticsPath = appendDiagnostics(dataDir, record)

  return {
    dataDir,
    file: dataFile,
    migratedFrom,
    recoverySource,
    action,
    summary,
    legacy,
    diagnosticsPath
  }
}

module.exports = {
  DATA_FILE,
  RECOVERY_FILE,
  readStateSummary,
  resolveDataDir,
  prepareDataDir
}
