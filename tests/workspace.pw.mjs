import { test, expect } from '@playwright/test'
const app = new URL('../index.html', import.meta.url).href
const fixture =
  '<plan><zlevel z="0"/><zlevel z="1"/><bklist><bk id="A" x="0" y="0" len="400"><foreign keep="yes"/></bk><bk id="B" x="5" y="0" z="1"/></bklist><tklist><tk id="C" type="connector" x="4" y="0" tknr="23"/><tk id="D" type="concurveleft" ori="east" x="4" y="0" z="1" tknr="23"/></tklist><lclist><lc id="Outside"><bbt id="keep"/></lc></lclist><!--preserve--></plan>'
const file = (text) => ({ name: 'sample.xml', mimeType: 'text/xml', buffer: Buffer.from(text) })
test.beforeEach(async ({ page }) => {
  await page.goto(app)
  await page.locator('#file').setInputFiles(file(fixture))
  await expect(page.locator('#map title').first()).toBeAttached()
})
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]))
async function open(page) {
  await page.locator('#projectObjects').click()
  return page.locator('#objectDialog')
}
const xml = (page) => page.evaluate(() => xml())
test('hidden sensors, event editing, undo and comparison leave other definitions intact', async ({
  page,
}) => {
  const d = await open(page)
  await d.getByText('Melderpaar + Ereignisse', { exact: true }).click()
  await d.getByText('Paar vorbereiten').click()
  await d.locator('[name=addr]').first().fill('101')
  await d.locator('[name=addr]').last().fill('102')
  await d.locator('[data-child=fbevent]>summary').click()
  await d.locator('[name=action]').first().selectOption('pre2in')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Gespeichert')
  const data = await xml(page)
  for (const x of [
    'pre2in',
    'addr="102"',
    '<foreign keep="yes"',
    '<bbt id="keep"',
    '<!--preserve-->',
  ])
    expect(data).toContain(x)
  await d.locator('input[type=file]').setInputFiles(file(fixture))
  await expect(d.locator('summary').filter({ hasText: 'Zusätzlich' })).toContainText('2')
  expect(await xml(page)).toBe(data)
  await page.keyboard.press('Escape')
  await page.locator('#undo').click()
  expect(await xml(page)).not.toContain('fbevent')
})
test('paired connectors bridge levels, discovery and manual commands', async ({ page }) => {
  await page.click('#sideRoutes')
  await page.selectOption('#routeFrom', 'A')
  await page.selectOption('#routeTo', 'B')
  await expect(page.locator('#routeStatus')).toContainText('[A-]-[B+]')
  await expect(page.locator('.routeMark')).toHaveCount(2)
  await page.click('#discoverPaths')
  const d = page.locator('#objectDialog')
  await expect(d.locator('.objPath')).toHaveCount(2)
  await d.locator('.objPath input').first().check()
  await d.locator('#applyObject').click()
  await d.locator('[name=speed]').selectOption('cruise')
  await d.locator('[data-child=swcmd]>summary').click()
  await d.locator('[data-child=swcmd] button').last().click()
  await d.locator('[data-child=swcmd] [name=id]').fill('W1')
  await d.locator('[data-child=swcmd] [name=cmd]').selectOption('turnout')
  await d.locator('#applyObject').click()
  expect(await xml(page)).toContain('cmd="turnout"')
  expect(await xml(page)).toContain('speed="cruise"')
  await page.keyboard.press('Escape')
  await page.reload()
  expect(await xml(page)).toContain('cmd="turnout"')
})
test('actions, output links, hardware, schedules and references', async ({ page }) => {
  await page.selectOption('#language', 'en')
  const d = await open(page)
  async function create(tag, id, values = {}) {
    await d.locator('#objectType').selectOption(tag)
    await d.locator('#newObject').click()
    await d.locator('[name=id]').first().fill(id)
    for (const [key, val] of Object.entries(values))
      await d
        .locator('[name=' + key + ']')
        .first()
        .fill(val)
  }
  async function save() {
    await d.locator('#applyObject').click()
    await expect(d.locator('footer')).toContainText('Saved in draft')
  }
  await create('ac', 'trigger', { cmd: 'sample.xml' })
  await save()
  await create('dec', 'unit', { identifier: 'ABC' })
  await save()
  await create('co', 'panel')
  await d.locator('[name=x]').fill('12')
  await d.getByText('Interface & hardware', { exact: true }).click()
  await d.locator('[name=decid]').fill('unit')
  await d.locator('[name=inv]').selectOption('true')
  await d.locator('[data-child=actionctrl]>summary').click()
  await d.locator('[data-child=actionctrl]>button').click()
  await d.locator('[data-child=actionctrl] [name=id]').first().fill('trigger')
  await save()
  await d.locator('#objectType').selectOption('ac')
  await expect(d.locator('.objActions button').last()).toBeDisabled()
  await create('sc', 'days')
  await d.locator('[data-child=scentry]>summary').click()
  await d.locator('[data-child=scentry]>button').click()
  await d.locator('[data-child=scentry] [name=block]').fill('A')
  await save()
  for (const [tag, id, values] of [
    ['vr', 'count', { value: '7' }],
    ['link', 'group', { dst: 'A,B' }],
    ['location', 'town', { blocks: 'A,B' }],
  ]) {
    await create(tag, id, values)
    await save()
  }
  const result = await xml(page)
  for (const word of [
    '<actionctrl',
    'inv="true"',
    '<scentry',
    '<vrlist',
    '<linklist',
    '<locationlist',
    'cmd="sample.xml"',
    'decid="unit"',
  ])
    expect(result).toContain(word)
})

