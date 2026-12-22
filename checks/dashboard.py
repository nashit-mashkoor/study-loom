from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,datetime as dt
from urllib.parse import urlparse,parse_qs
w=sync_playwright().start()
b=w.chromium.launch(args=['--no-sandbox','--disable-gpu'])
uid='00000000-0000-0000-0000-000000000001'
user=dict(id=uid,email='test@example.org',aud='authenticated',role='authenticated',app_metadata={},user_metadata={})
db=None
err=[]
def api(route):
 global db
 r=route.request
 path=urlparse(r.url)
 q=parse_qs(path.query)
 data=r.post_data_json if r.post_data else {}
 status=200
 if r.method=='OPTIONS':resp={}
 elif 'auth/v1/token' in path.path:
  resp=dict(access_token='test',token_type='bearer',expires_in=3600,expires_at=int(time.time()+3600),refresh_token='refresh',user=user)
 elif 'auth/v1' in path.path:resp=user
 elif r.method=='GET':
  resp=[db] if db and db['revision']>int(q['revision'][0].split('.')[1]) else []
 elif r.method=='POST' or r.method=='PATCH' and db['revision']==int(q['revision'][0].split('.')[1]):
  db=data
  resp=[dict(revision=db['revision'])]
 else:resp=[]
 route.fulfill(status=status,json=resp,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, POST, PATCH, OPTIONS','Content-Type':'application/json'})
def click(p,s):p.get_by_role('button',name=s,exact=True).first.click()
def synced(p):p.locator('.account').get_by_text('Synced',exact=True).wait_for()
def launch():
 ctx=b.new_context(timezone_id='Asia/Karachi')
 p=ctx.new_page()
 p.set_default_timeout(20000)
 p.on('pageerror',lambda e:(err.append(e),print(e)))
 p.on('dialog',lambda d:d.accept())
 p.route('https://mock.supabase.co/**',api)
 p.clock.set_fixed_time(dt.datetime(2026,12,21,7,tzinfo=dt.timezone.utc));p.goto(Path('dist/index.html').resolve().as_uri())
 p.get_by_label('Email').fill(user['email'])
 p.get_by_label('Password').fill('test-password')
 click(p,'Sign in')
 synced(p)
 return p
assert 'mock.supabase.co' in Path('dist/index.html').read_text()
def plan(i):
 return dict(config=dict(version=2,id='plan-'+i,title='Plan '+i,tasks=[dict(id='same',title='Read '+i,type='Reading',minutes=45,prerequisites=[])]),start='2026-12-21',off=[],s={},when={},types={},n={},settings={})
db=dict(revision=7,mutation='old',payload=dict(format='studyloom-1',active=0,plans=[plan('a'),plan('b')]))
a=launch()
a.set_default_timeout(20000)
print(a.locator('main').inner_text()[:350])
a.get_by_label('Active · Plan b').check()
assert a.locator('.agendaRow').count()==2
a.get_by_label('Shared daily limit').fill('60')
click(a,'Apply limit')
assert '45 min remaining today' in a.locator('.daily').inner_text()
a.get_by_role('button',name='Configure').last.click()
a.get_by_label('Daily minutes',exact=True).fill('60')
a.get_by_label('Sat',exact=True).fill('120')
click(a,'+ Add date')
a.get_by_label('Special date').fill('2026-12-21')
a.get_by_label('Special minutes').fill('0')
click(a,'Save schedule')
a.get_by_label('Resource name').fill('Repo')
a.get_by_label('Resource URL').fill('https://example.org/portfolio')
click(a,'Add output')
a.get_by_label('Require social proof').check()
synced(a)
print('settings saved',db['payload']['plans'][1]['config']['calendar'])
click(a,'Dashboard')
a.locator('.agendaRow').last.click()
a.get_by_label('Post or evidence URL').fill('https://example.org/post')
a.get_by_label('Additional completion condition').fill('Write summary')
click(a,'Save completion settings')
a.get_by_label('Write summary',exact=True).check()
synced(a)
a.reload()
a.locator('.daily').wait_for()
assert a.locator('.agendaRow').count()==2
assert a.get_by_role("link",name="Repo").is_visible()
revision=db['revision']
a.get_by_role('button',name='Open plan',exact=True).last.click()
a.locator('.hero').wait_for()
assert a.url.endswith('#/plans/plan-b')
assert a.locator('h1').inner_text()=='Plan b'
assert a.get_by_role("button",name="Edit schedule & settings").is_visible()
click(a,'Edit schedule & settings')
assert a.url.endswith('#/plans/plan-b/settings')
a.reload()
a.get_by_label('Daily minutes',exact=True).wait_for()
assert a.get_by_label('Daily minutes',exact=True).input_value()=='60'
a.go_back()
a.locator('.hero').wait_for()
assert a.locator('h1').inner_text()=='Plan b'
a.get_by_label('Switch plan').select_option('0')
assert a.locator('h1').inner_text()=='Plan a'
assert a.get_by_text("Repo",exact=True).count()==0
assert db['revision']==revision
click(a,'Dashboard')
a.get_by_label('Active · Plan a').uncheck()
assert a.locator('.agendaRow').count()==1
synced(a)
a.set_viewport_size({'width':390,'height':844})
assert a.evaluate("document.documentElement.scrollWidth")==390
a.get_by_role('button',name='Configure').last.click()
assert a.get_by_role('link',name='Repo').is_visible()
assert a.evaluate("document.documentElement.scrollWidth")==390
assert db['payload']['plans'][1]['evidence']['same']['confirmed']=='Write summary'
assert not err
print('PASS')
b.close();w.stop()
