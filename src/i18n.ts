import de from '../locales/de.json'
import en from '../locales/en.json'

type Message = keyof typeof en
const catalogs = { en, de } satisfies Record<string, Record<Message, string>>
type Locale = keyof typeof catalogs

export function translator(locale: string) {
  const language = locale.toLowerCase().split('-')[0]
  const messages = Object.hasOwn(catalogs, language) ? catalogs[language as Locale] : en
  return (key: Message, values: Record<string, string | number> = {}) => {
    const pattern = messages[key] ?? en[key] ?? key
    return pattern.replace(/{(\w+)}/g, (token, name: string) =>
      Object.hasOwn(values, name) ? String(values[name]) : token,
    )
  }
}

export let language: Locale = 'de'
try {
  if (localStorage.getItem('niceRoc.language') === 'en') language = 'en'
} catch {}
export let t = translator(language)
export function setLanguage(next: Locale) {
  language = next
  t = translator(next)
  try {
    localStorage.setItem('niceRoc.language', next)
  } catch {}
}

// Older drafts store the displayed action name.
const labels = new Map<string, Message>()
for (const key of Object.keys(en) as Message[]) {
  labels.set(de[key], key)
  labels.set(en[key], key)
}
export function localizedLabel(value: string) {
  const key = labels.get(value)
  return key ? t(key) : value
}
