import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const app = new URL('../index.html', import.meta.url).href
const roundtrip = await readFile(new URL('./roundtrip.js', import.meta.url), 'utf8')

test.beforeEach(async ({ page }) => {
  await page.goto(app)
  await expect(page.locator('#open')).toHaveText('Öffnen')
  await expect(page.locator('#map title').first()).toBeAttached()
})

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
})

test('offline XML, editing, geometry, levels and exports', async ({ page }) => {
  expect(await page.evaluate(roundtrip)).toContain('foreign')
})

test('place a track, reload, undo and redo with toolbar controls', async ({ page }) => {
  await page.locator('#blank').click()
  const pieces = page.locator('#map title')
  await expect(pieces).toHaveCount(0)
  await page.locator('#tools [data-tool=straight]').click()
  await page.locator('#map').click()
  await expect(pieces).toHaveCount(1)
  await page.reload()
  await expect(pieces).toHaveCount(1)
  await page.locator('#undo').click()
  await expect(pieces).toHaveCount(0)
  await page.locator('#redo').click()
  await expect(pieces).toHaveCount(1)
})

test('file input and XML download preserve unknown content across reload', async ({ page }) => {
  const plan =
    '<plan><zlevel z="0" title="Höfe"/><!--keep--><foreign value="ß"/><tklist><tk id="T1" type="straight" x="1" y="1" z="0"/></tklist></plan>'
  await page.locator('#file').setInputFiles({
    name: 'synthetic.xml',
    mimeType: 'application/xml',
    buffer: Buffer.from(plan),
  })
  await expect(page.locator('#levels')).toHaveText('Höfe')
  await page.reload()
  await expect(page.locator('#map title')).toHaveText('T1')
  const download = page.waitForEvent('download')
  await page.locator('#exportXML:visible, #save:visible').first().click()
  const file = await download
  expect(file.suggestedFilename()).toBe('synthetic.xml')
  const output = await readFile(await file.path(), 'utf8')
  expect(output).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<plan>
  <zlevel z="0" title="Höfe"/>
  <!--keep-->
  <foreign value="ß"/>
  <tklist>
    <tk id="T1" type="straight" x="1" y="1" z="0"/>
  </tklist>
</plan>
`)
  expect(await page.evaluate('xml()')).toBe(plan)
})

test('language changes preserve XML and undo across reload', async ({ page }) => {
  await page.locator('#blank').click()
  await page.locator('[data-tool=straight]').click()
  await page.locator('#map').click()
  const before = await page.evaluate('xml()')
  await page.locator('#language').selectOption('en')
  await expect(page.locator('#open')).toHaveText('Open')
  await expect(page.locator('#undo')).toHaveAttribute('aria-label', 'Undo')
  await page.locator('#manageLevels').click()
  await expect(page.locator('#levelTitle')).toHaveText('Levels & export')
  await page.locator('#cancelLevels').click()
  await page.reload()
  await expect(page.locator('#open')).toHaveText('Open')
  expect(await page.evaluate('xml()')).toBe(before)
  await page.locator('#undo').click()
  await expect(page.locator('#map title')).toHaveCount(0)
})

test('portable project reloads the active level, rejects corrupt data without replacing the plan', async ({
  page,
}) => {
  await page.evaluate(
    `openPlan('<plan><zlevel z="0" title="A"/><zlevel z="12" title="B"/><!--keep--></plan>', 'yard.xml');switchLevel(12)`,
  )
  const download = page.waitForEvent('download')
  await page.locator('#project').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('yard.niceroc')
  const buffer = await readFile(await file.path())
  await page.locator('#blank').click()
  const upload = () =>
    page.locator('#file').setInputFiles({ name: 'yard.niceroc', mimeType: 'application/zip', buffer })
  await upload()
  await expect(page.locator('#levels [aria-pressed=true]')).toHaveText('B')
  buffer[45] ^= 1
  await upload()
  await expect(page.locator('#notice')).toContainText('beschädigt')
  expect(await page.evaluate('xml()')).toContain('<!--keep-->')
})

test('module assignment rejects duplicates, flags capacity and restores with undo', async ({ page }) => {
  const xml = await page.evaluate('xml()')
  await page.locator('#hardware').click()
  await page.locator('#moduleName').fill('Inputs')
  await page.locator('#moduleSize').fill('2')
  await page.locator('#addModule').click()
  await page.locator('#assign').click()
  await page.locator('#assign').click()
  await expect(page.locator('#moduleError')).toContainText('bereits')
  await page.locator('#moduleTarget').selectOption({ index: 1 })
  await page.locator('#assign').click()
  await expect(page.locator('#moduleUsage')).toContainText('Alle Kanäle')
  await page.locator('#hardwareDialog .dismiss').click()
  await page.reload()
  await page.locator('#undo').click()
  expect(await page.evaluate('hardware.assignments.length')).toBe(1)
  await page.locator('#redo').click()
  expect(await page.evaluate('hardware.assignments.length')).toBe(2)
  expect(await page.evaluate('xml()')).toBe(xml)
})

test('template preview, channel allocation, one undo and independent placements survive project export', async ({
  page,
}) => {
  const click = (id) => page.locator('#' + id).click()
  await click('blank')
  await click('hardware')
  await page.locator('#moduleName').fill('Detector A')
  await page.locator('#moduleSize').fill('5')
  await click('addModule')
  await page.locator('#hardwareDialog .dismiss').click()
  const before = await page.evaluate('xml()')
  await click('macro')
  await page.locator('#blockLength').fill('350')
  await page.locator('#blockModule').selectOption('Detector A')
  await click('previewBlock')
  await click('abort')
  expect(await page.evaluate('xml()')).toBe(before)
  expect(await page.evaluate('hardware.assignments.length')).toBe(0)
  await click('macro')
  await click('previewBlock')
  await click('apply')
  expect(await page.evaluate('hardware.assignments.length')).toBe(3)
  await click('undo')
  expect(await page.evaluate('xml()')).toBe(before)
  expect(await page.evaluate('hardware.assignments.length')).toBe(0)
  await click('redo')
  await click('macro')
  await expect(page.locator('#previewBlock')).toBeDisabled()
  await click('mainSensor')
  await page.locator('#blockLength').fill('220')
  await click('previewBlock')
  await expect(page.locator('#apply')).toBeDisabled()
  await page
    .locator('#map')
    .click({ position: await page.evaluate('[ox+1.5*scale,oy+1.5*scale]').then(([x, y]) => ({ x, y })) })
  await click('apply')
  const result = await page.evaluate('formatPlanXML(checkedXML())')
  expect(
    await page.evaluate('[...doc.querySelectorAll("bk")].map(e=>[e.id,e.getAttribute("len")])'),
  ).toEqual([
    ['B-01', '350'],
    ['B-02', '220'],
  ])
  expect(await page.evaluate('hardware.assignments.length')).toBe(5)
  const download = page.waitForEvent('download')
  await click('project')
  const buffer = await readFile(await (await download).path())
  page.once('dialog', (d) => d.accept())
  await click('blank')
  await page
    .locator('#file')
    .setInputFiles({ name: 'yard.niceroc', mimeType: 'application/zip', buffer })
  await expect(page.locator('#name')).toHaveText('yard.niceroc')
  expect(await page.evaluate('hardware.assignments.length')).toBe(5)
  expect(await page.evaluate('formatPlanXML(checkedXML())')).toBe(result)
})

test.describe('tablet', () => {
  test.use({ hasTouch: true, viewport: { width: 768, height: 1024 } })
  test('insert a rotated template from an empty cell and edit its block', async ({ page }) => {
    await page.locator('#language').selectOption('en')
    await page.locator('#blank').tap()
    await expect(page.locator('#levels')).toHaveText('Level 0')
    await page.locator('#map').tap()
    await page.locator('#cellMacro').tap()
    await page.locator('#blockLength').tap()
    await expect(page.locator('.fieldHint')).toContainText('Usable length')
    await page.locator('#blockSettings [name=mapping]').selectOption('both')
    await page.locator('#previewBlock').tap()
    await page.locator('#rotateHere').tap()
    await page.locator('#apply').tap()
    expect(await page.evaluate('size(doc.querySelector("bk"))')).toEqual([1, 4])
    expect(
      await page.evaluate(`(()=>{
     const block=doc.querySelector('bk')
     const entry=block.querySelector('fbevent[from=all][action=enter]').id
     const sensor=items.find(n=>n.id===entry)
     return angle(block)===1 && xy(sensor)[1]<xy(block)[1]
    })()`),
    ).toBe(true)
    await page.evaluate('selected=[doc.querySelector("bk")];render()')
    await page.locator('#propertiesOpen').tap()
    await page.locator('#fields [name=len]').fill('415')
    await page.locator('#propertySave').tap()
    expect(await page.evaluate('doc.querySelector("bk").getAttribute("len")')).toBe('415')
    await page.locator('#undo').tap()
    expect(await page.evaluate('doc.querySelector("bk").getAttribute("len")')).toBe('0')
  })
})

test('save, reload, share and place a yard built from a saved block', async ({ page }) => {
  const click = (id) => page.locator('#' + id).click()
  await click('blank')
  await click('sideBlock')
  await page.locator('#blockLength').fill('410')
  await page.locator('#blockTemplateName').fill('Long')
  await click('blockTemplateSave')
  await page.locator('#blockDialog .dismiss').click()
  await click('sideYard')
  await page.locator('#yardSource').selectOption('1')
  await page.locator('#yardDouble input').first().check()
  await page.locator('#yardTemplateName').fill('North')
  await click('yardTemplateSave')
  await page.locator('#yardDialog .dismiss').click()
  await page.reload()
  await expect(page.locator('#libraryList>div')).toHaveCount(2)
  const downloading = page.waitForEvent('download')
  await click('libraryExport')
  const buffer = await readFile(await (await downloading).path())
  await page.evaluate("localStorage.removeItem('niceRoc.library.1')")
  await page.reload()
  await page
    .locator('#libraryFile')
    .setInputFiles({ name: 'share.json', mimeType: 'application/json', buffer })
  await page.locator('#libraryList button').filter({ hasText: 'North' }).click()
  await expect(page.locator('#yardSummary')).toContainText('21 Melder')
  await click('previewYard')
  expect(await page.evaluate('items.length')).toBe(0)
  await click('apply')
  expect(await page.evaluate(`doc.querySelectorAll('bk[len="410"]').length`)).toBe(7)
  const ends = () =>
    page.evaluate(
      '(()=>{const net=railNetwork(items);return net.ends.map(p=>railStatus(p,net)).filter(s=>s!=="joined")})()',
    )
  expect(await ends()).toEqual(['open', 'open'])
  await click('undo')
  await expect(page.locator('#map title')).toHaveCount(0)
  await click('sideYard')
  await page.locator('#yardMode').selectOption('stub')
  await click('previewYard')
  await click('apply')
  expect(await ends()).toEqual(['open'])
})

test('inventory panel and generator update channel usage together', async ({ page }) => {
  const click = (id) => page.locator('#' + id).click()
  await click('blank')
  await click('sideHardware')
  for (const [name, kind] of [
    ['A', 'input'],
    ['B', 'input'],
    ['S', 'output'],
  ]) {
    await page.locator('#moduleName').fill(name)
    await page.locator('#moduleKind').selectOption(kind)
    await click('addModule')
  }
  await page.locator('#hardwareDialog .dismiss').click()
  await click('sideYard')
  await click('yardInputs')
  await click('yardOutputs')
  await click('previewYard')
  await click('apply')
  await expect(page.locator('#moduleList button').first()).toContainText('16 / 16')
  await expect(page.locator('#moduleList button').nth(1)).toContainText('2 / 16')
  await expect(page.locator('#moduleList button').last()).toContainText('10 / 16')
  await click('undo')
  expect(await page.evaluate('hardware.assignments.length')).toBe(0)
  await click('redo')
  await page.locator('#moduleList button').nth(1).click()
  await expect(page.locator('#moduleSelect')).toHaveValue('B')
  await expect(page.locator('#assignmentList>div')).toHaveCount(2)
})

test('yard cancellation and collision checks leave the original plan intact', async ({ page }) => {
  const click = (id) => page.locator('#' + id).click()
  const before = await page.evaluate('[xml(),ox,oy,scale]')
  await click('sideYard')
  await click('previewYard')
  await expect(page.locator('#apply')).toBeEnabled()
  await page.evaluate(
    'translate(stage.nodes,2-bounds(stage.nodes)[0],1-bounds(stage.nodes)[1]);checkStage()',
  )
  await expect(page.locator('#apply')).toBeDisabled()
  await click('abort')
  expect(await page.evaluate('[xml(),ox,oy,scale]')).toEqual(before)
  await click('libraryClose')
  await page.reload()
  await expect(page.locator('#libraryPanel')).toBeHidden()
  await click('libraryToggle')
  await expect(page.locator('#libraryPanel')).toBeVisible()
})
test.describe('compact library', () => {
  test.use({ hasTouch: true, viewport: { width: 768, height: 1024 } })
  test('the tablet drawer closes for placement', async ({ page }) => {
    await expect(page.locator('#libraryPanel')).toBeHidden()
    await page.locator('#libraryToggle').tap()
    await page.locator('#sideYard').tap()
    await page.locator('#previewYard').tap()
    await expect(page.locator('#libraryPanel')).toBeHidden()
    await page.locator('#apply').tap()
    expect(await page.evaluate('items.filter(e=>e.tagName==="bk").length')).toBe(12)
  })
})

test('float the library, cancel a drag and dock to every edge without changing the plan', async ({
  page,
}) => {
  const space = page.locator('#workspace'),
    panel = page.locator('#libraryPanel'),
    grip = page.locator('#panelGrip')
  const canvas = page.locator('#map'),
    box = await space.boundingBox()
  const snapshot = () =>
    page.evaluate('[xml(),past.length,future.length,scale,map.clientWidth/2-ox,map.clientHeight/2-oy]')
  const before = await snapshot()
  async function dragTo(x, y) {
    const pos = await grip.boundingBox()
    await page.mouse.move(pos.x + 35, pos.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + x, box.y + y, { steps: 6 })
  }
  await dragTo(470, 85)
  await page.mouse.up()
  await expect(space).toHaveAttribute('data-dock', 'float')
  const floating = await panel.boundingBox()
  expect(floating.x).toBeCloseTo(box.x + 435, 0)
  expect(floating.y).toBeCloseTo(box.y + 65, 0)
  await dragTo(3, 120)
  await expect(page.locator('#dockPreview')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await panel.boundingBox()).toEqual(floating)
  expect(await snapshot()).toEqual(before)
  await page.reload()
  await expect(space).toHaveAttribute('data-dock', 'float')
  expect(await panel.boundingBox()).toEqual(floating)
  const initial = await snapshot()
  for (const [side, x, y] of [
    ['right', box.width - 4, 120],
    ['bottom', 500, box.height - 3],
    ['top', 500, 5],
    ['left', 5, 175],
  ]) {
    await dragTo(x, y)
    await expect(page.locator('#dockPreview')).toHaveAttribute('data-edge', side)
    await page.mouse.up()
    await expect(space).toHaveAttribute('data-dock', side)
    const p = await panel.boundingBox(),
      m = await canvas.boundingBox()
    if (side === 'right') expect(p.x).toBeCloseTo(m.x + m.width, 0)
    if (side === 'left') expect(p.x + p.width).toBeCloseTo(m.x, 0)
    if (side === 'top') expect(p.y + p.height).toBeCloseTo(m.y, 0)
    if (side === 'bottom') expect(p.y).toBeCloseTo(m.y + m.height, 0)
    expect(await snapshot()).toEqual(initial)
  }
})
test('library menu supports keyboard placement, reload and resizing', async ({ page }) => {
  const panel = page.locator('#libraryPanel')
  await page.locator('#panelDock').selectOption('float')
  const first = await panel.boundingBox()
  await page.locator('#panelGrip').press('ArrowRight')
  expect((await panel.boundingBox()).x).toBeGreaterThan(first.x)
  await page.setViewportSize({ width: 768, height: 1024 })
  const p = await panel.boundingBox(),
    w = await page.locator('#workspace').boundingBox()
  expect(p.x + p.width).toBeLessThanOrEqual(w.x + w.width + 1)
  expect(p.y + p.height).toBeLessThanOrEqual(w.y + w.height + 1)
  await page.locator('#panelDock').selectOption('right')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.reload()
  await expect(page.locator('#workspace')).toHaveAttribute('data-dock', 'right')
  await page.locator('#sideHardware').click()
  await expect(page.locator('#hardwareDialog')).toBeVisible()
})

test.describe('touch docking', () => {
  test.use({ hasTouch: true, viewport: { width: 768, height: 1024 } })
  test('drag the drawer by touch without editing the plan', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Native touch dragging uses Chromium touch dispatch')
    await page.locator('#libraryToggle').tap()
    const client = await page.context().newCDPSession(page)
    const grip = page.locator('#panelGrip')
    const workspace = page.locator('#workspace')
    const plan = await page.evaluate('xml()')
    async function drag(x, y) {
      const b = await grip.boundingBox()
      const touch = (type, points) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: points })
      await touch('touchStart', [{ x: b.x + 36, y: b.y + 22 }])
      await touch('touchMove', [{ x, y }])
      await touch('touchEnd', [])
    }
    const box = await workspace.boundingBox()
    await drag(360, box.y + 100)
    await expect(workspace).toHaveAttribute('data-dock', 'float')
    await drag(box.width - 5, box.y + 140)
    await expect(workspace).toHaveAttribute('data-dock', 'right')
    await page.locator('#sideHardware').tap()
    await expect(page.locator('#hardwareDialog')).toBeVisible()
    expect(await page.evaluate('xml()')).toBe(plan)
  })
})

test('custom profile, length checks and export review', async ({ page }) => {
  const click = (id) => page.locator('#' + id).click()
  await click('blank')
  await click('hardware')
  await page.locator('#profilePicker').selectOption('ReadyServo8')
  await expect(page.locator('#moduleSize')).toHaveValue('8')
  await page.locator('#profilePicker').selectOption('GBM16TS')
  await page.locator('#profileName').fill('My detector')
  await click('saveProfile')
  await page.locator('#moduleName').fill('D1')
  await click('addModule')
  await page.locator('#hardwareDialog .dismiss').click()
  await page.reload()
  await click('hardware')
  await page.locator('#profilePicker').selectOption('My detector')
  await expect(page.locator('#moduleSize')).toHaveValue('16')
  await page.locator('#hardwareDialog .dismiss').click()
  await click('macro')
  await page.locator('#blockLength').fill('200')
  await click('previewBlock')
  await click('apply')
  await click('inspect')
  await click('editLengths')
  for (const field of await page.locator('#lengthFields input').all()) await field.fill('100')
  await click('applyLengths')
  await expect(page.locator('#issues')).toContainText('300')
  await click('workClose')
  const dialog = page.waitForEvent('dialog')
  const action = click('project')
  await (await dialog).dismiss()
  await action
  await expect(page.locator('#workPanel')).toBeVisible()
  await click('undo')
  await expect(page.locator('#issues')).not.toContainText('300')
})

test('paired staging yards have two fixed crossings and four external ports', async ({ page }) => {
  const click = (id) => page.locator('#' + id).click()
  await click('blank')
  await click('sideHardware')
  for (let i = 0; i < 7; i++) {
    await page.selectOption('#profilePicker', i < 3 ? 'GBM16TS' : 'ReadyServo8')
    await page.fill('#moduleName', 'M' + i)
    await click('addModule')
  }
  await page.locator('#hardwareDialog .dismiss').click()
  await click('sideYard')
  await click('yardInputs')
  await click('yardOutputs')
  await page.locator('#yardMode').selectOption('pair')
  await page.locator('#yardDirection').selectOption('east')
  for (const n of [0, 2, 7]) await page.locator('#yardDouble input').nth(n).check()
  await expect(page.locator('#yardSummary')).toContainText('45 Melder')
  await click('previewYard')
  await click('apply')
  expect(
    await page.evaluate(`(()=>{
 const net=railNetwork(items)
 return [items.filter(e=>e.getAttribute("rectcrossing")==="true").length,items.filter(e=>e.getAttribute("type")==="dir"&&e.getAttribute('ori')==='west').length,net.ends.map(p=>railStatus(p,net)).filter(v=>v!=='joined')]
 })()`),
  ).toEqual([2, 6, ['open', 'open', 'open', 'open']])
  expect(
    await page.evaluate(
      'hardware.modules.map(m=>hardware.assignments.filter(a=>a.module===m.name).length)',
    ),
  ).toEqual([16, 16, 13, 8, 8, 8, 4])
  expect(
    await page.evaluate(
      "diagnostics().filter(i=>i.node.getAttribute('type')==='crossing').map(i=>i.message)",
    ),
  ).toEqual([])
  await click('undo')
  await expect(page.locator('#map title')).toHaveCount(0)
})

test('visual routes follow turnout branches, preserve metadata and undo', async ({ page }) => {
  await page.locator('#file').setInputFiles({
    name: 'route.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from(
      '<plan><bklist><bk id="A" x="0" y="0"/><bk id="B" x="5" y="0"/><bk id="C" x="4" y="1" ori="north"/></bklist><swlist><sw id="S" type="right" x="4" y="0"/></swlist><stlist><!--keep--></stlist></plan>',
    ),
  })
  await page.locator('#inspect').click()
  await page.locator('#routesTab').click()
  await page.locator('#map text').filter({ hasText: /^B$/ }).click()
  await page.locator('#map text').filter({ hasText: /^C$/ }).click()
  await expect(page.locator('#routeFrom')).toHaveValue('B')
  await expect(page.locator('#routeTo')).toHaveValue('C')
  await expect(page.locator('#saveRoute')).toBeDisabled()
  await page.selectOption('#routeFrom', 'A')
  await expect(page.locator('.routeMark')).toHaveCount(3)
  await page.locator('#saveRoute').click()
  await expect(page.locator('#routeList')).toHaveValue('[A-]-[C+]')
  const plan = () => page.evaluate(() => xml())
  expect(await plan()).toContain('cmd="turnout"')
  expect(await plan()).toContain('<!--keep-->')
  await page.locator('#undo').click()
  expect(await plan()).not.toContain('swcmd')
  await page.locator('#redo').click()
  await page.selectOption('#routeFrom', 'A')
  await page.selectOption('#routeTo', 'B')
  await page.locator('#saveRoute').click()
  expect(await plan()).toContain('cmd="straight"')
})

test('independent tool and library positions survive reload', async ({ page }) => {
  await page.locator('#file').setInputFiles({
    name: 'dock.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from('<plan><tklist><tk id="T" x="1" y="1"/></tklist></plan>'),
  })
  await expect(page.locator('#map title')).toHaveCount(1)
  const plan = await page.evaluate(() => xml())
  await page.selectOption('#panelDock', 'bottom')
  await page.locator('#inspect').click()
  for (const edge of ['left', 'top', 'bottom', 'right', 'float']) {
    await page.selectOption('#workDock', edge)
    await expect(page.locator('#workArea')).toHaveAttribute('data-dock', edge)
    await expect(page.locator('#workspace')).toHaveAttribute('data-dock', 'bottom')
    const canvas = await page.locator('#map').boundingBox()
    expect(canvas.height).toBeGreaterThan(80)
  }
  await page.reload()
  await expect(page.locator('#workPanel')).toBeVisible()
  await expect(page.locator('#workDock')).toHaveValue('float')
  await expect(page.locator('#panelDock')).toHaveValue('bottom')
  expect(await page.evaluate(() => xml())).toBe(plan)
})

test('monitor reads only snapshots and keeps the editor separate', async ({ page }) => {
  const requests = []
  await page.route('http://127.0.0.1:19088/**', async (route) => {
    const req = route.request()
    requests.push([req.method(), req.url(), req.postData()])
    await route.fulfill({
      contentType: 'text/xml',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body:
        requests.length === 1
          ? '<plan><bklist><bk id="remote" locid="Train &amp; 1"/></bklist></plan>'
          : '<invalid/>',
    })
  })
  const original = await page.evaluate(() => xml())
  await page.locator('#inspect').click()
  await page.locator('#liveTab').click()
  await page.fill('#liveUrl', 'http://127.0.0.1:19088')
  expect(requests).toEqual([])
  await page.locator('#liveConnect').click()
  await expect(page.locator('#liveRows')).toContainText('Train & 1')
  await expect(page.locator('#connectionState')).toHaveText('Monitor aktiv')
  expect(requests).toEqual([['GET', 'http://127.0.0.1:19088/plan.xml?niceRoc', null]])
  await page.locator('#workClose').click()
  await page.locator('#inspect').click()
  await page.locator('#liveTab').click()
  await expect(page.locator('#liveRows')).toBeEmpty()
  await expect(page.locator('#connectionState')).toHaveText('Offline')
  await page.locator('#liveConnect').click()
  await expect(page.locator('#liveStatus')).toContainText('gestoppt')
  expect(await page.evaluate(() => xml())).toBe(original)
})

test('beta guide is bilingual, includes GPL and leaves tablet plans intact', async ({ page }) => {
  const plan = await page.evaluate(() => xml())
  for (const [width, height, language, title] of [
    [1024, 768, 'de', 'Mit einer Kopie beginnen'],
    [768, 1024, 'en', 'Start with a copy'],
    [844, 390, 'de', 'Mit einer Kopie beginnen'],
  ]) {
    await page.setViewportSize({ width, height })
    await page.selectOption('#language', language)
    await page.click('#about')
    await expect(page.locator('#aboutDialog h3')).toHaveText(title)
    await page.click('#aboutDialog summary')
    await expect(page.locator('#licenseText')).toContainText('GNU GENERAL PUBLIC LICENSE')
    await page.keyboard.press('Escape')
    await expect(page.locator('#aboutDialog')).toBeHidden()
    expect((await page.locator('#map').boundingBox()).height).toBeGreaterThan(115)
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  expect(await page.evaluate(() => xml())).toBe(plan)
})

test('automatic backups distinguish hardware changes with identical XML', async ({ page }) => {
  await page.click('#blank')
  for (const name of ['First', 'Second']) {
    await page.click('#hardware')
    await page.fill('#moduleName', name)
    await page.click('#addModule')
    await page.click('#hardwareDialog .dismiss')
    const download = page.waitForEvent('download')
    await page.click('#project')
    await download
  }
  await page.reload()
  await page.click('#versionsOpen')
  await expect(page.locator('#versions option')).toHaveCount(2)
  await page.selectOption('#versions', { index: 1 })
  page.once('dialog', (d) => d.accept())
  await page.click('#restoreVersion')
  await expect(page.locator('#moduleList button')).toHaveCount(1)
  await expect(page.locator('#moduleList')).toContainText('First')
})

test('imported routes recover their endpoints after changing levels', async ({ page }) => {
  await page.locator('#file').setInputFiles({
    name: 'levels.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from(
      '<plan><zlevel z="0"/><zlevel z="7"/><bklist><bk id="A" x="0" y="0"/><bk id="B" x="4" y="0"/></bklist><stlist><st id="R" bka="A" bkb="B" bkaside="false" bkbside="true"><actionctrl id="foreign"/></st></stlist></plan>',
    ),
  })
  await page.click('#sideRoutes')
  await page.selectOption('#routeList', 'R')
  await expect(page.locator('#saveRoute')).toBeDisabled()
  await page.click('#levels button[value="7"]')
  await expect(page.locator('#deleteRoute')).toBeDisabled()
  await page.click('#levels button[value="0"]')
  await expect(page.locator('#routeFrom')).toHaveValue('A')
  await expect(page.locator('#routeTo')).toHaveValue('B')
  await expect(page.locator('.routeMark')).toHaveCount(2)
  await expect(page.locator('#saveRoute')).toBeDisabled()
})

test('two-way block preferences propagate into both yard banks with distinct sensors', async ({
  page,
}) => {
  await page.click('#blank')
  await page.click('#macro')
  await page.selectOption('#blockSettings [name=mapping]', 'both')
  await expect(page.locator('#blockSettings [name=wait] option').first()).toHaveText('Standard · Ja')
  await page.uncheck('#exitSensor')
  await expect(page.locator('#previewBlock')).toBeDisabled()
  await page.check('#exitSensor')
  await page.fill('#blockLength', '420')
  await page.locator('#blockSettings details:has([name=waitmode]) summary').click()
  await page.selectOption('#blockSettings [name=wait]', 'true')
  await page.selectOption('#blockSettings [name=waitmode]', 'fixed')
  await page.fill('#blockSettings [name=waittime]', '35')
  await page.fill('#blockTemplateName', 'Storage')
  await page.click('#blockTemplateSave')
  await page.click('#blockDialog .dismiss')
  await page.reload()
  await page.click('#sideYard')
  await page.selectOption('#yardMode', 'pair')
  await page.fill('#yardCount', '2')
  await page.selectOption('#yardDirection', 'west')
  await page.selectOption('#yardSource', '1')
  await expect(page.locator('#yardSettings [name=mapping]')).toHaveValue('both')
  await expect(page.locator('#yardSettings [name=waittime]')).toHaveValue('35')
  await page.click('#previewYard')
  await page.click('#apply')
  const result = await page.evaluate(() => {
    const d = new DOMParser().parseFromString(checkedXML(), 'application/xml')
    return [...d.querySelectorAll('bk')].map((b) => {
      const fb = [...d.querySelectorAll('fb')].filter((s) => s.getAttribute('blockid') === b.id)
      const events = [...b.querySelectorAll('fbevent')]
      return [
        b.getAttribute('ori'),
        b.getAttribute('len'),
        b.getAttribute('waittime'),
        b.hasAttribute('manual'),
        events.length,
        events.every((e) => {
          const normal = e.getAttribute('from') === 'all'
          return (
            e.getAttribute('from') === e.getAttribute('byroute') &&
            fb.some((s) => s.id === e.id) &&
            e.id === b.id + ((e.getAttribute('action') === 'enter') === normal ? '-entry' : '-exit')
          )
        }),
      ]
    })
  })
  expect(result).toEqual(
    ['east', 'east', 'west', 'west'].map((ori) => [ori, '420', '35', false, 4, true]),
  )
  await page.click('#undo')
  await expect(page.locator('#map title')).toHaveCount(0)
  await page.click('#redo')
  expect(await page.evaluate(() => doc.querySelectorAll('fbevent').length)).toBe(16)
})

test('localized help covers static and dynamic controls and imported block extensions survive edits', async ({
  page,
}) => {
  const missing = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('input,select')]
        .filter((e) => !e.getAttribute('aria-description')?.trim())
        .map((e) => e.id || e.name || e.outerHTML.slice(0, 40)),
    )
  expect(await missing()).toEqual([])
  await page.click('#macro')
  await page.focus('#blockLength')
  await expect(page.locator('.fieldHint')).toContainText('Nutzlänge')
  expect(await missing()).toEqual([])
  await page.click('#blockDialog .dismiss')
  await page.selectOption('#language', 'en')
  await page.click('#sideYard')
  expect(await missing()).toEqual([])
  await expect(page.locator('#yardSettings [name=waittime]')).toHaveAttribute(
    'aria-description',
    /Seconds/,
  )
  await page.click('#yardDialog .dismiss')
  await page.locator('#file').setInputFiles({
    name: 'objects.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from(
      '<plan><bklist><bk id="B" type="future" x="0" y="0" waittime="14" custom="keep"><!--kept--><fbevent id="F" from="all" action="enter" use_timer2="true"/><other/></bk></bklist><fblist><fb id="F" x="4" y="0"/></fblist><sglist><sg id="G" x="5" y="0"/></sglist><swlist><sw id="S" type="threeway" x="6" y="0"/></swlist><txlist><tx id="L" x="8" y="0"/></txlist><tklist><tk id="T" x="7" y="0"/></tklist></plan>',
    ),
  })
  await expect(page.locator('#name')).toHaveText('objects.xml')
  for (const id of ['F', 'G', 'S', 'T', 'L', 'B']) {
    await page.evaluate((id) => {
      selected = items.filter((e) => e.id === id)
      editProperties()
    }, id)
    expect(await missing()).toEqual([])
    if (id !== 'B') await page.click('#propertyCancel')
  }
  const fields = page.locator('#fields')
  await fields.locator('details:has([name=speed]) summary').click()
  await fields.locator('[name=speedpercent]').fill('101')
  await expect(page.locator('#propertySave')).toBeDisabled()
  await fields.locator('[name=speedpercent]').fill('65')
  await fields.locator('[name=speed]').selectOption('percent')
  await page.click('#propertySave')
  const xmlText = await page.evaluate(() => checkedXML())
  for (const part of [
    'type="future"',
    'custom="keep"',
    '<!--kept-->',
    '<other/>',
    'speedpercent="65"',
    'use_timer2="true"',
  ])
    expect(xmlText).toContain(part)
  expect(xmlText).not.toContain('waitmode=')
})

test('hover help follows fields and labels without changing the plan or focus', async ({ page }) => {
  const xmlBefore = await page.evaluate(() => xml())
  const tooltip = page.getByRole('tooltip')
  await page.click('#macro')
  const field = page.locator('#blockLength')
  await field.hover()
  await expect(tooltip).toContainText('Nutzlänge')
  await expect(field).not.toBeFocused()
  await page.locator('#blockDialog label:has(#blockSpan) span').hover()
  await expect(tooltip).toContainText('Rasterfeldern')
  await page.locator('#blockTitle').hover()
  await expect(tooltip).toHaveCount(0)
  await page.locator('#mainSensor').hover()
  await expect(tooltip).toContainText('Belegtmelder')
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await expect(page.locator('#blockDialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.selectOption('#language', 'en')
  await page.click('#sideYard')
  await page.locator('#yardSettings details:has([name=wait]) summary').click()
  const wait = page.locator('#yardSettings [name=waitmode]')
  await wait.hover()
  await expect(tooltip).toContainText('Fixed uses')
  await page.click('#yardDialog .dismiss')
  await expect(tooltip).toHaveCount(0)
  expect(await page.evaluate(() => xml())).toBe(xmlBefore)
})

test('designer drag, custom ports, atomic application and project recovery', async ({ page }) => {
  const click = (id) => page.click('#' + id)
  await click('blank')
  await click('hardware')
  await page.fill('#moduleName', 'D')
  await click('addModule')
  await page.click('#hardwareDialog .dismiss')
  await click('macro')
  await page.fill('#blockLength', '240')
  await page.selectOption('#blockModule', 'D')
  await page.selectOption('#blockSettings [name=mapping]', 'both')
  await page.fill('#clearance', '20')
  await page.fill('#braking', '60')
  await expect(page.locator('#designReadout')).toContainText('220')
  await expect(page.locator('#zoneStops .brakeBand')).toHaveCount(2)
  const grip = page.locator('.zoneHandle').first()
  await grip.scrollIntoViewIfNeeded()
  const box = await grip.boundingBox()
  const width = (await page.locator('#zoneTrack').boundingBox()).width
  await page.mouse.move(box.x + 22, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + 22 - width / 8, box.y + 20, { steps: 5 })
  await page.mouse.up()
  const sizes = page.locator('#zoneRows [data-help=zoneLength]')
  await expect(sizes.first()).toHaveValue('50')
  await grip.press('ArrowRight')
  await expect(sizes.first()).toHaveValue('51')
  await click('moreZone')
  await expect(sizes).toHaveCount(4)
  await expect(page.locator('#blockSpan')).toHaveValue('8')
  const channels = page.locator('#zoneRows [data-help=zoneChannel]')
  await channels.last().fill('1')
  await channels.first().fill('1')
  await expect(page.locator('#previewBlock')).toBeDisabled()
  await channels.first().fill('')
  await click('previewBlock')
  await click('apply')
  const state = () => page.evaluate('JSON.stringify([formatPlanXML(checkedXML()),hardware])')
  const placed = await state()
  expect(await page.evaluate('hardware.assignments.map(a=>a.channel)')).toEqual([2, 3, 4, 1])
  expect(await page.evaluate('hardware.sections.map(s=>s.length)')).toEqual([60, 60, 60, 60])
  await click('undo')
  expect(await page.evaluate('hardware.dimensions')).toBeUndefined()
  await click('redo')
  expect(await state()).toBe(placed)
  await page.evaluate('selected=items.filter(n=>n.tagName==="bk");editProperties()')
  await page.click('#fields details:has([name=clearance]) summary')
  await page.fill('#fields [name=clearance]', '25')
  await expect(page.locator('#trainLimit')).toContainText('215')
  await click('propertySave')
  expect(await page.evaluate('hardware.dimensions[0].clearance')).toBe(25)
  await click('undo')
  expect(await state()).toBe(placed)
  const download = page.waitForEvent('download')
  await click('project')
  const buffer = await readFile(await (await download).path())
  page.once('dialog', (d) => d.accept())
  await page
    .locator('#file')
    .setInputFiles({ name: 'designed.niceroc', mimeType: 'application/zip', buffer })
  await expect(page.locator('#name')).toHaveText('designed.niceroc')
  expect(await state()).toBe(placed)
})

test('module map previews conflicts, keeps existing XML and applies addresses in one undo', async ({
  page,
}) => {
  await page
    .locator('#file')
    .setInputFiles({
      name: 'feedback.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(
        '<plan><fblist><fb id="A" x="0" y="0" custom="keep"/><fb id="B" x="1" y="0" addr="100"/><fb id="C" x="2" y="0"/></fblist></plan>',
      ),
    })
  await expect(page.locator('#name')).toHaveText('feedback.xml')
  await page.click('#hardware')
  await page.fill('#moduleName', 'RM')
  await page.fill('#moduleSize', '4')
  await page.click('#addModule')
  await page.click('#assign')
  await page.selectOption('#moduleTarget', 'fb:B')
  await page.click('#assign')
  await page.selectOption('#moduleTarget', 'fb:C')
  await page.locator('#portMap button').nth(3).click()
  await expect(page.locator('#moduleChannel')).toHaveValue('4')
  await page.click('#assign')
  await expect(page.locator('#portMap .wired')).toHaveCount(3)
  await page.click('#rangePanel summary')
  const before = await page.evaluate('xml()')
  await page.fill('#rangeStart', '100')
  await expect(page.locator('#applyAddresses')).toBeDisabled()
  await page.fill('#rangeStart', '101')
  await expect(page.locator('#addressPreview')).toContainText('104')
  expect(await page.evaluate('xml()')).toBe(before)
  await page.click('#applyAddresses')
  await page.click('#hardwareDialog .dismiss')
  const addresses = () => page.evaluate('[...doc.querySelectorAll("fb")].map(e=>e.getAttribute("addr"))')
  expect(await addresses()).toEqual(['101', '100', '104'])
  await page.click('#undo')
  expect(await page.evaluate('xml()')).toBe(before)
  expect(await page.evaluate('hardware.modules[0].range')).toBeUndefined()
  await page.click('#redo')
  await page.reload()
  expect(await addresses()).toEqual(['101', '100', '104'])
  expect(await page.evaluate('hardware.modules[0].range.first')).toBe(101)
})

test('diagonal turnout preview, alternate hand and exported routes', async ({ page }) => {
  const plan =
    '<plan><bklist><bk id="A" x="0" y="6"/><bk id="B" x="6" y="1" ori="north"/><bk id="C" x="6" y="6" ori="north"/></bklist><tklist><tk id="t1" x="4" y="6" type="curve" ori="south"/><tk id="t2" x="4" y="5" type="curve" ori="north"/><tk id="t3" x="5" y="5"/><tk id="t4" x="6" y="5" type="curve" ori="south"/></tklist></plan>'
  await page
    .locator('#file')
    .setInputFiles({ name: 'diagonal.xml', mimeType: 'text/xml', buffer: Buffer.from(plan) })
  await page.locator('[data-tool=left]').click()
  const [x, y] = await page.evaluate(
    '(()=>{const b=map.getBoundingClientRect();return [b.left+ox+6.5*scale,b.top+oy+5.5*scale]})()',
  )
  await page.mouse.move(x, y)
  const ghost = page.locator('#turnoutPreview')
  await expect(ghost).toBeVisible()
  expect(await page.evaluate('doc.querySelectorAll("sw").length')).toBe(0)
  await page.keyboard.press('r')
  await expect(ghost).toBeVisible()
  await page.mouse.click(x, y)
  const turn = () =>
    page.evaluate('Array.from(doc.querySelectorAll("sw"),s=>[attr(s,"type"),attr(s,"ori")])')
  expect(await turn()).toEqual([['right', 'south']])
  await page.locator('#undo').click()
  expect(await turn()).toEqual([])
  await page.locator('#redo').click()
  await page.reload()
  expect(await turn()).toEqual([['right', 'south']])
  await page.locator('#inspect').click()
  await page.locator('#routesTab').click()
  for (const [a, b, cmd] of [
    ['A', 'B', 'turnout'],
    ['B', 'A', 'turnout'],
    ['B', 'C', 'straight'],
    ['A', 'C', ''],
  ]) {
    await page.selectOption('#routeFrom', a)
    await page.selectOption('#routeTo', b)
    if (!cmd) {
      await expect(page.locator('#saveRoute')).toBeDisabled()
      continue
    }
    await expect(page.locator('#routeStatus')).toContainText(cmd)
    await page.locator('#saveRoute').click()
  }
  expect(
    await page.evaluate('Array.from(parse(checkedXML()).querySelectorAll("swcmd"),e=>attr(e,"cmd"))'),
  ).toEqual(['turnout', 'turnout', 'straight'])
})

test('switch a rightward diagonal exit to down with two rotations', async ({ page }) => {
  const plan =
    '<plan><bklist><bk id="A" x="4" y="0" ori="north"/><bk id="B" x="6" y="5"/><bk id="C" x="4" y="5" ori="north"/></bklist><tklist><tk id="T" x="4" y="4" type="curve" ori="east"/><tk id="U" x="5" y="5" type="curve" ori="east"/></tklist><swlist><sw id="S" x="5" y="4" ori="west" type="right" addr1="34"/></swlist></plan>'
  await page
    .locator('#file')
    .setInputFiles({ name: 'down.xml', mimeType: 'text/xml', buffer: Buffer.from(plan) })
  await page.locator('[data-tool=left]').click()
  const [x, y] = await page.evaluate(
    '(()=>{const b=map.getBoundingClientRect();return [b.left+ox+5.5*scale,b.top+oy+4.5*scale]})()',
  )
  await page.mouse.move(x, y)
  const before = await page.evaluate('xml()')
  for (const arrow of ['↑', '→', '↓', '←', '↑', '→']) {
    await expect(page.locator('#hint')).toContainText(arrow)
    await page.keyboard.press('r')
  }
  await expect(page.locator('#hint')).toContainText('↓')
  await expect(page.locator('#turnoutPreview rect')).toHaveCount(4)
  expect(await page.evaluate('xml()')).toBe(before)
  await page.mouse.click(x, y)
  const result = await page.evaluate('checkedXML()')
  expect(
    await page.evaluate(
      '!!doc.querySelector(\'sw[id="S"][type="left"][ori="north"][x="4"][y="4"][addr1="34"]\')',
    ),
  ).toBe(true)
  expect(
    await page.evaluate('!!doc.querySelector(\'tk[id="T"][type="curve"][ori="west"][x="5"][y="4"]\')'),
  ).toBe(true)
  await page.locator('#undo').click()
  expect(await page.evaluate('xml()')).toBe(before)
  await page.locator('#redo').click()
  await page.reload()
  expect(await page.evaluate('checkedXML()')).toBe(result)
  await page.locator('#inspect').click()
  await page.locator('#routesTab').click()
  await page.selectOption('#routeFrom', 'A')
  await page.selectOption('#routeTo', 'B')
  await expect(page.locator('#routeStatus')).toContainText('S · turnout')
  await page.selectOption('#routeTo', 'C')
  await expect(page.locator('#routeStatus')).toContainText('S · straight')
})

test('Pages statistics stay separate from plans and respect browser preferences', async ({ page }) => {
  const editor = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const live = 'https://omitron.github.io/niceRoc/'
  const requests = []
  await expect(page.locator('#privacy')).toBeHidden()
  await page.context().setOffline(false)
  await page.route('**/*', async (route) => {
    const req = route.request()
    if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: editor })
    if (req.url().includes('.goatcounter.com/')) requests.push(req)
    return route.abort()
  })
  for (const url of [
    'http://localhost:8765/',
    'https://someone.github.io/niceRoc/',
    'https://omitron.github.io/other/',
  ]) {
    await page.goto(url)
    await expect(page.locator('#privacy')).toBeHidden()
  }
  expect(requests).toHaveLength(0)
  await page.goto(live + '?plan=hidden.xml#secret', {
    referer: 'https://www.stummiforum.de/private?name=secret',
  })
  await expect.poll(() => requests.length).toBe(1)
  const request = requests[0]
  const url = new URL(request.url())
  expect(url.origin).toBe('https://omitron.goatcounter.com')
  expect(url.pathname).toBe('/count')
  expect(Object.fromEntries(url.searchParams)).toEqual({
    p: '/niceRoc/',
    t: 'niceRoc',
    r: 'www.stummiforum.de',
  })
  expect(request.headers().referer).toBeUndefined()
  expect(request.headers().cookie).toBeUndefined()
  await expect(page.locator('#privacy')).toHaveText('Datenschutz')
  await page.selectOption('#language', 'en')
  await page.click('#blank')
  await page.click('#privacy')
  await expect(page.locator('#privacyTitle')).toHaveText('Privacy')
  await page.click('#statisticsToggle')
  await page.reload()
  await page.click('#privacy')
  await expect(page.locator('#statisticsToggle')).toHaveText('Count future visits')
  expect(requests).toHaveLength(1)
  await page.click('#statisticsToggle')
  await page.goto(live + 'index.html')
  await expect.poll(() => requests.length).toBe(2)
  for (const [key, value] of [
    ['doNotTrack', '1'],
    ['globalPrivacyControl', true],
  ]) {
    await page.addInitScript(
      ([key, value]) => {
        Object.defineProperty(navigator, 'doNotTrack', { configurable: true, value: '0' })
        Object.defineProperty(navigator, key, { configurable: true, value })
      },
      [key, value],
    )
    await page.reload()
    await page.click('#privacy')
    await expect(page.locator('#statisticsToggle')).toBeDisabled()
  }
  expect(requests).toHaveLength(2)
})

test('review linked selection, protect unknown references and undo the cleanup', async ({ page }) => {
  const plan =
    '<plan><bklist><bk id="sb1" x="1" y="0"/><bk id="cb1" x="1" y="2"/></bklist><swlist><sw id="sw4" x="0" y="0"/><sw id="sw7" x="0" y="2"/></swlist><tklist><tk id="T" x="6" y="2" blockid="sb1" routeids="[sb1+]-[cb1-],keep"/></tklist><stlist><st id="[sb1+]-[cb1-]" bka="sb1" bkb="cb1" show="false"><swcmd id="sw4" cmd="straight"/><swcmd id="sw7" cmd="turnout"/></st></stlist></plan>'
  const select = async (data) =>
    page.evaluate(
      `load(${JSON.stringify(data)},'yard.xml');selected=items.filter(e=>e.tagName!=='tk');render();$('remove').click()`,
    )
  await select(plan.replace('</plan>', '<foreign ref="sw7"/></plan>'))
  await expect(page.locator('#deleteBlocked')).toContainText('ref → sw7')
  await expect(page.locator('#deleteConfirm')).toBeHidden()
  await page.click('#deleteCancel')
  await select(plan)
  const before = await page.evaluate('xml()')
  for (const id of ['sb1', 'cb1', 'sw4', 'sw7', 'T'])
    await expect(page.locator('#deleteCleanup')).toContainText(id)
  await page.click('#deleteConfirm')
  expect(await page.evaluate('xml()')).toContain('routeids="keep"')
  expect(await page.evaluate('xml()')).not.toContain('sb1')
  await page.click('#undo')
  expect(await page.evaluate('xml()')).toBe(before)
})

test('new level, cancel and confirm deletion with snapshot, hardware, routes and recovery', async ({
  page,
}) => {
  const plan =
    '<plan><zlevel z="0" title="Yard"/><zlevel z="4" title="Station"/><!--keep--><bklist><bk x="1" y="0" id="sb1"/><bk x="2" y="3" z="4" id="B"/></bklist><fblist><fb id="F" x="0" y="0" show="false"/></fblist><stlist><st id="internal" show="false" x="0" y="0" bka="B" bkb="B"/><st id="route" show="false" x="0" y="0" bka="sb1" bkb="B"/></stlist></plan>'
  const hw = {
    modules: [{ name: 'M', kind: 'input', channels: 8 }],
    assignments: [{ module: 'M', id: 'F', tag: 'fb', channel: 1 }],
    sections: [{ id: 'F', length: 10 }],
    dimensions: [{ id: 'sb1', braking: 0, clearance: 2 }],
  }
  await page.evaluate(
    `load(${JSON.stringify(plan)},'yard.xml',${JSON.stringify(hw)});remember=true;checkpoint()`,
  )
  await page.click('#newLevel')
  await page.locator('#levelList input').last().fill('Fresh')
  await page.click('#applyLevels')
  await expect(page.locator('#levels [aria-pressed=true]')).toHaveText('Fresh')
  const before = await page.evaluate('xml()')
  await page.click('#manageLevels')
  const remove = page.locator('.deleteLevel').first()
  await remove.click()
  await page.click('#undoLevelRemoval')
  await expect(page.locator('.levelRow')).toHaveCount(3)
  await remove.click()
  await page.click('#applyLevels')
  await expect(page.locator('#deleteScope')).toContainText('Yard (1/2)')
  await expect(page.locator('#deleteCleanup')).toContainText('M / 1')
  await page.fill('#deleteInput', 'Z 4')
  await expect(page.locator('#deleteConfirm')).toBeDisabled()
  await page.click('#deleteCancel')
  await page.click('#cancelLevels')
  expect(await page.evaluate('xml()')).toBe(before)
  await page.click('#manageLevels')
  await remove.click()
  await page.click('#applyLevels')
  await page.fill('#deleteInput', 'Z 0')
  await page.click('#deleteConfirm')
  await expect(page.locator('#levels button')).toHaveCount(2)
  const after = await page.evaluate('checkedXML()')
  expect(after).toContain('<!--keep-->')
  expect(after).toContain('id="internal"')
  expect(after).not.toContain('id="route"')
  expect(await page.evaluate('hardware.assignments.length')).toBe(0)
  expect(await page.evaluate('snapshots()[0].data')).toBe(before)
  expect(await page.evaluate('snapshots()[0].hardware')).toEqual(hw)
  await page.reload()
  await page.click('#undo')
  expect(await page.evaluate('xml()')).toBe(before)
  expect(await page.evaluate('hardware')).toEqual(hw)
  await page.click('#redo')
  expect(await page.evaluate('checkedXML()')).toBe(after)
})

test('protect last level and refuse unsafe deletion if backup fails', async ({ page }) => {
  await page.selectOption('#language', 'en')
  await page.click('#manageLevels')
  await expect(page.locator('.deleteLevel')).toBeDisabled()
  await page.click('#addLevel')
  await page.locator('.deleteLevel').first().click()
  await page.click('#applyLevels')
  await expect(page.locator('#deleteScope')).toContainText('Z 0')
  await page.fill('#deleteInput', 'Z 0')
  const original = await page.evaluate('xml()')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw Error('quota')
    }
  })
  await page.click('#deleteConfirm')
  await expect(page.locator('#deleteError')).toContainText('Backup failed')
  expect(await page.evaluate('xml()')).toBe(original)
  await page.keyboard.press('Escape')
  await expect(page.locator('#deleteDialog')).toBeHidden()
  await page.click('#cancelLevels')
  expect(await page.evaluate('xml()')).toBe(original)
})

test('names: preview, focus, swap references and undo across reload', async ({ page }) => {
  await page.evaluate(() =>
    load(
      '<plan><zlevel z="0" title="Schattenbahnhof"/><bklist><bk x="1" y="1" id="Alt1"><fbevent id="RM" from="Alt2" action="in" byroute="[Alt1+]-[Alt2-]"/></bk><bk x="7" y="1" id="Alt2"/></bklist><fblist><fb id="RM" x="5" y="1" blockid="Alt1" routeids="[Alt1+]-[Alt2-]"/></fblist><stlist><st id="[Alt1+]-[Alt2-]" show="false" x="0" y="0" bka="Alt1" bkb="Alt2"/></stlist></plan>',
      'sample.xml',
      { modules: [], assignments: [], dimensions: [{ id: 'Alt1', clearance: 10, braking: 0 }] },
    ),
  )
  await page.evaluate('remember=true;checkpoint()')
  await page.click('#openNames')
  const fields = page.locator('#nameRows input')
  await expect(fields).toHaveCount(2)
  await page.locator('#nameRows th').last().click()
  await expect(page.locator('#nameHighlight')).toHaveAttribute('x', '223')
  await fields.first().fill('Alt2')
  await expect(page.locator('#applyNames')).toBeDisabled()
  await fields.last().fill('Alt1')
  await expect(page.locator('#applyNames')).toBeEnabled()
  await expect(page.locator('#nameRows th').first()).toHaveText('Alt1')
  await page.click('#applyNames')
  const xml = await page.evaluate('checkedXML()')
  expect(xml).toContain('blockid="Alt2"')
  expect(xml).toContain('from="Alt1"')
  expect(xml).toContain('routeids="[Alt2+]-[Alt1-]"')
  expect(xml).toContain('id="[Alt2+]-[Alt1-]"')
  expect(await page.evaluate('hardware.dimensions[0].id')).toBe('Alt2')
  await page.reload()
  await page.click('#undo')
  expect(await page.evaluate('hardware.dimensions[0].id')).toBe('Alt1')
  expect(await page.evaluate('checkedXML()')).toContain('blockid="Alt1"')
})
test('names: rules, suggestions, safeguards and automatic placement', async ({ page }) => {
  await page.click('#openNames')
  await page.click('#nameRules')
  await page.check('#namingEnabled')
  await page.fill('#nameArea', 'HBF')
  await page.fill('#pattern-bk', '{area}')
  await expect(page.locator('#saveNames')).toBeDisabled()
  await page.fill('#pattern-bk', '{area}_{track:03}')
  await page.click('#saveNames')
  await page.reload()
  await page.click('#openNames')
  await page.click('#suggestNames')
  await expect(page.locator('#nameRows input').first()).toHaveValue('HBF_001')
  await page.click('#applyNames')
  expect(await page.evaluate("place('bk',30,1).id")).toBe('HBF_007')
  await page.evaluate(() =>
    load(
      '<plan><bklist><bk id="B1" x="1" y="1"/><bk id="B2" x="2" y="1" z="3"/></bklist><custom ref="B1"/></plan>',
      'sample.xml',
    ),
  )
  await page.locator('#nameRows input').fill('B2')
  await expect(page.locator('#applyNames')).toBeDisabled()
  await page.locator('#nameRows input').fill('B3')
  await expect(page.locator('#nameStatus')).toContainText('ref')
  await expect(page.locator('#applyNames')).toBeDisabled()
})

test('names: narrow screen keeps the list open and pairs blocks on one row', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 })
  await page.evaluate(() =>
    load(
      '<plan><bklist><bk id="B1" x="1" y="1"/><bk id="B2" x="6" y="1"/></bklist></plan>',
      'sample.xml',
    ),
  )
  await page.click('#openNames')
  await page.check('#pairNames')
  await page.click('#suggestNames')
  const fields = page.locator('#nameRows input')
  await expect(fields.first()).toHaveValue('SB1-01-A')
  await expect(fields.last()).toHaveValue('SB1-01-B')
  await fields.last().click()
  await expect(fields.last()).toBeFocused()
  await expect(page.locator('#nameHighlight')).toBeInViewport()
  await expect(page.locator('#namesPane')).toBeVisible()
})

test('names: macro events, sensor assignments and language switch', async ({ page }) => {
  const click = (id) => page.click('#' + id)
  await click('blank')
  await click('openNames')
  await click('nameRules')
  await page.check('#namingEnabled')
  await click('saveNames')
  await click('hardware')
  await page.fill('#moduleName', 'D')
  await page.fill('#moduleSize', '4')
  await click('addModule')
  await page.click('#hardwareDialog .dismiss')
  await click('macro')
  await page.selectOption('#blockModule', 'D')
  await page.selectOption('#blockSettings [name=mapping]', 'both')
  await click('previewBlock')
  await click('apply')
  expect(await page.evaluate('[...doc.querySelectorAll("fbevent")].map(e=>e.id)')).toEqual([
    'SB1-01-RM01',
    'SB1-01-RM03',
    'SB1-01-RM03',
    'SB1-01-RM01',
  ])
  await click('openNames')
  await page.selectOption('#nameType', 'fb')
  await page.locator('#nameRows input').first().fill('Sensor1')
  await page.selectOption('#language', 'en')
  await expect(page.locator('#namesPane thead th').last()).toHaveText('New')
  await click('applyNames')
  expect(await page.evaluate('hardware.assignments[0].id')).toBe('Sensor1')
  expect(await page.evaluate('doc.querySelector("fbevent").id')).toBe('Sensor1')
  await page.selectOption('#language', 'de')
  await click('undo')
  expect(await page.evaluate('hardware.assignments[0].id')).toBe('SB1-01-RM01')
})

test('names: suggestions are live and accepting one row leaves other drafts and XML intact', async ({
  page,
}) => {
  await page.evaluate(() =>
    load(
      '<plan><bklist><bk id="X" x="1" y="1"/><bk id="Y" x="6" y="1"/><bk id="Z" x="1" y="2"/></bklist></plan>',
      'sample.xml',
    ),
  )
  const before = await page.evaluate('xml()')
  await page.click('#openNames')
  const rows = page.locator('#nameRows tr')
  const fields = rows.locator('input')
  await expect(page.locator('#namesPane thead th')).toHaveText(['Alt', 'Vorschlag', 'Neu'])
  await expect(rows.locator('span')).toHaveText(['SB1-01', 'SB1-02', 'SB1-03'])
  await expect(page.locator('#applyNames')).toBeDisabled()
  await fields.first().fill('Eigene-ID')
  await page.check('#pairNames')
  await expect(rows.locator('span')).toHaveText(['SB1-01-A', 'SB1-01-B', 'SB1-02'])
  await rows
    .nth(1)
    .getByRole('button', { name: /SB1-01-B/ })
    .click()
  await expect(rows.nth(1)).toHaveClass('current')
  await expect(fields.nth(1)).toHaveValue('SB1-01-B')
  await expect(fields.last()).toHaveValue('Z')
  await page.click('#suggestNames')
  await expect(fields.last()).toHaveValue('SB1-02')
  await expect(fields.first()).toHaveValue('Eigene-ID')
  expect(await page.evaluate('xml()')).toBe(before)
  await page.click('#clearNames')
  await expect(fields.first()).toHaveValue('X')
  await expect(page.locator('#applyNames')).toBeDisabled()
  await rows.first().locator('button').click()
  await page.click('#applyNames')
  await expect(rows.locator('th')).toHaveText(['SB1-01-A', 'Y', 'Z'])
  await page.click('#undo')
  expect(await page.evaluate('xml()')).toBe(before)
})

test('equipment: staging sections, track connections and unknown XML survive editing and undo', async ({
  page,
}) => {
  await page.evaluate(() =>
    load(
      '<plan><bklist><bk id="B1" x="0" y="0"/></bklist><fblist><fb id="F1"/><fb id="F2"/><fb id="F3"/></fblist><sblist><sb id="SB" x="0" y="2"/></sblist><ttlist><tt id="TT" x="5" y="0"><track nr="1" custom="keep"/></tt></ttlist></plan>',
      'equipment.xml',
    ),
  )
  const edit = async (id) => page.evaluate(`selected=items.filter(e=>e.id==='${id}');editProperties()`)
  const field = (name) => page.locator('#fields [name="' + name + '"]')
  const group = async (name) => field(name).evaluate((e) => (e.closest('details').open = true))
  await edit('SB')
  await field('fbenterid').selectOption('F1')
  await group('section0_id')
  await field('section0_id').fill('A')
  await expect(page.locator('#propertySave')).toBeDisabled()
  await field('section0_fbid').selectOption('F2')
  await group('section1_id')
  await field('section1_id').fill('B')
  await field('section1_fbid').selectOption('F3')
  await page.click('#propertySave')
  const xml = await page.evaluate('checkedXML()')
  expect(xml).toContain('<section id="B" fbid="F3"')
  await edit('TT')
  await group('track1_nr')
  await field('track1_nr').fill('1')
  await expect(page.locator('#propertySave')).toBeDisabled()
  await field('track1_nr').fill('2')
  await field('track1_bkid').selectOption('B1')
  await page.click('#propertySave')
  const after = await page.evaluate('checkedXML()')
  expect(after).toContain('custom="keep"')
  expect(after).toContain('nr="2" bkid="B1"')
  await page.click('#undo')
  expect(await page.evaluate('checkedXML()')).toBe(xml)
})
test('equipment: footprints, native XML variants, routes, references and bilingual controls', async ({
  page,
}) => {
  await page.evaluate(() => {
    load(
      '<plan><zlevel z="0" title="Depot"/><bklist><bk id="B1" x="1" y="1"/><bk id="B2" x="1" y="2"/></bklist><fblist><fb id="F1" x="1" y="6"/><fb id="F2" x="6" y="6"/></fblist></plan>',
      'Depot.xml',
    )
    change(() => {
      place('levelCrossing', 5, 1, 0, 'LC')
      place('blockState', 6, 1, 0, 'SG')
      place('sensorBlock', 1, 3, 0, 'E')
      place('statusBlock', 1, 4, 0, 'S')
      place('combinedBlock', 1, 5, 0, 'C')
      place('virtualBlock', 7, 1, 0, 'V').setAttribute('slaveblocks', 'B1,B2')
      place('building', 7, 3, 0, 'H')
      const sb = place('stagingBlock', 2, 6, 0, 'SB')
      sb.setAttribute('fbenterid', 'F1')
      add(sb, 'section', { id: 'A', fbid: 'F2', len: 120 })
      const tt = place('turntable', 7, 6, 0, 'TT')
      add(tt, 'track', { nr: 0, bkid: 'B1' })
      place('traverser', 13, 1, 0, 'TR')
      doc.querySelector('bk').setAttribute('statesignal', 'SG')
    })
    fit()
  })
  await page.locator('#moreObjects summary').click()
  await expect(page.locator('#objectTools button')).toHaveCount(13)
  await page.selectOption('#language', 'en')
  await expect(page.locator('#objectTools [data-piece=traverser]')).toHaveAccessibleName('Traverser')
  expect(
    await page.evaluate(
      'items.filter(e=>["H","TT","TR"].includes(e.id)).map(e=>[e.id,size(e),size(e,1),ports(e).length])',
    ),
  ).toEqual([
    ['H', [4, 2], [2, 4], 0],
    ['TT', [5, 5], [5, 5], 1],
    ['TR', [4, 8], [8, 4], 0],
  ])
  expect(await page.evaluate('valid([[15,7,1,1]])')).toBe(false)
  expect(
    await page.evaluate(
      'findRoute(items,items.find(e=>e.id==="B1"),items.find(e=>e.id==="V")).commands',
    ),
  ).toEqual([])
  await page.click('#openNames')
  await page.locator('#nameRows input').first().fill('Main')
  await page.click('#applyNames')
  const xml = await page.evaluate('checkedXML()')
  expect(xml).toContain('slaveblocks="Main,B2"')
  expect(xml).toContain('bkid="Main"')
  expect(
    await page.evaluate(
      'parse(rocViewFile({id:0}).data).querySelectorAll("ttlist > tt,sblist > sb,bk[embeddedfb=true]").length',
    ),
  ).toBe(5)
})

test('equipment: virtual block picker and linked state signal', async ({ page }) => {
  await page.evaluate(() =>
    load(
      '<plan><bklist><bk id="A" x="0" y="0"/><bk id="B" x="5" y="0"/><bk id="V" virtual="true" x="0" y="3"/></bklist><sglist><sg id="SG" signal="blockstate" x="4" y="0"/></sglist></plan>',
      'objects.xml',
    ),
  )
  await page.evaluate('selected=[items.find(e=>e.id==="V")];editProperties()')
  await page.locator('#fields [name=virtual]').evaluate((e) => (e.closest('details').open = true))
  const pick = page.locator('#fields [data-help=addMember]')
  await pick.selectOption('B')
  await pick.selectOption('A')
  await expect(page.locator('#fields [name=slaveblocks]')).toHaveValue('B,A')
  await page.selectOption('#fields [name=statesignal]', 'SG')
  await page.click('#propertySave')
  expect(await page.evaluate('checkedXML()')).toContain('slaveblocks="B,A"')
  await page.click('#openNames')
  await page.selectOption('#nameType', 'sg')
  await page.fill('#nameRows input', 'Signal-01')
  await page.click('#applyNames')
  expect(await page.evaluate('checkedXML()')).toContain('statesignal="Signal-01"')
})