test('pair edits, bulk configuration and interface changes stay atomic', async ({ page }) => {
  const d = await open(page)
  await d.locator('#objectType').selectOption('tk')
  await d.getByText('Paar gemeinsam nummerieren').click()
  await d.locator('#applyObject').click()
  expect((await xml(page)).match(/tknr="20"/g)).toHaveLength(2)
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect((await xml(page)).match(/tknr="23"/g)).toHaveLength(2)
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><swlist><sw type="left" x="1" y="1" id="W1" iid="Z"/><sw type="right" x="4" y="1" id="W2" iid="Z"/></swlist></plan>',
      ),
    )
  await open(page)
  await d.locator('#objectType').selectOption('sw')
  await d.getByText('Mehrfach ändern').click()
  await d.locator('.objectMain>select').selectOption('inv')
  await d.locator('[name=inv]').selectOption('true')
  page.once('dialog', (dialog) => dialog.accept())
  await d.locator('#applyObject').click()
  expect((await xml(page)).match(/inv="true"/g)).toHaveLength(2)
  await d.locator('header').getByText('Schnittstellen').click()
  await d.locator('summary').first().click()
  await d.locator('details input').first().fill('Z2')
  page.once('dialog', (dialog) => dialog.accept())
  await d.locator('details button').first().click()
  expect((await xml(page)).match(/iid="Z2"/g)).toHaveLength(2)
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect((await xml(page)).match(/iid="Z"/g)).toHaveLength(2)
})

test('unexpected route metadata stays intact and a manual route can be defined without a path', async ({
  page,
}) => {
  const d = await open(page)
  await d.locator('#objectType').selectOption('st')
  await d.locator('[name=id]').first().fill('Custom')
  await d.locator('[name=bka]').fill('B')
  await d.locator('[name=bkb]').fill('A')
  await d.locator('[name=preferred]').fill('20')
  await d.locator('[name=bkaside]').selectOption('false')
  await d.locator('[name=bkbside]').selectOption('false')
  await d.locator('[data-child=incl] summary').click()
  await d.locator('[data-child=incl]>button').click()
  await d.locator('[data-child=incl] [name=id]').fill('Outside')
  await d.locator('#applyObject').click()
  await d.getByText('Geometrie und Schaltbefehle prüfen').click()
  await expect(d.locator('.objectMain')).toContainText('Keine passende Verbindung')
  expect(await xml(page)).toContain('preferred="20"')
  expect(await xml(page)).toContain('<incl id="Outside"')
  await page.keyboard.press('Escape')
  await page.reload()
  expect(await xml(page)).toContain('preferred="20"')
})

test.describe('compact objects', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true })
  test('tablet editing survives rotation and linked objects stay protected', async ({ page }) => {
    if (!(await page.locator('#projectObjects').isVisible())) await page.tap('#libraryToggle')
    await page.tap('#projectObjects')
    const d = page.locator('#objectDialog')
    await d.locator('[name=desc]').fill('Check')
    await page.setViewportSize({ width: 1024, height: 768 })
    await d.locator('#applyObject').tap()
    await expect(d.locator('footer')).toContainText('Gespeichert')
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await d.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBeTruthy()
    await d.locator('header button').last().tap()
    expect(await xml(page)).toContain('desc="Check"')
  })
})

