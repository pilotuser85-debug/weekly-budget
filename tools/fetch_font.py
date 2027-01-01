#!/usr/bin/env python3
"""Downloads the Satoshi font into fonts/ before a build. Its license (ITF FFL) lets the app
include it but not share the font files, so fonts/ is never committed."""
import os,re,urllib.request
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
get=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
if not os.path.exists('fonts/satoshi.css'):
    os.makedirs('fonts',exist_ok=True)
    css=get('https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap').decode()
    out=''
    for block in re.findall(r'@font-face\s*{.*?}',css,re.S):
        url=re.search(r"url\('([^']+\.woff2)'\)",block).group(1)
        w=re.search(r'font-weight:\s*(\d+)',block).group(1)
        data=get('https:'+url if url.startswith('//') else url)
        assert data[:4]==b'wOF2',url
        open(f'fonts/satoshi-{w}.woff2','wb').write(data)
        out+=f"@font-face{{font-family:'Satoshi';src:url('satoshi-{w}.woff2') format('woff2');font-weight:{w};font-style:normal;font-display:swap}}\n"
    assert out.count('@font-face')==3
    open('fonts/satoshi.css','w').write(out)
