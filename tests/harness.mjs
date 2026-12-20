import { readFileSync } from 'node:fs'

import assert from 'node:assert/strict'
export const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .split('<script>')[1]
  .split('</script>')[0]
export function editorContext() {
  const elements = new Map()
  const document = {
    querySelector() {
      return null
    },
    addEventListener() {},
    getElementById(id) {
      if (!elements.has(id))
        elements.set(id, {
          style: {},
          offsetWidth: 322,
          offsetHeight: 52,
          clientWidth: 1024,
          clientHeight: 600,
          addEventListener() {},
          children: [],
          replaceChildren(...nodes) {
            this.children = nodes
          },
          setPointerCapture() {},
          getBoundingClientRect() {
            return { left: 0, top: 0 }
          },
        })
      return elements.get(id)
    },
    createElement: (t) => new Element(t),
    querySelectorAll() {
      return []
    },
  }
  class Element {
    constructor(tagName) {
      this.tagName = tagName
      this.attrs = {}
      this.children = []
    }
    getAttribute(k) {
      return this.attrs[k] ?? null
    }
    hasAttribute(k) {
      return k in this.attrs
    }
    setAttribute(k, v) {
      this.attrs[k] = String(v)
    }
    querySelectorAll() {
      return this.children
    }
    appendChild(e) {
      this.children.push(e)
    }
  }
  function revive(o) {
    const e = Object.assign(new Element(), o)
    e.children = e.children.map(revive)
    return e
  }
  class DOMParser {
    parseFromString(s) {
      const root = s.startsWith('<') ? new Element('plan') : revive(JSON.parse(s))
      return {
        isEqualNode(other) {
          return JSON.stringify(root) === JSON.stringify(other.documentElement)
        },
        documentElement: root,
        createElement: (t) => new Element(t),
        querySelectorAll: (q) => root.children.filter((e) => q === 'plan > ' + e.tagName),
        querySelector(q) {
          return this.querySelectorAll(q)[0]
        },
      }
    }
  }
  class XMLSerializer {
    serializeToString(d) {
      return JSON.stringify(d.documentElement)
    }
  }
  const store = new Map()
  return {
    document,
    window: {},
    Option: class {},
    DOMParser,
    XMLSerializer,
    assert,
    setTimeout() {},
    clearTimeout() {},
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  }
}
