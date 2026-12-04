import { expect, test, type Page } from '@playwright/test'
import { cards } from '../src/cards'
import type { Run } from '../src/practice'

async function go(page:Page,path=''){
  await page.goto('./#/'+path)
  await expect(page.locator('main h1')).toBeVisible()
}
const hasWebAudio = (page:Page) => page.evaluate(()=>Boolean(window.AudioContext || 'webkitAudioContext' in window))
const begin = (page:Page) => page.getByRole('button',{name:'はじめる',exact:true}).click()
async function current(page:Page){
  return page.evaluate(() => {
    const id=Object.keys(localStorage).find(key=>key.startsWith('onpu-draft:'))!
    const run=JSON.parse(localStorage.getItem(id)!) as Run
    return run.questions[run.index]
  })
}
test('ホームとスマートフォン縦画面、5問、続きから、履歴とプロフィールの分離',async({page})=>{
  await go(page)
  await expect(page.getByText('きょうの もくひょう',{exact:true})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await page.getByRole('link',{name:'おんぷを よんでみる'}).click()
  await page.getByLabel('もんだいの かず').selectOption('5')
  await begin(page)
  await expect(page.locator('.notation-area svg')).toBeVisible()
  for(let i=0;i<5;i++){
    const q=await current(page)
    await page.getByRole('button',{name:q.correctLabel,exact:true}).click()
    await expect(page.getByText('せいかい！',{exact:true})).toBeVisible()
    if(i===0){
      await page.getByRole('link',{name:'もどる',exact:true}).click()
      await page.reload()
      await page.getByRole('link',{name:'つづきから',exact:true}).click()
      await expect(page.getByText('せいかい！',{exact:true})).toBeVisible()
    }
    await page.getByRole('button',{name:i===4?'けっかを みる':'つぎの もんだい',exact:true}).click()
    if(i<4)await expect(page.locator('.practice-top>span')).toHaveText(`${i+2} / 5`)
  }
  await expect(page.getByText('5 / 5 せいかい',{exact:true})).toBeVisible()
  await expect(page.getByText('+8 スター',{exact:true})).toBeVisible()
  await go(page,'records')
  await expect(page.getByText('5 もん',{exact:true})).toBeVisible()
  await go(page,'settings')
  await page.getByRole('button',{name:'プロフィールを つくる'}).click()
  await page.getByLabel('あたらしい ニックネーム').fill('れん')
  await page.getByRole('button',{name:'つくる',exact:true}).click()
  await expect(page.getByLabel('ニックネーム',{exact:true})).toHaveValue('れん')
  await go(page,'records')
  await expect(page.getByText('0 もん',{exact:true})).toBeVisible()
  await go(page,'settings')
  await page.getByLabel('つかう ひと').selectOption('local')
  await expect(page.getByLabel('ニックネーム',{exact:true})).toHaveValue('おんがくたい')
  await go(page,'records')
  await expect(page.getByText('5 もん',{exact:true})).toBeVisible()
})
test('図鑑の全110枚と楽譜、すべてのカードの描画',async({page})=>{
  test.setTimeout(120000)
  await go(page,'library')
  await expect(page.getByText('110まい',{exact:true})).toBeVisible()
  await page.getByRole('searchbox',{name:'カードを さがす'}).fill('タイ')
  await expect(page.locator('.library-card').filter({hasText:'たい'})).toBeVisible()
  await go(page,'library/articulation-tie')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  for (const card of cards){
    await page.evaluate(id=>{location.hash='#/library/'+id},card.id)
    const area=page.locator('.detail-panel .notation-area')
    await expect(page.locator('main h1')).toHaveText(card.nameKana)
    if(card.notation.kind==='score')await expect(area.locator('.score svg')).toBeVisible()
    else if(card.notation.glyph)await expect(area.locator('.smufl')).toHaveText(card.notation.glyph)
    else await expect(area.locator('.symbol')).toBeVisible()
    await expect(area.getByRole('alert')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
test('暗記、記号・音価、鍵盤、聴音、音高、ステップ、苦手、総合テスト',async({page})=>{
  await go(page,'setup/flash')
  await begin(page)
  await page.getByRole('button',{name:/タップして めくる/}).click()
  await expect(page.locator('.card-details')).toBeVisible()
  await page.getByRole('button',{name:'おぼえた',exact:true}).click()
  await expect(page.locator('.practice-top>span')).toHaveText('2 / 10')
  for(const mode of ['names','meanings','length','keyboard','ear','higher','steps','review','test']){
    await go(page,'setup/'+mode)
    await begin(page)
    const q=await current(page)
    if(q.audio){
      await page.getByRole('button',{name:'おとを きく',exact:true}).click()
      if(!await hasWebAudio(page)){
        await expect(page.getByRole('alert')).toContainText('おとを ならせませんでした')
        continue
      }
    }
    if(q.keyboard) await page.locator(`.piano-key[data-midi="${q.correctAnswer}"]`).click()
    else await page.getByRole('button',{name:q.correctLabel,exact:true}).click()
    if(mode==='test'){
      await expect(page.locator('.practice-top>span')).toHaveText('2 / 10')
      await expect(page.getByText('せいかい！',{exact:true})).toHaveCount(0)
    } else await expect(page.getByText('せいかい！',{exact:true})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
})
test('リズムのカウントイン、タップ受付と結果',async({page})=>{
  await go(page,'setup/rhythm')
  await page.locator('input[type=range]').fill('160')
  await page.getByRole('button',{name:'はじめる',exact:true}).click()
  if(!await hasWebAudio(page)){
    await expect(page.getByRole('alert')).toContainText('おとを ならせませんでした')
    return
  }
  await expect(page.getByText(/カウントイン/)).toBeVisible()
  const pad=page.getByRole('button',{name:'タップ！'})
  await expect(pad).toBeVisible()
  await expect(page.getByText('0 タップ',{exact:true})).toBeVisible({timeout:7000})
  await pad.click()
  await expect(page.getByText(/ぴったり/)).toBeVisible({timeout:12000})
  await go(page,'records')
  await expect(page.getByText('1 もん',{exact:true})).toBeVisible()
})
test('JSON の不正入力と復元確認を検証する',async({page})=>{
  await go(page,'settings')
  const file=page.locator('input[type=file]')
  await file.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')})
  await expect(page.getByRole('alert')).toContainText('この ファイルは よみこめません')
  const data={version:1,profiles:[{id:'new',name:'ピアノ',avatar:'🐱',child:false,difficulty:'intermediate',goal:5}],answers:[],sessions:[]}
  await file.setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('button',{name:'おきかえる',exact:true}).click()
  await expect(page.getByLabel('ニックネーム',{exact:true})).toHaveValue('ピアノ')
})
test('初回キャッシュ後はオフラインで起動し、譜面を表示できる',async({page,context,request})=>{
  await go(page)
  const response=await request.get('./manifest.webmanifest')
  expect(response.ok()).toBeTruthy()
  const manifest=await response.json()
  expect(manifest.display).toBe('standalone')
  const supported=await page.evaluate(()=>Boolean(navigator.serviceWorker))
  test.skip(!supported,'この自動化ブラウザーでは Service Worker が提供されない')
  await expect.poll(()=>page.evaluate(async()=>Boolean((await navigator.serviceWorker.getRegistration())?.active)),{timeout:12000}).toBe(true)
  await page.reload()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link',{name:'カードずかん',exact:true}).click()
  await page.locator('a[href="#/library/treble-c4"]').click()
  await expect(page.locator('.notation-area .score svg')).toBeVisible()
  await expect(page.getByText('まんなかの ど',{exact:true})).toBeVisible()
})

test('小さいスマホで回答直後に次の問題に進める',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  for(const [mode,title] of [
    ['reading','おとの なまえ（ド・レ・ミ）を えらぼう'],
    ['names','この きごうの なまえを えらぼう'],
    ['meanings','この きごうの いみを えらぼう'],
    ['keyboard','おんぷと おなじ おとの けんばんを おそう'],
  ]) {
    await go(page,'setup/'+mode)
    if(mode==='meanings'){
      await page.getByLabel('むずかしさ').selectOption('advanced')
      await page.getByLabel('せんたくし').selectOption('4')
    }
    await begin(page)
    await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible()
    const q=await current(page)
    if(q.keyboard) {
      await page.locator(`.piano-key[data-midi="${q.correctAnswer}"]`).click()
    } else {
      const wrong=q.choices?.find(choice=>choice.value!==q.correctAnswer)
      await page.getByRole('button',{name:wrong!.label,exact:true}).click()
      await expect(page.getByText('もういちど おぼえよう',{exact:true})).toBeVisible()
    }
    const forward=page.getByRole('button',{name:'つぎの もんだい',exact:true})
    await expect(forward).toBeInViewport({ratio:1})
    const placement=await forward.evaluate(button=>{
      const box=button.getBoundingClientRect()
      const navigation=document.querySelector('.mobile-nav')!.getBoundingClientRect()
      const feedback=document.querySelector('.feedback')!.getBoundingClientRect()
      const answers=document.querySelector('.question-panel > .answers, .question-panel > .piano-scroll')!.getBoundingClientRect()
      return { beforeNav:box.bottom<=(navigation.height?navigation.top:innerHeight), beforeExplanation:box.bottom<=feedback.top, afterAnswers:box.top>=answers.bottom, scroll:window.scrollY }
    })
    expect(placement).toEqual({beforeNav:true,beforeExplanation:true,afterAnswers:true,scroll:0})
    const pwaNotice=page.getByRole('button',{name:'とじる',exact:true})
    if(await pwaNotice.isVisible())await pwaNotice.click()
    await forward.click()
    await expect(page.locator('.practice-top>span')).toHaveText('2 / 10')
    expect(await page.evaluate(()=>window.scrollY)).toBe(0)
  }
  await go(page,'setup/flash')
  await begin(page)
  await page.getByRole('button',{name:/タップして めくる/}).click()
  const rate=page.getByRole('button',{name:'おぼえた',exact:true})
  await expect(rate).toBeInViewport({ratio:1})
  expect(await rate.evaluate(button=>button.getBoundingClientRect().bottom <= document.querySelector('.card-details')!.getBoundingClientRect().top)).toBe(true)
  await rate.click()
  await expect(page.locator('.practice-top>span')).toHaveText('2 / 10')
})

test('記号問題と暗記カードの表示を個別に設定して保存できる',async({page})=>{
  await go(page,'settings')
  const symbols=page.getByLabel('きごうの もんだいを だす')
  const flash=page.getByLabel('あんきカードを だす')
  await expect(symbols).toBeChecked()
  await expect(flash).toBeChecked()
  await symbols.uncheck()
  await go(page,'learn/symbols')
  await expect(page.getByRole('link',{name:'あんきカード',exact:true})).toBeVisible()
  await expect(page.getByRole('link',{name:'きごうの なまえ',exact:true})).toHaveCount(0)
  await expect(page.getByRole('link',{name:'きごうの いみ',exact:true})).toHaveCount(0)
  for(const mode of ['test','review']){
    await go(page,'setup/'+mode)
    await begin(page)
    const modes=await page.evaluate(()=>{
      const key=Object.keys(localStorage).find(key=>key.startsWith('onpu-draft:'))!
      return (JSON.parse(localStorage.getItem(key)!) as Run).questions.map(q=>q.mode)
    })
    expect(modes.every(mode=>['reading','ear','length'].includes(mode))).toBe(true)
  }
  await go(page,'settings')
  await flash.uncheck()
  await page.reload()
  await expect(symbols).not.toBeChecked()
  await expect(flash).not.toBeChecked()
  await go(page,'learn')
  await expect(page.locator('a[href="#/learn/symbols"]')).toHaveCount(0)
  await page.goto('./#/setup/flash')
  await expect(page.getByRole('link',{name:'せっていを ひらく'})).toBeVisible()
  await go(page,'settings')
  await symbols.check()
  await go(page,'learn/symbols')
  await expect(page.getByRole('link',{name:'きごうの なまえ',exact:true})).toBeVisible()
  await expect(page.getByRole('link',{name:'あんきカード',exact:true})).toHaveCount(0)
})
