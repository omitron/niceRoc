import { t } from '../i18n'
import { planBlock, type BlockOptions } from './block'
import { emptyInventory } from './project'

export type BlockSpec = Omit<BlockOptions, 'module'>
export type YardSpec = {
  kind: 'yard'
  block: BlockSpec
  tracks: number
  double: number[]
  mode: 'through' | 'stub' | 'pair'
  direction?: 'west' | 'east'
}
export type Recipe = { kind: 'block'; block: BlockSpec } | YardSpec
export type Template = { name: string; revision: number; recipe: Recipe }
export type Library = Template[]

function invalid(): never {
  throw Error(t('libraryInvalid'))
}
export function validateRecipe(value: unknown): Recipe {
  const recipe = value as Recipe
  if (!recipe?.block) invalid()
  const { prefix, span, length, detection } = recipe.block
  if (
    typeof prefix !== 'string' ||
    !Array.isArray(detection) ||
    !detection.every((v) => typeof v === 'boolean')
  )
    invalid()
  const { settings, mapping, lengths, clearance, braking } = recipe.block
  const block = {
    prefix,
    span,
    length,
    detection: [...detection],
    ...(lengths !== undefined ? { lengths } : {}),
    ...(clearance !== undefined ? { clearance } : {}),
    ...(braking !== undefined ? { braking } : {}),
    ...(settings !== undefined ? { settings } : {}),
    ...(mapping !== undefined ? { mapping } : {}),
  }
  planBlock({ ...block, module: '' }, new Set(), emptyInventory())
  if (lengths) block.lengths = [...lengths]
  if (settings) block.settings = { ...settings }
  if (recipe.kind === 'block') return { kind: 'block', block }
  if (recipe.kind !== 'yard') invalid()
  const { tracks, double, mode, direction } = recipe
  if (
    !Number.isInteger(tracks) ||
    tracks < 2 ||
    tracks > 12 ||
    !Array.isArray(double) ||
    double.some((n) => !Number.isInteger(n) || n < 1 || n > tracks * (mode === 'pair' ? 2 : 1)) ||
    new Set(double).size !== double.length ||
    (direction !== undefined && direction !== 'west' && direction !== 'east') ||
    (mode !== 'through' && mode !== 'stub' && mode !== 'pair')
  )
    throw Error(t('yardInvalid'))
  return {
    kind: 'yard',
    block,
    tracks,
    double: [...double].sort((a, b) => a - b),
    mode,
    ...(direction ? { direction } : {}),
  }
}

export function saveRecipe(list: Library, name: string, recipe: Recipe): Library {
  name = name.trim()
  if (!name || name.length > 60) throw Error(t('nameRequired'))
  const previous = list.find((item) => item.name === name)
  const entry = { name, revision: (previous?.revision ?? 0) + 1, recipe: validateRecipe(recipe) }
  if (list.length >= 200 && !previous) invalid()
  return [entry, ...list.filter((item) => item !== previous)]
}
export function encodeLibrary(templates: Library) {
  return JSON.stringify({ format: 'niceRoc-templates', version: 1, templates }, null, 2)
}
export function mergeLibrary(current: Library, text: string): Library {
  let file
  try {
    file = JSON.parse(text)
  } catch {
    return invalid()
  }
  if (
    file?.format !== 'niceRoc-templates' ||
    file.version !== 1 ||
    !Array.isArray(file.templates) ||
    file.templates.length > 200
  )
    invalid()
  const merged = current.slice()
  for (const item of file.templates) {
    if (
      typeof item?.name !== 'string' ||
      !item.name.trim() ||
      item.name.length > 60 ||
      !Number.isSafeInteger(item.revision) ||
      item.revision < 1 ||
      item.revision > 1e9
    )
      invalid()
    const recipe = validateRecipe(item.recipe),
      name = item.name.trim()
    const conflict = merged.find((entry) => entry.name === name)
    if (
      conflict &&
      conflict.revision === item.revision &&
      JSON.stringify(conflict.recipe) === JSON.stringify(recipe)
    )
      continue
    let unique = name
    for (let n = 2; merged.some((entry) => entry.name === unique); n++)
      unique = name.slice(0, 53) + ' (' + n + ')'
    merged.push({ name: unique, revision: item.revision, recipe })
    if (merged.length > 200) invalid()
  }
  return merged
}
