const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

function sleep(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds)
}

function findRcedit() {
  const cacheRoot = path.join(process.env.LOCALAPPDATA || '', 'electron-builder', 'Cache', 'winCodeSign')

  if (!fs.existsSync(cacheRoot)) {
    throw new Error(`winCodeSign cache was not found: ${cacheRoot}`)
  }

  const candidateDirs = fs
    .readdirSync(cacheRoot)
    .filter((entry) => fs.statSync(path.join(cacheRoot, entry)).isDirectory())
    .sort()
    .reverse()
    .map((entry) => path.join(cacheRoot, entry))

  const candidates = [
    path.join(cacheRoot, 'rcedit-x64.exe'),
    ...candidateDirs.map((dir) => path.join(dir, 'rcedit-x64.exe')),
    ...candidateDirs.map((dir) => path.join(dir, 'winCodeSign', 'rcedit-x64.exe')),
  ]

  const rceditPath = candidates.find((candidate) => fs.existsSync(candidate))

  if (!rceditPath) {
    throw new Error(`rcedit-x64.exe was not found in ${cacheRoot}. Checked: ${candidates.join(', ')}`)
  }

  return rceditPath
}

function toWindowsVersion(version) {
  const parts = version.split('.')
  return parts.length === 3 ? `${version}.0` : version
}

function runRcedit(rceditPath, args, label) {
  let result

  for (let attempt = 1; attempt <= 10; attempt += 1) {
    result = spawnSync(rceditPath, args, { encoding: 'utf8' })

    if (result.status === 0) {
      return
    }

    sleep(1000)
  }

  const targetPath = args[0]
  const tempPath = `${targetPath}.rcedit-${process.pid}.tmp`

  try {
    fs.copyFileSync(targetPath, tempPath)
    result = spawnSync(rceditPath, [tempPath, ...args.slice(1)], { encoding: 'utf8' })

    if (result.status === 0) {
      fs.copyFileSync(tempPath, targetPath)
      return
    }
  } finally {
    try { fs.rmSync(tempPath, { force: true }) } catch {}
  }

  throw new Error(`rcedit ${label} failed with exit code ${result.status}: ${result.stderr || result.stdout}`)
}

exports.default = async function afterExtract(context) {
  if (context.electronPlatformName !== 'win32') {
    return
  }

  const packageJson = require('../package.json')
  const buildConfig = packageJson.build || {}
  const winConfig = buildConfig.win || {}
  const productName = buildConfig.productName || packageJson.productName || packageJson.name
  const executableName = winConfig.executableName || productName
  const exeFileName = `${executableName}.exe`
  const finalExePath = path.join(context.appOutDir, exeFileName)
  const extractedExePath = path.join(context.appOutDir, 'electron.exe')
  const exePath = fs.existsSync(finalExePath) ? finalExePath : extractedExePath
  const iconPath = path.resolve(__dirname, '..', winConfig.icon || 'resources/icon.ico')
  const version = packageJson.version
  const rceditPath = findRcedit()

  runRcedit(
    rceditPath,
    [
      exePath,
      '--set-version-string',
      'FileDescription',
      packageJson.description || productName,
      '--set-version-string',
      'ProductName',
      productName,
      '--set-version-string',
      'LegalCopyright',
      buildConfig.copyright || '',
      '--set-file-version',
      version,
      '--set-product-version',
      toWindowsVersion(version),
      '--set-version-string',
      'InternalName',
      executableName,
      '--set-version-string',
      'OriginalFilename',
      exeFileName,
      '--set-version-string',
      'CompanyName',
      packageJson.author || '',
    ],
    'metadata update'
  )

  runRcedit(rceditPath, [exePath, '--set-icon', iconPath], 'icon update')
}