test('a sensor on a different level follows the embedded block in a single-level export', async ({
  page,
}) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><zlevel z="0"/><zlevel z="1"/><bklist><bk id="B" x="0" y="0" z="1" embeddedfb="true" fbplusid="F"/></bklist><fblist><fb id="F" x="0" y="0" z="0" show="false" addr="42"/></fblist></plan>',
      ),
    )
  const levels = await page.evaluate(() =>
    [0, 1].map((id) => singleLevelFile({ id, name: 'Sample' }).data),
  )
  expect(levels[0]).not.toContain('id="F"')
  expect(levels[1]).toContain('addr="42"')
  expect(levels[1]).not.toContain('z="1"')
})

test('outputs use native addr and port with channel reservations', async ({ page }) => {
  await page
    .locator('#file')
    .setInputFiles(file('<plan><colist><co id="P" x="0" y="0"/></colist></plan>'))
  expect(
    await page.evaluate(() => {
      const m = { name: 'Test', kind: 'output', channels: 8 }
      const data = inventory({
        modules: [m],
        assignments: [{ module: 'Test', channel: 3, tag: 'co', id: 'P' }],
      })
      return previewAddresses(
        doc,
        [m],
        m,
        { first: 12, ports: 4, iid: 'V', bus: 0 },
        data.assignments,
      ).writes[0].attributes
    }),
  ).toEqual({ addr: '12', port: '3', iid: 'V' })
})

test('sensor setup previews free addresses, guards conflicts and undoes the complete batch', async ({
  page,
}) => {
  const d = await open(page)
  await d.locator('#setupPairs').click()
  await d.getByText('Alle freien auswählen').click()
  await d.locator('#pairStart').fill('101')
  await expect(d.locator('.pairTable')).toContainText('B- → 104')
  await d.locator('#applyObject').click()
  const data = await xml(page)
  expect(data.match(/<fbevent /g)).toHaveLength(8)
  expect(data.match(/<fb /g)).toHaveLength(4)
  expect(data).toContain('foreign keep="yes"')
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect(await xml(page)).not.toContain('fbevent')
  await page
    .locator('#file')
    .setInputFiles(
      file(
        fixture.replace(
          '<tklist>',
          '<fblist><fb id="taken" addr="102" show="false"/><fb id="linked" blockid="B" show="false"/></fblist><tklist>',
        ),
      ),
    )
  await open(page)
  await d.locator('#setupPairs').click()
  await expect(d.locator('.pairTable input').last()).toBeDisabled()
  await d.locator('.pairTable input').first().check()
  await d.locator('#pairStart').fill('101')
  await expect(d.locator('footer')).toContainText('taken')
  await expect(d.locator('#applyObject')).toBeDisabled()
  await d.locator('#pairInterface').fill('other')
  await expect(d.locator('#applyObject')).toBeEnabled()
})
test('new route accepts a preview and allows copying just the command sequence', async ({
  page,
}) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><bklist><bk id="A" x="0" y="0"/><bk id="B" x="5" y="0"/></bklist><swlist><sw id="S" type="left" x="4" y="0"/></swlist></plan>',
      ),
    )
  const d = await open(page)
  await d.locator('#objectType').selectOption('st')
  await d.locator('[name=bka]').fill('A')
  await d.locator('[name=bkb]').fill('B')
  await d.getByText('Weg übernehmen', { exact: true }).click()
  await expect(d.locator('[name=id]').first()).toHaveValue('[A-]-[B+]')
  await expect(d.locator('[data-child=swcmd] [name=id]')).toHaveValue('S')
  await d.locator('#applyObject').click()
  await d.locator('#newObject').click()
  await d.locator('[name=bka]').fill('B')
  await d.locator('[name=bkb]').fill('A')
  await d.locator('[data-child=swcmd]>summary').click()
  await d.getByText('Schaltbefehle kopieren', { exact: true }).click()
  await d.locator('[data-child=swcmd] select').first().selectOption('0')
  await d.getByText('Befehle einfügen').click()
  await expect(d.locator('[data-child=swcmd] [name=id]')).toHaveValue('S')
  await expect(d.locator('[name=bka]')).toHaveValue('B')
  await expect(d.locator('[name=id]').first()).toHaveValue('')
})
test('apply next keeps the filter and saves just the current object', async ({ page }) => {
  const d = await open(page)
  await d.locator('[type=search]').fill('0')
  await d.locator('[name=desc]').fill('description')
  await d.locator('#applyNext').click()
  await expect(d.locator('[name=id]').first()).toHaveValue('B')
  await expect(d.locator('[type=search]')).toHaveValue('0')
  await expect(d.locator('#applyNext')).toBeHidden()
  expect(await xml(page)).toContain('desc="description"')
})
test('turntable finds adjacent ends, keeps existing metadata and stops through routes', async ({
  page,
}) => {
  const layout =
    '<plan><ttlist><tt id="TT" x="5" y="3"><track nr="12" custom="keep"/></tt></ttlist><bklist><bk id="A" x="0" y="5"/><bk id="B" x="11" y="5"/></bklist><tklist><tk id="W" x="4" y="5"/><tk id="E" x="10" y="5"/><tk id="N" x="7" y="2" ori="north"/><tk id="off" x="6" y="8" ori="north"/><tk id="parallel" x="9" y="8" ori="west"/></tklist></plan>'
  await page.locator('#file').setInputFiles(file(layout))
  const edit = async () => {
    const center = await page.locator('#map circle[r="6"]').boundingBox()
    await page.mouse.dblclick(center.x + center.width / 2, center.y + center.height / 2)
  }
  await edit()
  await page.click('#attachTracks')
  await expect(page.locator('#propertySave')).toBeEnabled()
  await page.click('#propertySave')
  const data = await xml(page)
  expect(data.match(/<track /g)).toHaveLength(4)
  expect(data).toContain('custom="keep"')
  expect(data).toContain('gridconx="10"')
  expect(data).toContain('gridcony="5"')
  expect(
    await page.evaluate(() =>
      ports(items.find((e) => e.id === 'TT')).map((p) => railStatus(p, railNetwork(items))),
    ),
  ).toEqual(['joined', 'joined', 'joined', 'joined'])
  expect(
    await page.evaluate(() =>
      findRoute(
        items,
        items.find((e) => e.id === 'A'),
        items.find((e) => e.id === 'B'),
      ),
    ),
  ).toBeUndefined()
  await page.reload()
  await edit()
  await expect(page.locator('#attachTracks')).toBeDisabled()
  await page.click('#propertyCancel')
  await page.click('#undo')
  expect(await xml(page)).not.toContain('gridconx')
})

