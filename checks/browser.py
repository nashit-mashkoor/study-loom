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
 p.on('pageerror',lambda e:err.append(e))
 p.on('dialog',lambda d:d.accept())
 p.route('https://mock.supabase.co/**',api)
 p.clock.set_fixed_time(dt.datetime(2026,12,21,7,tzinfo=dt.timezone.utc));p.goto(Path('dist/index.html').resolve().as_uri())
 p.get_by_label('Email').fill(user['email'])
 p.get_by_label('Password').fill('test-password')
 click(p,'Sign in')
 synced(p)
 click(p,'Overview')
 return p
assert 'mock.supabase.co' in Path('dist/index.html').read_text()
a=launch()
print('initial',db['revision'])
click(a,'Open session');click(a,'Complete today')
a.wait_for_timeout(1400)
print('updated',db['revision'])
z=launch()
assert 'How agents work' in z.locator('.hero').inner_text()
def note(p,value):
 click(p,'Open session')
 p.locator('dialog textarea').fill(value)
 click(p,'Close')
 p.wait_for_timeout(1300)
note(z,'from second')
click(a,'Sync now')
synced(a)
click(a,"Overview")
a.wait_for_timeout(500)
click(a,'Open session')
assert a.locator('dialog textarea').input_value()=='from second'
click(a,'Close')
print('two devices updated')
a.context.set_offline(True)
note(a,'offline')
a.context.set_offline(False)
a.wait_for_timeout(1800)
assert db['payload']['plans'][0]['n']['course-1']=='offline'
print('offline flushed')
click(z,'Sync now')
synced(z);click(z,'Overview')
z.wait_for_timeout(500)
a.context.set_offline(True)
note(a,'mine')
note(z,'theirs')
a.context.set_offline(False)
a.get_by_text('Use cloud copy').wait_for()
click(a,'Use cloud copy')
synced(a)
print('conflict passed')
click(a,'Sign out')
a.get_by_label('Password').wait_for()
print('signed out',err)
assert not err
a.context.close();z.context.close()
db=None
a=launch()
plan='https://docs.google.com/document/d/example/edit'
task=plan+'#heading=h.abc'
def link(p,label,value):
 click(p,label)
 p.locator('.docBox input').fill(value)
 click(p,'Save link')
link(a,'Link plan doc',plan)
click(a,'Open session')
assert a.locator('dialog .docBox a').first.get_attribute('href')==plan
link(a,'Link task doc',task)
assert a.locator('dialog .docBox a').first.get_attribute('href')==task
click(a,'Close')
synced(a)
z=launch()
assert z.locator('.docRow a').first.get_attribute('href')==task
z.set_viewport_size({'width':390,'height':844})
click(z,'Open session')
assert z.locator('dialog .docBox a').first.get_attribute('href')==task
assert z.evaluate('document.querySelector("dialog").scrollWidth<=390')
z.locator('dialog .docBox button').first.click()
click(z,'Use plan doc')
assert z.locator('dialog .docBox a').first.get_attribute('href')==plan
click(z,'Close')
synced(z)
assert 'course-0' not in db['payload']['plans'][0]['docs']
assert not err
print('Docs sync and mobile override passed')
b.close();w.stop()
