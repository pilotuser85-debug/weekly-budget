#!/usr/bin/env python3
"""Checks run before every release. All data here is made up.
Needs: pip install playwright && playwright install chromium, and Node."""
import datetime,json,pathlib,subprocess,sys
from playwright.sync_api import sync_playwright

ROOT=pathlib.Path(__file__).resolve().parent.parent
NOW=datetime.datetime(2027,1,1,10,0)   # a Friday, the first day of a week
DATA={"wizDone":True,"simple":False,"startDate":"2026-12-25","trackFrom":"2027-01-01","pay":"1000","payFreq":"weekly","payDow":"5","weekStart":5,"auto":False,
 "accounts":[{"id":"chk","type":"bank","name":"Checking","balance":"1500"},{"id":"sav","type":"bank","name":"Savings","balance":"200"},
  {"id":"card","type":"credit","name":"Card","balance":"500","limit":"2000","apr":"20","payment":"50","dueDay":"6","freq":"monthly","bank":"chk"},
  {"id":"loan","type":"loan","name":"Loan","balance":"3000","apr":"6","payment":"100","dueDay":"5","freq":"monthly","endDate":"2029-01-05","bank":"chk"}],
 "bills":[{"id":"rent","name":"Rent","amount":"400","date":"2027-01-04","freq":"monthly","cat":"Housing","bank":"chk"},
  {"id":"old","name":"Old bill","amount":"300","date":"2026-12-28","freq":"once","cat":"Other","bank":"chk"}]}
HELPERS="""()=>{window.T={wk:()=>W.find(w=>w.start<=today()&&today()<addD(w.start,7)),acct:id=>S.accounts.find(a=>a.id===id),bal:()=>['card','chk'].map(id=>T.acct(id).balance),
 item(id){const o=occurrences(pd('2026-12-25'),pd('2027-01-08')).find(o=>o.acct===id||o.src==='b'+id||o.name.startsWith(id));OCC[o.key]=o;return o},
 out(){return (pulledThisWeek(T.wk()).find(x=>x.id==='chk')||{}).out||0}}}"""
results=[];errors=[]
def check(name,got,want):
    ok=got==want;results.append(ok);print(('ok   ' if ok else 'FAIL ')+name+('' if ok else f': got {got!r}, wanted {want!r}'))

def fresh(browser,width=1366):
    ctx=browser.new_context(viewport={'width':width,'height':850});pg=ctx.new_page()
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.route('http*://**',lambda r:r.abort())
    pg.clock.set_fixed_time(NOW)
    pg.add_init_script("if(!localStorage.getItem('weeklyBudget.v1'))localStorage.setItem('weeklyBudget.v1',%s)"%json.dumps(json.dumps(DATA)))
    pg.goto((ROOT/'index.html').as_uri());ready(pg);return ctx,pg
def ready(pg):
    pg.wait_for_function("()=>typeof S!=='undefined'&&S.accounts.length>=0&&typeof W!=='undefined'&&document.querySelector('nav button.on')")
    pg.wait_for_timeout(700);pg.evaluate(HELPERS);clear(pg)
def clear(pg): pg.evaluate("()=>document.querySelectorAll('.ov,.toast').forEach(e=>e.remove())")
def J(pg,s):
    r=pg.evaluate(s);pg.wait_for_timeout(40);return r
def press(pg,sel):
    pg.click(sel);pg.wait_for_timeout(300)