test('turntable spaces sockets across corners and aligns the bridge after rotation', async ({
  page,
}) => {
  for (const [ori, rotation] of [
    ['west', 0],
    ['north', 90],
  ]) {
    const layout = `<plan><ttlist><tt id="TT" x="1" y="2" ori="${ori}" bridgepos="5"><track nr="7"/><track nr="5"/><track nr="3"/></tt></ttlist></plan>`
    await page.locator('#file').setInputFiles(file(layout))
    const angles = await page.locator('#map .tableSocket circle').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { e, f } = node.transform.baseVal.getItem(0).matrix
        return (Math.atan2(f, e) * 180) / Math.PI
      }),
    )
    expect(angles).toHaveLength(3)
    angles.forEach((angle, i) => expect(angle).toBeCloseTo(-54 + 18 * i - rotation))
    await expect(page.locator('#map circle[r="6"] >> xpath=..')).toHaveAttribute(
      'transform',
      `rotate(${-36 - rotation})`,
    )
  }
})
test('route audit isolates assumptions and traces boundaries', async ({ page }) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><bklist><bk id="A" x="0" y="0"/><bk id="B" x="5" y="0"/></bklist><colist><co id="P" x="4" y="0"/></colist><stlist><st id="AB" bka="A" bkb="B" bkaside="false" bkbside="true"/></stlist></plan>',
      ),
    )
  const d = await open(page)
  await d.locator('#objectType').selectOption('st')
  await d.locator('#auditRoutes').click()
  await expect(d.locator('.routeResult')).toContainText('Nur mit Annahmen')
  await d.locator('.routeResult').click()
  await expect(page.locator('#saveRoute')).toBeDisabled()
  await expect(page.locator('#routeStatus')).toContainText('Nur Vorschau')
  await expect(page.locator('#routeTrace')).toContainText('Ausgang')
})
test('three-way branches are reversible and never connect to each other', async ({ page }) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><bklist><bk id="A" x="5" y="4"/><bk id="B" x="4" y="0" ori="north"/><bk id="C" x="4" y="5" ori="north"/></bklist><swlist><sw id="S" type="threeway" x="4" y="4"/></swlist></plan>',
      ),
    )
  await expect(page.locator('#map title')).toHaveCount(4)
  expect(
    await page.evaluate(() => {
      const [a, b, c] = items.filter((e) => e.tagName === 'bk')
      return [
        [a, b],
        [b, a],
        [a, c],
        [c, b],
      ].map(([x, y]) => findRoute(items, x, y)?.commands[0]?.cmd ?? '-')
    }),
  ).toEqual(['right', 'right', 'left', '-'])
})
test('independent block series has sequential sensors and one undo', async ({ page }) => {
  const d = await open(page)
  await d.locator('#createSeries').click()
  await d.locator('#seriesFirst').fill('SB-02')
  await d.locator('#seriesCount').fill('2')
  await d.locator('#seriesAddr').fill('103')
  await expect(d.locator('#seriesPreview')).toContainText('SB-03−'.replace('−', '-'))
  await d.locator('#applyObject').click()
  const data = await xml(page)
  expect(data).toContain('addr="106"')
  expect(data.match(/<fbevent /g)).toHaveLength(8)
  expect(data.match(/<foreign /g)).toHaveLength(1)
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect(await xml(page)).not.toContain('SB-02')
})
test('table paste and fill are atomic, filter guards hidden edits and preserves extensions', async ({
  page,
}) => {
  const d = await open(page)
  await d.locator('#openSheet').click()
  const lengths = d.locator('#objectSheet [data-key=len]')
  await lengths.first().fill('500')
  await d.getByText('Reihe fortsetzen', { exact: true }).click()
  await expect(lengths.last()).toHaveValue('501')
  await lengths.first().evaluate((input) => {
    const data = new DataTransfer()
    data.setData('text/plain', '710\n810')
    input.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
  })
  await d.locator('.objectMain input[type=search]').fill('710')
  await expect(d.locator('#applyObject')).toBeDisabled()
  await d.locator('.objectMain input[type=search]').fill('')
  await d.locator('#applyObject').click()
  expect(await xml(page)).toContain('len="810"')
  expect(await xml(page)).toContain('<foreign keep="yes"')
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect(await xml(page)).toContain('len="400"')
})
for (const mode of ['loop', 'shed'])
  test('assembly ' + mode + ' previews, connects and undoes as one', async ({ page }) => {
    await page.click('#blank')
    await page.click('#sideYard')
    await page.selectOption('#yardMode', mode)
    await page.fill('#yardPadding', '2')
    await expect(page.locator('#assemblyPreview title').first()).toBeAttached()
    await page.click('#previewYard')
    await page.click('#apply')
    expect(
      await page.evaluate(() => {
        const net = railNetwork(items)
        return net.ends.map((p) => railStatus(p, net)).filter((s) => s !== 'joined')
      }),
    ).toEqual(['open'])
    if (mode === 'shed')
      expect(await page.evaluate(() => doc.querySelectorAll('tt track[bkid]').length)).toBe(6)
    await page.click('#undo')
    await expect(page.locator('#map title')).toHaveCount(0)
  })
