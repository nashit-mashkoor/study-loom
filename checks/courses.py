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
 click(p,'Overview')
 return p
assert 'mock.supabase.co' in Path('dist/index.html').read_text()
a=launch()
print('ready')
# Check the rendered layout without storing any account data
click(a,'Open session');click(a,'Complete today')
click(a,'Courses')
print(a.locator('.courseCard h2').all_text_contents())
click(a,'View Stanford CS329Z')
assert '1/' in a.locator('.courseHero').inner_text()
click(a,'Courses')
click(a,'Add course')
a.locator('.choice').filter(has_text='SQL performance').click()
print(a.locator('.preview').inner_text()[:250])
click(a,'Add to plan')
assert '1 of 47' in a.locator('.shelf').inner_text()
click(a,'Courses')
click(a,'View SQL performance')
assert a.locator('.session').count()==4
click(a,'Courses')
click(a,'New plan')
a.get_by_label('Plan name').fill('Another training')
a.locator('.choice').filter(has_text='CMU 11-768').first.click()
click(a,'Create plan')
assert 'Another training' in a.locator('h1').inner_text()
click(a,'Courses')
a.set_viewport_size({'width':390,'height':844})
# Check the rendered layout without storing any account data
assert a.evaluate('document.documentElement.scrollWidth')==390
a.get_by_label('Switch plan').select_option('0')
assert '1 of 47' in a.locator('.shelf').inner_text()
synced(a)
a.reload()
click(a,"Overview")
a.locator('.hero').wait_for()
print('after reload',a.locator('.stats').inner_text())
assert '1 of 47' in a.locator('.shelf').inner_text()
assert not err
a.context.close()
legacy=json.loads(Path('courses/ai-agents.json').read_text())
del legacy['courses']
for a in legacy['tasks']+legacy['milestones']:a.pop('course',None)
old=dict(config=legacy,start='2026-12-21',s={'course-0':'Done'},when={'course-0':'2026-12-21'},types={'course-1':'Watch'},off=[],n={'course-0':'recorded'},settings={'cmu-a1':{'note':'keep'}})
db=dict(revision=7,mutation='old',payload=dict(format='studyloom-1',active=0,plans=[old]))
a=launch()
assert db['revision']==7
assert '1 of 47' in a.locator('.shelf').inner_text()
click(a,'Add')
click(a,'Import course')
a.locator('#file').set_input_files('courses/sql.json')
click(a,'Preview schedule')
with a.expect_download() as item:
 click(a,'Add to plan')
assert json.loads(Path(item.value.path()).read_text())['plans'][0]==old
synced(a)
assert len(db['payload']['plans'][0]['config']['courses'])==3
for k in ['when','s','n','off','types','settings']:assert db['payload']['plans'][0][k]==old[k]
click(a,'Resources')
click(a,'SQL performance')
assert a.locator('.session').count()==4
click(a,'Add')
click(a,'Add tasks')
a.locator('.importer select').select_option('sql-performance')
click(a,'Use example')
click(a,'Preview schedule')
click(a,'Add to plan')
synced(a)
assert next(x for x in db['payload']['plans'][0]['config']['tasks'] if x['id']=='review-notes')['course']=='sql-performance'
click(a,'Add')
click(a,'Update plan')
field=a.get_by_label('Configuration')
data=json.loads(field.input_value())
next(x for x in data['tasks'] if x['id']=='course-0')['minutes']=75
field.fill(json.dumps(data))
click(a,'Preview schedule')
a.get_by_text('Saved work would be lost',exact=False).first.wait_for()
assert not err
print('legacy import, backup, filtered course, add tasks and edit guard passed')
b.close();w.stop()
