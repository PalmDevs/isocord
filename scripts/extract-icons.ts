/**
 * Extracts Discord's Mana icon PNGs from the xxhdpi resource split and
 * generates the icon registry.
 *
 *   bun scripts/extract-icons.ts <path-to-discord-mobile-datamining> <path-to-res.apk> [--allow-removed]
 *
 * The res.apk must be the datamine's version. An older one lacks newer icons: the run stops
 * before it changes anything when the APK lacks an icon the app has, unless `--allow-removed`.
 */
import {
    mkdirSync,
    readdirSync,
    readFileSync,
    renameSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'

const ALLOW_REMOVED = '--allow-removed'
const args = process.argv.slice(2)
const [dataminingRoot, resApk] = args.filter(arg => arg !== ALLOW_REMOVED)
if (!dataminingRoot || !resApk) {
    console.error(
        `usage: bun scripts/extract-icons.ts <path-to-discord-mobile-datamining> <path-to-res.apk> [${ALLOW_REMOVED}]`,
    )
    process.exit(1)
}

const PREFIX = 'design_components_icon_native_redesign_generated_images_'
const iconsDir = resolve(import.meta.dir, '../src/design/icons')
const imagesDir = join(iconsDir, 'images')
// Extracted here first, and swapped in only when the run succeeds.
const stagingDir = join(iconsDir, 'images.staging')

// Resource names are lowercased; the datamined component files give the real casing.
const componentDir = join(
    resolve(dataminingRoot),
    'discord_app/design/components/Icon/native/redesign/generated',
)
const namesByLowercase = new Map(
    readdirSync(componentDir)
        .filter(file => file.endsWith('.tsx'))
        .map(file => file.slice(0, -'.tsx'.length))
        .map(name => [name.toLowerCase(), name]),
)

rmSync(stagingDir, { recursive: true, force: true })
mkdirSync(stagingDir, { recursive: true })
const unzip = Bun.spawnSync([
    'unzip',
    '-joq',
    resolve(resApk),
    `res/drawable-xxhdpi-v4/${PREFIX}*.png`,
    '-d',
    stagingDir,
])
if (unzip.exitCode !== 0) throw new Error(unzip.stderr.toString())

// Resource names are lowercase with no word breaks, so unmatched ones are
// only capitalized (e.g. `foobaricon` -> `FoobarIcon`).
// Word breaks for icons newer than the datamine, or gone from it.
const OVERRIDES: Record<string, string> = {
    emojislightlysmilingfaceicon: 'EmojiSlightlySmilingFaceIcon',
    chatshieldicon: 'ChatShieldIcon',
}
const nameFor = (lowercase: string) =>
    namesByLowercase.get(lowercase) ??
    OVERRIDES[lowercase] ??
    lowercase.charAt(0).toUpperCase() +
        lowercase.slice(1).replace(/icon$/, 'Icon')

const names: string[] = []
// Two-layer icons ship as `<name>primary` and `<name>secondary` images.
const duotone = new Map<string, Set<string>>()
for (const file of readdirSync(stagingDir)) {
    const lowercase = file.slice(PREFIX.length, -'.png'.length)
    const layer = /^(.*icon)(primary|secondary)$/.exec(lowercase)
    if (layer) {
        const layeredName = nameFor(layer[1]!)
        renameSync(
            join(stagingDir, file),
            join(stagingDir, `${layeredName}.${layer[2]}@3x.png`),
        )
        duotone.set(
            layeredName,
            (duotone.get(layeredName) ?? new Set()).add(layer[2]!),
        )
    } else {
        const name = nameFor(lowercase)
        renameSync(join(stagingDir, file), join(stagingDir, `${name}@3x.png`))
        names.push(name)
    }
}
names.sort()
const duotoneNames = [...duotone]
    .filter(([, layers]) => layers.size === 2)
    .map(([name]) => name)
    .sort()

// An icon's identity across runs: its lowercase name, without the layer or density.
const iconKey = (file: string) =>
    file
        .replace(/@3x\.png$/, '')
        .replace(/\.(primary|secondary)$/, '')
        .toLowerCase()
const extracted = new Set(readdirSync(stagingDir).map(iconKey))
const dropped = [
    ...new Set(
        readdirSync(imagesDir, { withFileTypes: true }).flatMap(entry =>
            entry.isFile() ? [iconKey(entry.name)] : [],
        ),
    ),
].filter(key => !extracted.has(key))
if (dropped.length > 0 && !args.includes(ALLOW_REMOVED)) {
    rmSync(stagingDir, { recursive: true, force: true })
    console.error(
        `res.apk lacks ${dropped.length} icons the app has: ${dropped.join(', ')}.\n` +
            `Use the res.apk of the datamine's version, or pass ${ALLOW_REMOVED} to drop them.`,
    )
    process.exit(1)
}

// Each two-layer component draws its first image below the other. Most put the secondary layer below,
// some (ExperimentalWebBadgeIcon) the primary one. A component that isn't in the datamine, or draws
// one image, keeps the usual order.
const runtimeDir = join(resolve(dataminingRoot), '_runtime/metro')
function primaryBelow(name: string): boolean {
    const component = namesByLowercase.get(name.toLowerCase())
    if (!component) return false
    const source = readFileSync(join(componentDir, `${component}.tsx`), 'utf8')
    const imports = new Map(
        [
            ...source.matchAll(
                /import (\w+) from "[^"]*_runtime\/metro\/(\d+)__\.js"/g,
            ),
        ].map(match => [match[1]!, match[2]!]),
    )
    const layers = source.slice(source.search(/^\s*items = \[/m))
    const first = /source: (\w+)/.exec(layers)?.[1]
    const id = first && imports.get(first)
    if (!id) return false
    const asset = readFileSync(join(runtimeDir, `${id}__.js`), 'utf8')
    return /name: "[^"]*-primary"/.test(asset)
}
const duotoneEntries = duotoneNames.map(
    name =>
        `  ${name}: () => ({ primary: require('./images/${name}.primary.png'), secondary: require('./images/${name}.secondary.png'), primaryBelow: ${primaryBelow(name)} }),`,
)

rmSync(imagesDir, { recursive: true, force: true })
renameSync(stagingDir, imagesDir)
writeFileSync(
    join(iconsDir, 'generated.ts'),
    `// Generated by scripts/extract-icons.ts. Do not edit.\nexport const iconSources = {\n${names
        .map(name => `  ${name}: () => require('./images/${name}.png'),`)
        .join('\n')}\n} as const;\n\n` +
        `/**\n * Icons of two images: the primary one tinted \`color\`, the secondary one \`secondaryColor\`.\n * \`primaryBelow\`: the reference draws the primary image below the secondary one.\n */\nexport const duotoneIconSources = {\n${duotoneEntries.join('\n')}\n} as const;\n`,
)
console.log(
    `icons: ${names.length} single, ${duotoneNames.length} duotone, of ${namesByLowercase.size} components -> ${imagesDir}`,
)