test('command search, XML review and protected extension round trip', async ({ page }) => {
  await page.click('#commandsOpen')
  await page.locator('#commandDialog input').fill('Tabelle')
  await page.locator('#commandDialog [data-command=table]').click()
  const d = page.locator('#objectDialog')
  await d.locator('#objectSheet [data-key=len]').first().fill('425')
  await d.locator('#applyObject').click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+k')
  await page.locator('#commandDialog [data-command=reviewXML]').click()
  await expect(page.locator('#reviewBody')).toContainText('@len')
  await expect(page.locator('#reviewBody')).not.toContainText('foreign')
  expect(await xml(page)).toContain('<!--preserve-->')
  await page.keyboard.press('Escape')
  await page.selectOption('#language', 'en')
  await page.click('#commandsOpen')
  await expect(page.locator('#commandDialog')).toContainText('First steps')
  await page.locator('#commandDialog [data-command=tool-straight]').click()
  await page.click('#commandsOpen')
  await expect(page.locator('#commandDialog')).toContainText('Recently used')
  await page.keyboard.press('Escape')
  await page.selectOption('#language', 'de')
})
test('address conflicts prevent all edits in a table', async ({ page }) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><fblist><fb id="A" addr="1" show="false"/><fb id="B" addr="2" show="false"/></fblist></plan>',
      ),
    )
  const d = await open(page)
  await d.locator('#objectType').selectOption('fb')
  await d.locator('#openSheet').click()
  const addresses = d.locator('#objectSheet [data-key=addr]')
  await addresses.first().fill('2')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('belegt')
  expect(await xml(page)).toContain('addr="1"')
  await addresses.last().fill('1')
  await d.locator('#applyObject').click()
  expect(await xml(page)).toContain('id="A" addr="2"')
})
test('custom geometry can be placed after reload without carrying hardware', async ({ page }) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><swlist><sw id="S" type="left" addr1="90" x="0" y="0"/></swlist><tklist><tk id="T" x="1" y="0"/></tklist></plan>',
      ),
    )
  await expect(page.locator('#map title')).toHaveCount(2)
  await page.evaluate(() => {
    selected = items.slice()
    render()
  })
  await page.click('#shapeSave')
  await page.fill('#shapeTemplateName', 'Branch')
  await page.click('#shapeTemplateSave')
  await page.reload()
  await page.click('#blank')
  await page.locator('#libraryList button').first().click()
  await page.click('#apply')
  await expect(page.locator('#map title')).toHaveCount(2)
  expect(await xml(page)).not.toContain('addr1')
  await page.click('#undo')
  await expect(page.locator('#map title')).toHaveCount(0)
})
for (const [kind, item, end] of [
  ['slip', '<swlist><sw type="dcrossing" id="S" x="4" y="1"/></swlist>', 6],
  [
    'turntable',
    '<ttlist><tt id="T" symbolsize="3" x="4" y="0"><track nr="0"/><track nr="24"/></tt></ttlist>',
    7,
  ],
  ['traverser', '<ttlist><tt id="T" traverser="true" x="4" y="0"><track nr="1"/></tt></ttlist>', 8],
])
  test(kind + ' is a preview only, even when both ends line up', async ({ page }) => {
    await page
      .locator('#file')
      .setInputFiles(
        file(
          `<plan><bklist><bk id="A" x="0" y="1"/><bk id="B" x="${end}" y="1"/></bklist>${item}</plan>`,
        ),
      )
    await page.click('#sideRoutes')
    await page.selectOption('#routeFrom', 'A')
    await page.selectOption('#routeTo', 'B')
    await expect(page.locator('#routeStatus')).toContainText('Nur Vorschau')
    await expect(page.locator('#saveRoute')).toBeDisabled()
  })
