const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict')
const data=f=>f==="config.js"?"window.cloud=true;window.bundled=[]":fs.readFileSync('public/'+f,'utf8')
let dom,w,$,click,read,code
function mount(log){
 if(dom)dom.window.close()
 dom=new JSDOM(data('index.html'),{url:'https://example.org',runScripts:'outside-only'})
 w=dom.window
 w.HTMLDialogElement.prototype.close=function(){this.open=false}
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.scrollTo=()=>{}
 if(log)w.localStorage.setItem('cadence-v1',log)
 w.eval(['moves.js','art.js','config.js','app.js'].map(data).join(';\n')+';window.access={session,current,valid,handle,selectDay,db,active,previous}')
 $=s=>w.document.querySelector(s)
 click=(a,val)=>{const elem=$('[data-act="'+a+'"]'+(val===undefined?'':'[data-v="'+val+'"]'));assert(elem,'missing '+a);elem.click()}
 read=()=>w.localStorage.getItem('cadence-v1')
}
function input(f,v,i=0){let t=$('[data-field='+f+'][data-i="'+i+'"]');t.value=v;t.dispatchEvent(new w.Event('input',{bubbles:true}))}
mount()
const today='2026-12-21',tom='2026-12-22'
w.access.selectDay(today)
assert.equal(w.access.session().items.length,11)
click('timer')
const ts=w.access.session().running
assert(ts)
click('swap');click('doswap',today+'|'+tom)
assert.equal(w.access.session().type,'cardio')
assert.equal(w.access.session().running,ts)
click('swap');click('doswap',today+'|'+tom)
click('add');click('append','bike')
assert.equal(w.access.session().items.at(-1).id,'bike')
assert.equal(w.access.session().running,ts)
input('w','17.5')
assert.equal(w.access.current().sets[1].w,17.5)
click('feel','Comfortable');click('set',0)
assert(w.access.session().rest>0)
click('done');assert.equal(w.access.current().id,'chest')
click('prev');assert.equal(w.access.current().done,true)
click('guide');assert($('#sheet').textContent.includes('Quads'));click('close')
mount(read());assert.equal(w.access.session().running,ts)
assert.equal(w.access.current().sets[0].w,17.5)
click('timer');click('finish');click('end')
assert.equal(w.access.active(),undefined)
w.access.selectDay('2026-12-24')
assert.equal(w.access.current().sets[0].w,17.5)
input('w','20');click('feel','Challenging');click('done')
w.access.selectDay('2026-12-28')
assert.equal(w.access.current().sets[0].w,20)
assert($('.hint').textContent.includes('17.5'))
click('plan');click('history')
assert($('main').textContent.includes('17.5'))
assert(w.access.valid(JSON.parse(read())))
w.access.selectDay('2026-12-28')
for(let i=0;i<11;i++){click('guide');click('close');click('done')}
assert.equal(w.access.session().index,11)
click('prev');assert.equal(w.access.current().id,'bird')
mount()
w.access.selectDay(today)
let card=$('#card')
function swipe(start,end){
 let el=$('#card'),ev={isPrimary:true,button:0,clientX:start,clientY:55,target:$('.hero'),pointerId:1}
 el.onpointerdown(ev)
 el.onpointerup({...ev,clientX:end})
}
swipe(100,300);assert.equal(w.access.current().id,'chest')
swipe(300,100);assert.equal(w.access.current().id,'leg')
console.log('All workout, clock, swap, restore, navigation and history checks passed.')
w.close()
