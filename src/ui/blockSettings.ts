import { describeFields } from './help'
import {
  blockGroups,
  blockDefaults,
  mappingModes,
  type Mapping,
  type BlockSettings,
  type BlockKey,
} from '../core/blockSettings'
import { t } from '../i18n'
import type { BlockSpec } from '../core/library'

type FieldOptions = { options?: string[][]; min?: number; max?: number; optional?: boolean }
type Field = (key: string, label: string, options: FieldOptions) => HTMLInputElement | HTMLSelectElement
export function settingChoices(values: readonly string[]) {
  return values.map((v) => [v, t(('choice.' + v) as Parameters<typeof t>[0])])
}
export function blockFields(group: (name: string) => void, field: Field) {
  for (const [key, entries] of Object.entries(blockGroups)) {
    group(t(('group.' + key) as Parameters<typeof t>[0]))
    for (const [name, rule] of Object.entries(entries)) {
      const fallback = blockDefaults[name as BlockKey]
      const defaultText = t('defaultSetting', {
        value: typeof rule === 'number' ? fallback : settingChoices([fallback])[0][1],
      })
      const options =
        typeof rule === 'number'
          ? { min: 0, max: rule }
          : { options: [['', defaultText], ...settingChoices(rule)] }
      const control = field(name, t(('bk.' + name) as Parameters<typeof t>[0]), {
        ...options,
        optional: true,
      })
      if (control instanceof HTMLInputElement) control.placeholder = defaultText
      control.dataset.help = 'bk.' + name
    }
  }
}

export function templateSettings(container: string, spec?: BlockSpec) {
  const root = document.getElementById(container)!
  let previous: Record<string, string> = {}
  if (container === 'blockSettings' && !spec) {
    // Re-opening the plain tool retains the last inputs, including unsaved edits.
    const old = root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]')
    previous = Object.fromEntries([...old].map((el) => [el.name, el.value]))
  }
  root.replaceChildren()
  const fields = new Map<BlockKey, HTMLInputElement | HTMLSelectElement>()
  let parent: HTMLElement = root
  function field(name: string, label: string, { options, min, max }: FieldOptions) {
    const row = document.createElement('label')
    row.textContent = label
    const input = options ? document.createElement('select') : document.createElement('input')
    if (input instanceof HTMLSelectElement) {
      for (const [v, title] of options!) input.add(new Option(title, v))
    } else {
      input.type = 'number'
      input.min = String(min)
      input.max = String(max)
      input.placeholder = t('ui.default')
    }
    input.name = name
    row.append(input)
    parent.append(row)
    return input
  }
  const mode = field('mapping', t('mapping'), { options: settingChoices(mappingModes) })
  mode.value = spec?.mapping ?? previous.mapping ?? 'links'
  mode.dataset.help = 'mapping'
  blockFields(
    (name) => {
      const details = document.createElement('details'),
        title = document.createElement('summary')
      title.textContent = name
      parent = document.createElement('div')
      parent.className = 'setupFields'
      details.append(title, parent)
      root.append(details)
    },
    (name, label, opts) => {
      const input = field(name, label, opts),
        key = name as BlockKey
      input.value = spec?.settings?.[key] ?? previous[key] ?? ''
      fields.set(key, input)
      return input
    },
  )
  describeFields(root)
  return () => {
    const settings: BlockSettings = {}
    for (const [key, input] of fields) {
      if (input.validity.badInput) throw Error(t('ui.invalid.number'))
      if (input.value) settings[key] = input.value
    }
    return {
      ...(Object.keys(settings).length ? { settings } : {}),
      ...(mode.value === 'links' ? {} : { mapping: mode.value as Mapping }),
    }
  }
}