with sync_playwright() as p:
    import os
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    for width in (1366,380):
        ctx,pg=fresh(b,width);bad=[]
        for sid in J(pg,"()=>[...document.querySelectorAll('.sec')].map(s=>s.id)"):
            J(pg,f"()=>showSec('{sid}')");clear(pg)
            if J(pg,"()=>document.documentElement.scrollWidth-innerWidth")>1: bad.append(sid+' too wide')
            if J(pg,"()=>/NaN|undefined|Invalid Date|\\[object/.test(document.body.innerText)"): bad.append(sid+' bad text')
        check(f'every screen at {width}px',bad,[]);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"()=>togglePaid(T.item('card').key,true)");check('ticking lowers card and bank',J(pg,"()=>T.bal()"),['450','1450'])
    J(pg,"()=>togglePaid(T.item('card').key,false)");check('unticking puts both back',J(pg,"()=>T.bal()"),['500','1500'])
    J(pg,"()=>togglePaid(T.item('card').key,true)")
    J(pg,"()=>{T.acct('card').balance='800';T.acct('chk').balance='900';balTyped(T.acct('chk'));save()}")
    J(pg,"()=>togglePaid(T.item('card').key,false)");check('untick keeps balances typed afterwards',J(pg,"()=>T.bal()"),['800','900']);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"()=>togglePaid(T.item('Old bill').key,true)");check('old week payment is not "taken out this week"',J(pg,"()=>T.out()"),0)
    J(pg,"()=>recordSpend({date:iso(today()),amount:'20',cat:'Other',note:'x',bank:'chk'})");check('spending is counted once',J(pg,"()=>T.out()"),20)
    J(pg,"()=>{T.acct('chk').balance='700';balTyped(T.acct('chk'));save()}")
    J(pg,"()=>{const x=S.spendLog[0],u=unSpend(x.id);paySpend(x,u.kept);save()}");check('editing spending keeps a typed balance',J(pg,"()=>T.acct('chk').balance"),'700');ctx.close()

    ctx,pg=fresh(b)
    add="()=>{recordSpend({date:iso(today()),amount:'25',cat:'Food',note:'Lunch',freq:'none',bank:'card'})}"
    J(pg,"()=>{T.acct('card').balAt='2026-12-01'}");J(pg,add)
    check('card spending raises the card, not the bank',J(pg,"()=>T.bal()"),['525','1500'])
    check('card spending is not taken from the week',J(pg,"()=>T.wk().rem===computeWeeks().find(w=>w.wi===T.wk().wi).rem&&T.wk().bills.find(x=>x.name==='Lunch').noncash"),True)
    J(pg,"()=>{setSpendAcct(S.spendLog[0],'chk')}");check('moving it to the bank moves the money',J(pg,"()=>T.bal()"),['500','1475'])
    J(pg,"()=>{setSpendAcct(S.spendLog[0],'card')}");check('and back to the card',J(pg,"()=>T.bal()"),['525','1500'])
    J(pg,"()=>{showSec('manage')}");clear(pg)
    J(pg,"()=>document.querySelector('#spTable .del').click()");pg.wait_for_selector('.ov');press(pg,'.ov [data-ok]')
    check('deleting card spending lowers the card again',J(pg,"()=>[S.spendLog.length,...T.bal()]"),[0,'500','1500'])
    J(pg,"()=>{T.acct('card').balAt=iso(today())}");J(pg,add);pg.wait_for_selector('.ov');press(pg,'.ov [data-ok]')
    check('a card balance typed today is not raised twice',J(pg,"()=>[S.spendLog.length,...T.bal()]"),[1,'500','1500'])
    J(pg,"()=>{const x=S.spendLog[0],u=unSpend(x.id);x.amount='30';paySpend(x,u.kept);save()}")
    check('editing it keeps the typed card balance',J(pg,"()=>T.bal()"),['500','1500'])
    J(pg,"()=>{S.spendLog=[];S.paid={};S.spendLog.push({id:'o',date:iso(today()),amount:'40',cat:'Food',freq:'none'});paySpend(S.spendLog[0]);save()}")
    J(pg,"()=>{setSpendAcct(S.spendLog[0],'chk')}");pg.wait_for_selector('.ov');press(pg,'.ov [data-ok]')
    check('naming the account on an old entry can leave the balance alone',J(pg,"()=>[S.spendLog[0].bank,...T.bal()]"),['chk','500','1500'])
    J(pg,"()=>showSec('manage')");clear(pg)
    J(pg,"()=>{document.querySelectorAll('#manage details').forEach(d=>d.open=true);const f=document.querySelector('#spForm');f.querySelector('[name=amount]').value='10';f.querySelector('[name=bank]').value='sav';document.querySelector('#addSp').click()}")
    check('the add form takes it from the chosen account',J(pg,"()=>[S.spendLog[1].bank,T.acct('sav').balance]"),['sav','190']);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"()=>{T.acct('card').balance='';save()}")
    pg.clock.set_fixed_time(NOW+datetime.timedelta(minutes=1))
    J(pg,"()=>{recordSpend({date:iso(today()),amount:'25',cat:'Food',note:'Lunch',freq:'none',bank:'card'})}")
    check('card with no balance yet: purchase is added without asking',J(pg,"()=>[document.querySelectorAll('.ov').length,...T.bal()]"),[0,'25','1500'])
    J(pg,"()=>{const x=S.spendLog[0];unSpend(x.id);S.spendLog=[];save()}")
    check('card with no balance yet: deleting leaves it blank',J(pg,"()=>[...T.bal(),cardClear(T.acct('card'))]"),['','1500',False]);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"()=>{paydayCheck(T.wk().wi)}");pg.wait_for_selector('.ov');J(pg,"()=>T.acct('card').balAt=iso(today())")
    pg.fill('.ov input[name=pay]','1');pg.check('.ov label:has-text("Card") input');press(pg,'.ov [data-ok]')
    asked=pg.locator('.ov').count()
    if asked: press(pg,'.ov [data-c]')
    check('cancelled check-in changes nothing',[J(pg,"()=>S.weekPay[T.wk().wi]||null"),J(pg,"()=>Object.keys(S.paid).length"),J(pg,"()=>T.bal()")],[None,0,['500','1500']]);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"async()=>{const c=JSON.parse(JSON.stringify(S));c.accounts[2].balance='123';await loadState(JSON.stringify(c))}")
    check('restore does not mark balances as typed today',J(pg,"()=>S.accounts.filter(a=>a.balAt).length"),0)
    check('restore saves a safety copy',J(pg,"()=>fstore.get().map(c=>c.why)"),['restoring a file'])
    J(pg,"()=>{showSec('settings')}");J(pg,"()=>document.querySelector('#reset').click()");pg.wait_for_selector('.ov');press(pg,'.ov [data-ok]')
    check('clear all data clears',J(pg,"()=>S.accounts.length"),0)
    pg.reload();ready(pg)
    check('safety copy survives closing the app',J(pg,"()=>fstore.get().map(c=>c.why)"),['clearing all data','restoring a file'])
    J(pg,"()=>showSec('settings')");press(pg,'#setList [data-g="Backup and sync"]')
    press(pg,'.sfBack >> nth=0');press(pg,'.ov [data-ok]')
    check('bring back restores everything',J(pg,"()=>[S.accounts.length,T.acct('card').balance]"),[4,'123'])
    J(pg,"()=>{sampleData()}");pg.wait_for_selector('.ov');press(pg,'.ov [data-ok]')
    check('sample data saves a safety copy first',J(pg,"()=>[S.sample===true,fstore.get()[0].why,fstore.get().length]"),[True,'loading sample data',3]);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"async()=>{await safetyCopy('a test')}")
    J(pg,"()=>{setPassword()}");pg.wait_for_selector('.ov');pg.fill('.ov input[name=p1]','password123');pg.fill('.ov input[name=p2]','password123');press(pg,'.ov [data-ok]');pg.wait_for_timeout(1500)
    check('setting a password locks safety copies too',J(pg,"()=>fstore.get().map(c=>isLockedCopy(c.data))"),[True]);ctx.close()

    ctx,pg=fresh(b)
    r=J(pg,"()=>{const m={type:'loan',balance:'100000',apr:'6',payment:'900',escrow:'150',freq:'monthly'};return [payDown(m,100000,900),payDown(m,100000,100),toLoan(m)]}")
    check('escrow does not come off the loan',r,[250,0,750])
    check('an extra loan payment comes straight off the balance',J(pg,"()=>payDown({type:'loan',apr:'6',escrow:'150'},100000,500,true)"),500)
    J(pg,"()=>{S.accounts.push({id:'m',type:'loan',name:'Mortgage',balance:'100000',apr:'6',payment:'900',escrow:'150',dueDay:'5',bank:'chk',freq:'monthly'});save()}")
    pg.clock.set_fixed_time(NOW+datetime.timedelta(minutes=1))
    r=J(pg,"()=>{const o=occurrences(today(),addD(today(),40)).find(z=>z.acct==='m');OCC[o.key]=o;const c=T.acct('chk').balance;togglePaid(o.key,true);const out=[o.amt,T.acct('m').balance,num(c)-num(T.acct('chk').balance)];togglePaid(o.key,false);return [...out,T.acct('m').balance]}")
    check('mortgage bill is the full payment and only part lowers the loan',r,[900,'99750',900,'100000']);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"()=>{S.accounts.push({id:'m',type:'loan',name:'Mortgage',balance:'100000',apr:'6',payment:'900',escrow:'150',dueDay:'5',bank:'chk',freq:'monthly'});save()}")
    pg.clock.set_fixed_time(NOW+datetime.timedelta(minutes=1))
    J(pg,"()=>{const o=occurrences(today(),addD(today(),40)).find(z=>z.acct==='m');OCC[o.key]=o;window.k=o.key;togglePaid(o.key,true)}")
    check('interest and escrow are kept for each payment',J(pg,"()=>loanMonths(T.acct('m'),'2027').map(m=>[m.i,m.e,m.amt])"),[[500,150,900]])
    J(pg,"()=>{showSec('debt');document.querySelectorAll('#debt details').forEach(d=>d.open=true)}")
    check('the year total is on Debt and Goals',J(pg,"()=>[...document.querySelectorAll('#debt .ieT tr:last-child td')].map(x=>x.textContent)"),['Total','$500.00','$150.00','$250.00',''])
    J(pg,"()=>{showSec('home');showSec('debt')}")
    check('Debt and Goals opens with everything closed',J(pg,"()=>[document.querySelectorAll('#debt details').length>2,document.querySelectorAll('#debt details[open]').length]"),[True,0])
    J(pg,"()=>document.querySelectorAll('#debt details').forEach(d=>d.open=true)");J(pg,"()=>render()")
    check('an opened loan stays open after a refresh',J(pg,"()=>document.querySelector('#debt .ieL[data-loan=m]').open"),True)
    press(pg,'#debt [data-ie=m]');pg.fill('.ov input[name=i]','480');press(pg,'.ov [data-ok]')
    check('matching the statement corrects the balance',J(pg,"()=>[loanMonths(T.acct('m'),'2027')[0].i,T.acct('m').balance]"),[480,'99730'])
    J(pg,"()=>togglePaid(k,false)")
    check('unticking after an adjustment restores the balance',J(pg,"()=>T.acct('m').balance"),'100000');ctx.close()

    import sys; sys.path.insert(0,str(ROOT/'tests')); from mkstmt import make
    pdf=make('/tmp/mort_test.pdf')
    ctx,pg=fresh(b)
    check('only a mortgage has escrow',J(pg,"()=>[escrowOf({type:'loan',name:'Car',mortgage:'no',escrow:'150'}),escrowOf({type:'loan',name:'Affirm Home Depot'}),isMortgage({type:'loan',name:'Home Mortgage'})]"),[0,0,True])
    J(pg,"()=>{S.accounts.push({id:'m',type:'loan',name:'Mortgage',balance:'100000',apr:'6',payment:'900',escrow:'150',dueDay:'5',bank:'chk',freq:'monthly'});save();showSec('debt');document.querySelectorAll('#debt details').forEach(d=>d.open=true)}")
    press(pg,'#debt [data-act=pastpay]');pg.fill('.ov input[name=date]','2026-11-05');pg.fill('.ov input[name=int]','500');press(pg,'.ov [data-x]')
    check('save and add next month moves the date on',J(pg,"()=>document.querySelector('.ov input[name=date]').value"),'2026-12-05')
    pg.fill('.ov input[name=int]','498');press(pg,'.ov [data-ok]')
    check('2026 payments show without changing balances',J(pg,"()=>[loanMonths(T.acct('m'),'2026').map(m=>[m.key,m.i,m.e]),T.acct('m').balance,...T.bal()]"),[[['2026-11',500,150],['2026-12',498,150]],'100000','500','1500'])
    J(pg,"()=>{showSec('debt');document.querySelectorAll('#debt details').forEach(d=>d.open=true)}")
    with pg.expect_file_chooser() as fc: pg.click('#debt [data-act=mstmt]')
    fc.value.set_files(pdf);pg.wait_for_selector('.ov input[name=bal]',timeout=20000)
    check('the statement is read',J(pg,"()=>['date','amt','int','esc','bal','apr'].map(n=>document.querySelector('.ov [name='+n+']').value)"),['2026-12-01','900.00' if False else '900','497.51','150.00','99251.37','6.000'])
    press(pg,'.ov [data-ok]')
    check('the statement updates the month and balance',J(pg,"()=>[loanMonths(T.acct('m'),'2026').find(m=>m.key==='2026-12').i,T.acct('m').balance,S.loanHist.length]"),[497.51,'99251.37',2]);J(pg,"()=>{showSec('debt');document.querySelectorAll('#debt details').forEach(d=>d.open=true)}")
    press(pg,'#debt [data-act=closeesc]');pg.fill('.ov input[name=date]','2026-10-20');pg.fill('.ov input[name=amt]','1200');press(pg,'.ov [data-ok]')
    check('closing escrow counts in that year only',J(pg,"()=>{const t=y=>loanMonths(T.acct('m'),y).reduce((q,m)=>q+m.e,0);return [t('2026'),t('2027'),T.acct('m').balance,...T.bal()]}"),[1500,0,'99251.37','500','1500'])
    ctx.close()

    ctx,pg=fresh(b)
    J(pg,"()=>{showSec('settings')}");press(pg,'#setList [data-g="App"]');press(pg,'#pwOn')
    pg.fill('.ov input[name=p1]','short');pg.fill('.ov input[name=p2]','short');press(pg,'.ov [data-ok]')
    check('a short password keeps the box open and says why',[pg.locator('.ov .dlgErr').count(),J(pg,"()=>!!lock.key")],[1,False])
    press(pg,'.ov .showPw input')
    check('show password reveals what was typed',J(pg,"()=>[...document.querySelectorAll('.ov input[name^=p]')].map(x=>x.type)"),['text','text'])
    pg.fill('.ov input[name=p1]','password123');pg.fill('.ov input[name=p2]','password123');press(pg,'.ov [data-ok]');pg.wait_for_timeout(1500)
    check('ticking the box sets a password',J(pg,"()=>[!!lock.key,document.querySelector('#pwOn').checked]"),[True,True])
    J(pg,"""()=>{window.AndroidBridge={};window.vis=v=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}}""")
    J(pg,"()=>vis('hidden')");pg.clock.set_fixed_time(NOW+datetime.timedelta(seconds=30));J(pg,"()=>vis('visible')")
    check('phone: a quick switch away does not lock',pg.locator('#lockScr').count(),0)
    J(pg,"()=>vis('hidden')");pg.clock.set_fixed_time(NOW+datetime.timedelta(minutes=5));J(pg,"()=>vis('visible')");pg.wait_for_selector('#lockScr')
    check('phone: coming back after a minute asks again',[pg.locator('#lockScr').count(),J(pg,"()=>S.accounts.length")],[1,0])
    pg.reload();pg.wait_for_selector('#lockScr')
    check('closing and opening asks for the password',pg.locator('#lockScr').count(),1)
    press(pg,'#lockScr .showPw input')
    check('lock screen can show the password',J(pg,"()=>document.querySelector('#lkPw').type"),'text')
    pg.fill('#lkPw','password123');press(pg,'#lkGo');pg.wait_for_timeout(1500)
    check('the right password opens it',J(pg,"()=>[S.accounts.length,document.querySelectorAll('#lockScr').length]"),[4,0]);ctx.close()

    ctx,pg=fresh(b)
    J(pg,"()=>{let file='';window.W_=0;SY.avail=()=>true;SY.info=async()=>'x';SY.read=async()=>file;SY.write=async t=>{file=t;window.W_++};sstore.set({pw:'password123'})}")
    J(pg,"async()=>{S.edited='2027-01-01T10:00:00.000Z';await syncNow(false)}")
    J(pg,"()=>{S=normalize({});initForms();save();S.edited='2027-01-01T11:00:00.000Z';syncNow(false)}");pg.wait_for_selector('.ov',timeout=20000)
    check('cleared device asks before erasing the sync file',J(pg,"()=>window.W_"),1)
    press(pg,'.ov [data-ok]');pg.wait_for_timeout(1500);check('and can bring everything back',J(pg,"()=>S.accounts.length"),4);ctx.close()
    ctx,pg=fresh(b,360)
    J(pg,"""()=>{S.accounts.push({id:'m',type:'loan',name:'Home Mortgage',balance:'447504.87',orig:'450000',apr:'6.375',payment:'3066.66',escrow:'259.25',firstPay:'2026-09-01',endDate:'2056-08-01',freq:'monthly',dueDay:'1',bank:'chk',chg:[{date:'2027-01-01',amount:'3116.66'}]},
      {id:'z',type:'loan',name:'Zero',balance:'900',apr:'0',payment:'100',freq:'monthly',dueDay:'20',bank:'chk'},{id:'n',type:'loan',name:'Blank',balance:'800',apr:'',payment:'100',freq:'monthly',dueDay:'21',bank:'chk'},
      {id:'w',type:'loan',name:'Biweekly',balance:'5000',apr:'5',payment:'100',freq:'biweekly',firstPay:'2026-12-04',bank:'chk'});S.bills.push({id:'pw',name:'Power',amount:'80',date:'2027-01-02',freq:'monthly',cat:'Other',bank:'chk',varies:true},{id:'wa',name:'Water',amount:'40',date:'2027-01-03',freq:'monthly',cat:'Other',bank:'chk',varies:true});save()}""")
    check('planner uses the payment in force today',J(pg,"()=>{const a=T.acct('m'),x=payoffOrder().aval.fin.find(d=>d.id==='m');return [toLoanNow(a),x.pay,payoff(a).txt]}"),[2857.41,3116.66,'Aug 2056'])
    J(pg,"()=>showSec('debt')")
    check('only a blank rate counts as missing',J(pg,"()=>[[...document.querySelectorAll('.mrate')].map(x=>x.dataset.id),document.querySelector('#debt').innerHTML.split('Enter the APR on').length-1]"),[['n'],0])
    J(pg,"()=>{document.querySelector('[data-t=\"Missing rates\"]').open=true}");pg.fill('.mrate','0');press(pg,'#debt [data-act=saverates]')
    check('a 0 rate can be saved from the missing list',J(pg,"()=>[T.acct('n').apr,document.querySelectorAll('.mrate').length]"),['0',0])
    J(pg,"()=>{S.loanHist=[{id:'h1',loan:'w',date:'2027-01-01',amt:100,int:10,esc:0}];S.paid['aw|2027-01-01']={d:'2027-01-01',amt:100,red:90,acct:'w',due:'2027-01-01'};S.paid['aw|2027-01-15']={d:'2027-01-01',amt:100,red:90,int:9,esc:0,acct:'w',due:'2027-01-15'};save()}")
    check('every-2-weeks loans keep both payments in a month',J(pg,"()=>loanMonths(T.acct('w'),'2027').map(m=>m.amt)"),[100,100])
    check('only loans with payments get a drop-down',J(pg,"()=>[...document.querySelectorAll('.ieL')].map(x=>x.dataset.loan)"),['w'])
    J(pg,"()=>{payEntry({loan:'m',date:'2026-10-01',amt:'3116.66',int:'2387.35',esc:'259.25',bal:'448929.82',apr:'7'},'statement')}");press(pg,'.ov [data-ok]')
    check('an older statement leaves balance and rate alone',J(pg,"()=>[T.acct('m').balance,T.acct('m').apr,S.loanHist.filter(h=>h.loan==='m').length]"),['447504.87','6.375',1])
    clear(pg);J(pg,"()=>showSec('home')")
    n=J(pg,"()=>okList.filter(needsOk).length")
    press(pg,'#home [data-act=okall]');press(pg,'.ov [data-ok]')
    check('confirm all answers every amount question',[n>1,J(pg,"()=>document.querySelectorAll('#home [data-act=okamt],#home [data-act=okpaid]').length")],[True,0])
    check('net is also shown without the mortgage',J(pg,"()=>document.querySelector('#home').textContent.includes('Without mortgage')"),True)
    J(pg,"()=>showSec('overview')")
    check('year page has no repeated chart, categories or debt table',J(pg,"()=>{const t=document.querySelector('#overview').textContent;return [/Balance by week|Spending by category|Interest left/.test(t),t.includes('Without mortgage')]}"),[False,True])
    check('the year by category is on Insights',J(pg,"()=>document.querySelectorAll('#ins details.yc table').length"),1)
    split=[]
    for sid in ('home','overview','bal','debt'):
        J(pg,f"()=>{{showSec('{sid}');document.querySelectorAll('#{sid} details').forEach(d=>d.open=true)}}")
        split+=J(pg,f"()=>[...document.querySelectorAll('#{sid} .tile .v')].filter(e=>e.offsetParent&&e.getClientRects().length&&e.offsetHeight>parseFloat(getComputedStyle(e).fontSize)*1.9).map(e=>e.textContent+' {sid} '+e.offsetHeight+' '+getComputedStyle(e).fontSize+' '+e.closest('.tile').offsetWidth+' '+getComputedStyle(e).lineHeight)")
        if J(pg,"()=>document.documentElement.scrollWidth-innerWidth")>1: split.append(sid+' too wide')
    check('large totals stay on one line on a small phone',split,[]);ctx.close()

    ctx,pg=fresh(b,380);J(pg,"()=>showSec('overview')")
    got="()=>[...document.querySelectorAll('#ovBody .tile')].find(t=>t.textContent.startsWith('Received')).querySelector('.v').textContent"
    check('nothing is received before a paycheck is confirmed',J(pg,got),'$0.00')
    J(pg,"()=>{const w=T.wk();(S.depDone=S.depDone||{})[w.wi]=true;S.weekPay[w.wi]='850';save();showSec('overview')}")
    check('a confirmed paycheck shows as received',J(pg,got),'$850.00')
    check('the year page says it is a forecast',J(pg,"()=>{const t=document.querySelector('#ovBody').textContent;return [t.includes('Expected income'),t.includes('forecast'),document.documentElement.scrollWidth-innerWidth<=1]}"),[True,True,True]);ctx.close()

    ctx,pg=fresh(b,360)
    J(pg,"""()=>{for(let i=0;i<9;i++)S.paid['x'+i+'|2027-01-01']={d:'2027-01-01',amt:10+i,name:'Paid '+i};
      S.bills.push({id:'near',name:'Near',amount:'20',date:'2027-01-05',freq:'once',cat:'Other',bank:'chk',varies:true},{id:'far',name:'Far',amount:'30',date:'2027-01-20',freq:'once',cat:'Other',bank:'chk',varies:true},{id:'big',name:'Big',amount:'9000',date:'2027-02-10',freq:'once',cat:'Other',bank:'chk'});save();showSec('home')}""")
    check('amounts are only asked about a week ahead',J(pg,"()=>[...document.querySelectorAll('#home [data-act=okamt]')].map(b=>b.dataset.k.split('|')[0]).filter(k=>k==='bnear'||k==='bfar')"),['bnear'])
    J(pg,"()=>{showSec('ins');document.querySelector('#ins details.hd').open=true}")
    vis="()=>[...document.querySelectorAll('#phT .phr')].filter(r=>r.offsetParent).length"
    n=J(pg,"()=>document.querySelectorAll('#phT .phr').length")
    check('the phone shows the last five payments',[n>5,J(pg,vis)],[True,5])
    pg.fill('#phq','paid 8');check('search finds older payments',J(pg,vis),1);pg.fill('#phq','')
    press(pg,'#ins .phall');check('show all lists every payment',J(pg,vis),n)
    J(pg,"()=>{showSec('debt');document.querySelectorAll('#debt details').forEach(d=>d.open=true)}")
    row="()=>{const r=document.querySelector('.po tr:not(.hd)');return [r.offsetHeight<75,[...r.children].filter(c=>c.offsetParent).length,document.documentElement.scrollWidth-innerWidth<=1]}"
    check('payoff order is compact on the phone',J(pg,row),[True,5,True])
    press(pg,'.po tr:not(.hd)');check('tapping a debt shows payment and interest',J(pg,row)[1],7)
    J(pg,"()=>showSec('overview')")
    check('months that come up short are marked',J(pg,"()=>{const r=[...document.querySelectorAll('#ovBody tr')].find(r=>r.cells[0].textContent.startsWith('Feb'));return [!!r.querySelector('.tg.sh'),!!document.querySelector('#ovBody .shortnote'),document.documentElement.scrollWidth-innerWidth<=1]}"),[True,True,True]);ctx.close()

    b.close()

check('no page errors',errors,[])
n=subprocess.run(['node',str(ROOT/'tests'/'main_test.js')]).returncode
check('Windows backup and window guards',n,0)
print(f'{sum(results)}/{len(results)} checks passed')
sys.exit(0 if all(results) else 1)
