import asyncio, base64, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page()
        pg.on('pageerror', lambda e: print('ERR', e))
        await pg.goto('http://127.0.0.1:8123/dev/export.html')
        await pg.wait_for_function('window.ready===true')
        r = await pg.evaluate('window.exportGLB(1)')
        open('site/assets/models/violin.glb','wb').write(base64.b64decode(r['glb']))
        json.dump({'landmarks': r['lms'], 'parts': r['parts']}, open('tools/violin-meta.json','w'), indent=1)
        print(len(r['glb'])*3//4, 'bytes'); print(json.dumps(r['parts']))
        await b.close()
asyncio.run(main())
