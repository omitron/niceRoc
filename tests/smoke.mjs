// Exercise the actual handlers with a DOM double.
import { editorContext, source } from './harness.mjs'
import { runInNewContext } from 'node:vm'
function tests() {
  assert.equal(items.filter((e) => e.tagName === 'bk').length, 6)
  assert.ok(
    valid(
      items.map((e) => rect(e)),
      items,
    ),
  )
  load(empty, 'Test')
  const ev = (x, y, pointerId = 1) => ({
    pointerId,
    clientX: ox + (x + 0.5) * scale,
    clientY: oy + (y + 0.5) * scale,
    button: 0,
  })
  function drag(x, y, a, b) {
    map.onpointerdown(ev(x, y))
    map.onpointermove(ev(a, b))
    map.onpointerup(ev(a, b))
  }
  function bend(dx, dy, vertical) {
    map.onpointerdown(ev(4, 4))
    map.onpointermove(ev(vertical ? 4 : 4 + dx, vertical ? 4 + dy : 4))
    map.onpointermove(ev(4 + dx, 4 + dy))
  }
  for (const [dx, dy, h, v] of [
    [2, 3, 'west', 'east'],
    [-2, 3, 'north', 'south'],
    [-2, -3, 'east', 'west'],
    [2, -3, 'south', 'north'],
  ]) {
    for (const vertical of [false, true]) {
      load(empty, 'L')
      choose('straight')
      bend(dx, dy, vertical)
      const previewRun = gesture.run
      assert.equal(items.length, 0)
      map.onpointerup(ev(4 + dx, 4 + dy))
      assert.equal(items.length, 6)
      assert.equal(past.length, 1)
      const corner = vertical ? 3 : 2
      for (const [i, t] of items.entries()) {
        const x = 4 + Math.sign(dx) * (vertical ? Math.max(0, i - 3) : Math.min(i, 2))
        const y = 4 + Math.sign(dy) * (vertical ? Math.min(i, 3) : Math.max(0, i - 2))
        assert.deepEqual(xy(t), [x, y])
        assert.equal(attr(t, 'type'), i === corner ? 'curve' : 'straight')
        assert.equal(
          attr(t, 'ori'),
          i === corner ? (vertical ? v : h) : i < corner === vertical ? 'north' : 'west',
        )
        assert.deepEqual(previewRun[i], [attr(t, 'type'), x, y, angle(t)])
      }
      const after = xml()
      historyStep(past, future)
      assert.equal(items.length, 0)
      historyStep(future, past)
      assert.equal(xml(), after)
    }
  }
  for (const [x, y] of [
    [4, 4],
    [5, 4],
    [6, 4],
    [6, 5],
    [6, 7],
  ]) {
    load(empty, 'Kollision')
    choose('fb')
    drag(x, y, x, y)
    const before = xml()
    choose('straight')
    bend(2, 3, false)
    assert.ok(gesture.bad)
    map.onpointerup(ev(6, 7))
    assert.equal(xml(), before)
    assert.equal(past.length, 1)
  }
  load(empty, 'Abbruch')
  choose('straight')
  bend(2, 3, true)
  map.onpointerdown(ev(2, 0, 2))
  map.onpointerup(ev(2, 0, 2))
  map.onpointerup(ev(6, 7))
  assert.equal(items.length, 0)
  assert.equal(past.length, 0)
  drag(4, 4, 5, 5)
  assert.equal(attr(items[1], 'ori'), 'west')
  load(empty, 'Test')
  choose('straight')
  drag(1, 1, 6, 1)
  assert.equal(items.length, 6)
  drag(2, 0, 2, 4)
  assert.equal(items.length, 6)
  choose('select')
  drag(0, 0, 7, 2)
  assert.equal(selected.length, 6)
  drag(1, 1, 2, 3)
  assert.equal(xy(items[0]).join(), '2,3')
  historyStep(past, future)
  assert.equal(xy(items[0]).join(), '1,1')
  historyStep(future, past)
  assert.equal(xy(items[0]).join(), '2,3')
  choose('curve')
  const before = xml(),
    old = scale
  map.onpointerdown(ev(0, 0))
  map.onpointerdown(ev(2, 0, 2))
  map.onpointermove(ev(4, 0, 2))
  map.onpointerup(ev(4, 0, 2))
  map.onpointerup(ev(0, 0))
  assert.ok(scale > old)
  assert.equal(xml(), before)
  choose('straight')
  drag(0, 0, 0, 4)
  assert.equal(items.length, 11)
  assert.equal(angle(items.at(-1)), 1)
}
runInNewContext(source + '\n(' + tests.toString() + ')()', editorContext())
console.log(
  'OK: demo, L tracks (8 directions), tracks, collisions, group move, undo/redo, pinch cancellation',
)

// Each boot runs the editor from scratch against the same browser storage.
const saved = new Map()
const storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) }
function boot(check, localStorage = storage) {
  runInNewContext(source + '\n' + check, { ...editorContext(), localStorage })
}
boot(`
 openPlan(empty,'reload.xml');
 add(doc.documentElement,'zlevel',{z:3,title:'Test'});
 refresh();switchLevel(3);
 change(()=>place('curve',4,5,2,'C'));
 zoom(1.3);window.onpagehide();
`)
boot(`
 assert.equal(title,'reload.xml');assert.equal(z,3);assert.equal(items.length,1);
 assert.equal(attr(items[0],'id'),'C');assert.ok(dirty);
 assert.equal(scale,Math.min(72,1024/18,600/10)*1.3);
 change(()=>place('straight',5,5));historyStep(past,future);
`)
boot(`
 assert.equal(items.length,1);
 change(()=>place('straight',5,5));historyStep(past,future);historyStep(future,past);
`)
boot('assert.equal(items.length,2);openPlan(empty,"new")')
boot('assert.equal(title,"new");assert.equal(items.length,0);assert.ok(!dirty)')
boot(
  `
 openPlan(empty,'quota');change(()=>place('curve',1,1));
 assert.equal(items.length,1);assert.equal($('storage').className,'warning');
`,
  {
    getItem() {
      throw Error('disabled')
    },
    setItem() {
      throw Error('quota')
    },
  },
)
console.log('OK: reload, level, zoom, edits, undo/redo persistence, new plan, storage failure')
boot(`
 openPlan(empty,'history');
 add(doc.documentElement,'zlevel',{z:0,title:'A'});
 add(doc.documentElement,'zlevel',{z:2,title:'B'});refresh();
 for(let i=0;i<120;i++){
  if(i===60)switchLevel(2);
  change(()=>place('straight',i,0,0,'t'+i),'Track '+i);
 }
 historyStep(past,future,70);
 assert.equal(z,0);assert.equal(items.length,50);assert.equal(future.length,70);
`)
boot(`
 assert.equal(past.length,50);assert.equal(future.length,70);
 historyStep(future,past,70);assert.equal(z,2);assert.equal(items.length,60);
 assert.equal(attr(items.at(-1),'id'),'t119');
 historyStep(past,future,120);assert.equal(items.length,0);
 historyStep(future,past,1);change(()=>place('curve',2,1));
 assert.equal(future.length,0);assert.equal(past.length,2);
`)
console.log('OK: 120 edits, multi-level undo/redo across reload and history branching')