test('turnout grid stages paste and rejects bad batches atomically', async ({ page }) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><bklist><bk id="A" x="0" y="0"/><bk id="B" x="5" y="0"/></bklist><swlist><sw id="S" type="left" x="4" y="0"/></swlist><stlist><st id="AB" bka="A" bkb="B" bkaside="false" bkbside="true"><foreign keep="yes"/><incl id="T"/></st><st id="BA" bka="B" bkb="A" bkaside="true" bkbside="false"/></stlist></plan>',
      ),
    )
  const d = await open(page)
  await d.locator('#objectType').selectOption('st')
  await d.locator('#commandMatrix').click()
  await d.locator('summary').click()
  await d.locator('#commandPaste').fill('BA\tBAD\tturnout')
  await d.locator('#stageCommands').click()
  await d.locator('#suggestCommands').click()
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('BAD')
  expect(await xml(page)).not.toContain('swcmd')
  await d.locator('input[list=commandSwitches]').last().fill('S')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Gespeichert')
  expect((await xml(page)).match(/<swcmd/g)).toHaveLength(2)
  expect((await xml(page)).indexOf('<swcmd')).toBeLessThan((await xml(page)).indexOf('<incl'))
  expect(await xml(page)).toContain('keep="yes"')
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect(await xml(page)).not.toContain('swcmd')
})
test('an output can suggest a bend only between two facing rails on its level', async ({
  page,
}) => {
  const plan = (z) =>
    '<plan><bklist><bk id="A" x="0" y="0"/><bk id="B" x="4" y="1" ori="north"/><bk id="C" x="5" y="0" z="' +
    z +
    '"/></bklist><colist><co id="P" x="4" y="0"/></colist><stlist><st id="AB" bka="A" bkb="B" bkaside="false" bkbside="true"/></stlist></plan>'
  for (const z of [1, 0]) {
    await page.locator('#file').setInputFiles(file(plan(z)))
    const d = await open(page)
    await d.locator('#objectType').selectOption('st')
    await d.locator('#auditRoutes').click()
    if (z) {
      await expect(d.locator('.routeResult')).toContainText('Nur mit Annahmen')
      await d.locator('.routeResult').click()
      await expect(page.locator('#saveRoute')).toBeDisabled()
      await expect(page.locator('#routeStatus')).toContainText('Nur Vorschau')
    } else await expect(d.locator('.routeResult')).not.toContainText('Nur mit Annahmen')
  }
})
test('layout assistant stages assignments, paired events and both directions with one undo', async ({
  page,
}) => {
  const plan =
    '<plan><bklist><bk id="A" x="2" y="0"><foreign keep="yes"/></bk><bk id="B" x="8" y="0"/></bklist><tklist><tk id="T" x="1" y="0"/></tklist><fblist><fb id="L" x="0" y="0" addr="20"/><fb id="R" x="6" y="0" addr="21"/><fb id="BR" x="7" y="0"/></fblist></plan>'
  await page.locator('#file').setInputFiles(file(plan))
  await page.click('#sideRoutes')
  await page.click('#layoutAssistant')
  const d = page.locator('#objectDialog')
  await expect(d.locator('#applyObject')).toBeDisabled()
  await expect(d.locator('.objPath')).toHaveCount(3)
  await d.locator('.objPath').first().click()
  await d.locator('.objectMain details').nth(1).locator('label').first().click()
  expect(await xml(page)).not.toContain('blockid')
  await d.locator('#applyObject').click()
  const data = await xml(page)
  expect(data.match(/blockid="A"/g)).toHaveLength(3)
  expect(data.match(/<fbevent/g)).toHaveLength(4)
  expect(data.match(/<st /g)).toHaveLength(2)
  expect(data).toContain('keep="yes"')
  expect(data).toContain('addr="21"')
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect(await xml(page)).not.toContain('blockid')
  expect(await xml(page)).not.toContain('<st ')
  await page.click('#redo')
  expect(await xml(page)).toContain('blockid="A"')
  await page
    .locator('#file')
    .setInputFiles(file(plan.replace('x="8"', 'x="7"').replace('<fb id="BR" x="7" y="0"/>', '')))
  await page.click('#sideRoutes')
  await page.click('#layoutAssistant')
  await expect(d.locator('.objectMain details').first().locator('.objPath')).toHaveCount(0)
})
test('turnout grid keeps mixed commands and requires review for repeats', async ({ page }) => {
  await page
    .locator('#file')
    .setInputFiles(
      file(
        '<plan><bklist><bk id="A" x="0" y="0"/></bklist><swlist><sw id="S" type="left" x="4" y="0"/></swlist><stlist><st id="R"><swcmd id="S" cmd="straight" custom="keep"/><!--note--><swcmd type="sg" id="G" cmd="red"/></st></stlist></plan>',
      ),
    )
  const d = await open(page)
  await d.locator('#objectType').selectOption('st')
  await d.locator('#commandMatrix').click()
  await d.locator('#objectSheet select').first().selectOption('turnout')
  await d.locator('#objectSheet th button').click()
  await d.locator('input[list=commandSwitches]').last().fill('S')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Mehrfachbefehle')
  expect(await xml(page)).not.toContain('cmd="turnout"')
  await d.locator('.objectMain input[type=checkbox]').check()
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Gespeichert')
  expect(await xml(page)).toMatch(
    /cmd="turnout" custom="keep"[^]*<!--note-->[^]*cmd="red"[^]*cmd="straight"/,
  )
})
const eventPlan =
  '<plan><bklist><bk id="A" x="0" y="0" fbplusid="P" fbminid="M"><foreign keep="yes"/><!--keep--></bk><bk id="B" x="5" y="0"><incl id="train"/></bk><bk id="C" x="10" y="0"><fbevent id="P" action="custom" other="yes"/></bk></bklist><fblist><fb id="P" show="false"/><fb id="M" show="false"/></fblist><stlist><st id="AB" bka="A" bkb="B"/></stlist></plan>'
