from pathlib import Path
import json,hashlib,sys,zipfile

import re,subprocess
root=Path(__file__).resolve().parents[1]
v=(root/'VERSION').read_text('utf8').strip()
if not re.fullmatch(r'(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)',v) or max(map(int,v.split('.')))>65535 or v=='0.0.0': raise ValueError("Invalid VERSION")
if len(sys.argv)>1 and Path(sys.argv[1]).name!=f'parts-search-v{v}.zip':raise ValueError('Archive name must match VERSION')
# Carry forward the previous release checksum so an unmodified installation can upgrade.
old=root/'checksums.json'
if old.is_file():
 old_files=json.loads(old.read_text('utf8'))
 if 'VERSION' in old_files and old_files['VERSION']!=hashlib.sha256((root/'VERSION').read_bytes()).hexdigest():
  previous=hashlib.sha256(old.read_bytes()).hexdigest()
  setup=root/'scripts/setup.cjs'
  src=setup.read_text('utf8')
  marker="const previous=["
  if src.count(marker)!=1:raise ValueError('Missing installer history')
  if previous not in src:setup.write_bytes(src.replace(marker,marker+repr(previous)+',').encode('utf8'))
def stamp(rel,pattern,target,count):
 f=root/rel
 data,n=re.subn(pattern,lambda m:target,f.read_text('utf8'),flags=re.M)
 if n!=count: raise ValueError('Release marker missing in '+rel)
 f.write_bytes(data.encode('utf8'))
stamp('SKILL.md',r'^  version: "[\d.]+"$',f'  version: "{v}"',1)
stamp('安装指南.html',r'<b data-release>[\d.]+</b>',f'<b data-release>{v}</b>',4)
stamp('assets/edge-extension/manifest.json',r'^  "version": "[\d.]+",$',f'  "version": "{v}",',1)
probe=json.loads(subprocess.check_output(['node',str(root/'scripts/version.cjs')],encoding='utf8'))
if set(probe.values())!={v}:raise ValueError('Release, skill, MCP and extension must match')
print(probe)

for cmd,verb in [('Install','install'),('Check','check'),('Uninstall','remove')]:
 s='@echo off\nsetlocal\nchcp 65001 >nul\nwhere node.exe >nul 2>&1 || (echo Please install Node.js 20+ first. & pause & exit /b 1)\n'
 if verb=='remove': s+='choice /C YN /M "Remove parts-search for this account"\nif errorlevel 2 exit /b 0\n'
 s+='node.exe "%~dp0scripts\\setup.cjs" '+verb+'\nset "rc=%errorlevel%"\nif /i not "%~1"=="--quiet" pause\nexit /b %rc%\n'
 (root/(cmd+'.cmd')).write_bytes(s.replace('\n','\r\n').encode('ascii'))
files=['Install.cmd','Check.cmd','Uninstall.cmd','SKILL.md','agents/openai.yaml','assets/Reader.cs.in','references/images.md','references/third-party.txt','references/upstream-LICENSE.txt','安装指南.html']+['assets/edge-extension/'+x for x in ['catalog.js','manifest.json','markets.js','routes.js','worker.js']]+['scripts/'+x for x in ['client.mjs','picture.mjs','read.mjs','sdk.mjs','server.mjs','setup.cjs']]
files+=['assets/edge-extension/misumi.js','assets/edge-extension/cad.js','references/jlcfa.md','scripts/cad.mjs','scripts/fa-pdf.cjs','scripts/verify-cad.cjs']+['assets/pw/'+x for x in ['index.js','package.json','browsers.json','NOTICE','LICENSE','ThirdPartyNotices.txt','lib/bootstrap.js','lib/coreBundle.js','lib/utilsBundle.js','lib/utilsBundle.js.LICENSE','lib/serverRegistry.js','lib/serverRegistry.js.LICENSE','lib/package.js']]
files+=['assets/edge-extension/misumi-cad.js','assets/priority-defaults.json','assets/Priority.cs','scripts/priority.mjs','Priority.cmd']
files+=['VERSION','scripts/version.cjs','scripts/package.py','scripts/settings-host.mjs','assets/Settings.cs.in']+['assets/edge-extension/'+f for f in ['popup.js','popup.html','popup.css','status.js']]
data={x:hashlib.sha256((root/x).read_bytes()).hexdigest() for x in files}
(root/'checksums.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
if len(sys.argv)>1:
 with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
  for f in sorted(files+['checksums.json']):z.write(root/f,'parts-search/'+f)
  print(len(z.namelist()),'files')
