'use strict'

const fs = require('fs')
const path = require('path')

function isFile(file) {
  try {
    return fs.statSync(file).isFile()
  } catch (_) {
    return false
  }
}

function copyNewFile(source, target) {
  try {
    fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL)
    return true
  } catch (err) {
    if (err && err.code === 'EEXIST') return false
    throw err
  }
}

/**
 * 一次性复制旧 DevDeck 用户数据到 OrbitDeck。
 * 只补缺，不覆盖任何已经存在的新数据；旧目录保持原样，确认升级成功后再由用户清理。
 */
function migrateLegacyUserData({ appDataDir, newUserDataDir, logger = console }) {
  const result = {
    sourceDir: path.join(appDataDir, 'DevDeck'),
    targetDir: newUserDataDir,
    copiedMain: false,
    copiedWindowState: false,
    copiedBackups: 0,
    preservedExisting: false,
    errors: []
  }

  try {
    if (!fs.existsSync(result.sourceDir) || !fs.statSync(result.sourceDir).isDirectory()) {
      return result
    }
    if (path.resolve(result.sourceDir).toLowerCase() === path.resolve(result.targetDir).toLowerCase()) {
      return result
    }

    fs.mkdirSync(result.targetDir, { recursive: true })

    const mainSource = path.join(result.sourceDir, 'devdeck-data.json')
    const mainTarget = path.join(result.targetDir, 'orbitdeck-data.json')
    if (isFile(mainSource)) {
      if (isFile(mainTarget)) {
        result.preservedExisting = true
      } else {
        result.copiedMain = copyNewFile(mainSource, mainTarget)
      }
    }

    const windowSource = path.join(result.sourceDir, 'window-state.json')
    const windowTarget = path.join(result.targetDir, 'window-state.json')
    if (isFile(windowSource)) {
      if (isFile(windowTarget)) {
        result.preservedExisting = true
      } else {
        result.copiedWindowState = copyNewFile(windowSource, windowTarget)
      }
    }

    const backupSource = path.join(result.sourceDir, 'backups')
    const backupTarget = path.join(result.targetDir, 'backups')
    if (fs.existsSync(backupSource) && fs.statSync(backupSource).isDirectory()) {
      fs.mkdirSync(backupTarget, { recursive: true })
      const names = fs
        .readdirSync(backupSource)
        .filter((name) => name.toLowerCase().endsWith('.json'))
        .sort()

      for (const name of names) {
        const source = path.join(backupSource, name)
        if (!isFile(source)) continue
        const targetName = name.toLowerCase().startsWith('devdeck-')
          ? `orbitdeck-${name.slice('devdeck-'.length)}`
          : `orbitdeck-${name}`
        const target = path.join(backupTarget, targetName)
        try {
          if (copyNewFile(source, target)) {
            result.copiedBackups += 1
            try {
              const stat = fs.statSync(source)
              fs.utimesSync(target, stat.atime, stat.mtime)
            } catch (_) {
              /* 时间戳仅用于排序，复制成功即可 */
            }
          }
        } catch (err) {
          result.errors.push(`backup ${name}: ${err.message}`)
        }
      }
    }
  } catch (err) {
    result.errors.push(err.message)
  }

  if (result.copiedMain || result.copiedWindowState || result.copiedBackups) {
    logger.info?.('[migration] copied legacy DevDeck data:', {
      main: result.copiedMain,
      windowState: result.copiedWindowState,
      backups: result.copiedBackups
    })
  }
  if (result.errors.length) {
    logger.warn?.('[migration] legacy data was only partially copied:', result.errors)
  }
  return result
}

module.exports = { migrateLegacyUserData }