test('block events stage suggestions, reject invalid batches, preserve child order and undo together', async ({
  page,
}) => {
  await page.locator('#file').setInputFiles(file(eventPlan))
  const d = await open(page)
  await d.locator('#eventMatrix').click()
  await d.locator('#suggestEvents').click()
  await expect(d.locator('[list=eventSensors]')).toHaveCount(5)
  await d.locator('summary').click()
  const paste = d.locator('#eventPaste')
  await paste.fill('B\tP\tenter\nC\tM\tin')
  await d.locator('#stageEvents').click()
  await expect(d.locator('footer')).toContainText('Zeile')
  await expect(d.locator('[list=eventSensors]')).toHaveCount(5)
  await paste.fill('B\tmissing\tenter\tA\tAB\ttrue\tfalse\nB\tM\tin\tA\tAB')
  await d.locator('#stageEvents').click()
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('missing')
  await expect(d.locator('[list=eventSensors]').nth(4)).toBeFocused()
  expect((await xml(page)).match(/<fbevent/g)).toHaveLength(1)
  await d.locator('[list=eventSensors]').nth(4).fill('P')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Gespeichert')
  const data = await xml(page)
  expect(data.match(/<fbevent/g)).toHaveLength(7)
  expect(data).toMatch(
    /<!--keep-->[^]*all-reverse[^]*use_timer2="true"[^]*<incl[^]*action="custom" other="yes"/,
  )
  await page.keyboard.press('Escape')
  await page.click('#undo')
  expect((await xml(page)).match(/<fbevent/g)).toHaveLength(1)
  await page.click('#redo')
  expect(await xml(page)).toBe(data)
  await page.reload()
  await expect.poll(() => xml(page)).toBe(data)
})
test('block event editing validates route target and preserves unknown data', async ({ page }) => {
  await page.locator('#file').setInputFiles(file(eventPlan))
  const d = await open(page)
  await d.locator('#eventMatrix').click()
  await d.locator('#objectSheet th button').last().click()
  await d.locator('[list=eventSensors]').last().fill('M')
  await d.locator('[list=eventOrigins]').last().fill('A')
  await d.locator('[data-key=byroute]').last().fill('AB')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Herkunft')
  await d.locator('#objectSheet tbody button').last().click()
  await d.locator('[list=eventSensors]').first().fill('M')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Gespeichert')
  expect(await xml(page)).toContain('id="M" action="custom" other="yes"')
})
test('event table follows the filter, links default sides and rejects duplicate rows', async ({
  page,
}) => {
  await page.locator('#file').setInputFiles(file(eventPlan))
  const d = await open(page)
  await d.locator('.objectSide input[type=search]').fill('B')
  await d.locator('#eventMatrix').click()
  const table = d.locator('#objectSheet')
  await expect(table.locator('tbody tr')).toHaveCount(1)
  await table.locator('th button').click()
  await table.locator('[list=eventSensors]').fill('P')
  await table.locator('[data-key=from]').fill('all-reverse')
  await table.locator('[data-key=from]').press('Tab')
  await expect(table.locator('[data-key=byroute]')).toHaveValue('all-reverse')
  await table.locator('th button').click()
  await table.locator('[list=eventSensors]').last().fill('P')
  await table.locator('[data-key=from]').last().fill('all-reverse')
  await table.locator('[data-key=from]').last().press('Tab')
  await d.locator('#applyObject').click()
  await expect(d.locator('footer')).toContainText('Doppeltes Ereignis')
  expect((await xml(page)).match(/<fbevent/g)).toHaveLength(1)
})
test('file formatting preserves text, opaque extensions and save state across repeated writes', async ({
  page,
}) => {
  const plan =
    '<plan>   <bklist><bk id="A" x="0" y="0"><!--note--><fbevent id="F"/></bk></bklist><fblist><fb id="F" show="false"/></fblist><foreign>  <bk><x/></bk> </foreign><txlist><tx>  X <b/> Y  </tx><tx><![CDATA[ <raw/> ]]></tx></txlist><stlist xml:space="preserve"> <st id="S"/> </stlist></plan>'
  await page.addInitScript(() => {
    window.saved = ''
    window.showSaveFilePicker = async () => ({
      name: 'pretty.xml',
      getFile: async () => ({
        name: 'pretty.xml',
        text: async () => window.saved,
        size: window.saved.length,
      }),
      createWritable: async () => ({
        write: async (data) => {
          window.saved = data
        },
        close: async () => {},
      }),
    })
  })
  await page.reload()
  await page.locator('#file').setInputFiles(file(plan))
  page.on('dialog', (d) => d.accept())
  await page.click('#saveAs')
  await expect
    .poll(() => page.evaluate(() => window.saved))
    .toContain('\n      <!--note-->\n      <fbevent id="F"/>\n    </bk>')
  const data = await page.evaluate(() => window.saved)
  for (const part of [
    '<foreign>  <bk><x/></bk> </foreign>',
    '<tx>  X <b/> Y  </tx>',
    '<![CDATA[ <raw/> ]]>',
    '<stlist xml:space="preserve"> <st id="S"/> </stlist>',
  ])
    expect(data).toContain(part)
  expect(await page.evaluate(() => formatPlanXML(window.saved))).toBe(data)
  expect(await xml(page)).toBe(plan)
  expect(await page.evaluate(() => original)).toBe(plan)
  await page.click('#save')
  await expect.poll(() => page.evaluate(() => saving)).toBe(false)
  expect(await page.evaluate(() => window.saved)).toBe(data)
})
