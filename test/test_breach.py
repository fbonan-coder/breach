# Tests du prototype BREACH (Playwright + Chrome logiciel). Lancer : python3 test/test_breach.py
import asyncio, json
from playwright.async_api import async_playwright
URL = 'file:///home/claude/breach/docs/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}, device_scale_factor=1)
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_function("document.querySelector('#intro .go').textContent.startsWith('Cliquez')", timeout=20000)
        await pg.evaluate("__breach.act('primary')"); await pg.wait_for_timeout(500)
        await pg.screenshot(path='test/p1_plan.png')
        st = lambda: pg.evaluate("[__breach.state, __breach.tick, __breach.endInfo, __breach.enemies.filter(e=>e.active&&e.alive).length, __breach.actors.map(a=>[a.kind,a.alive,a.waiting])]")
        # 1. plan bloqué par un mur
        await pg.evaluate("__breach.planSelect(0); __breach.planAdd(2, 0)")
        n0 = await pg.evaluate("__breach.plans[0].length")
        print('point à travers un mur refusé :', n0 == 3, await pg.inner_text('#hud'))
        # 2. simulation du plan d'exemple en observateur
        await pg.evaluate("__breach.panelAction('play:3')"); await pg.keyboard.press('Enter')
        for t in range(14):
            await pg.wait_for_timeout(1000)
            s = await st()
            if t in (3,6) : await pg.screenshot(path=f'test/p2_sim_{t}.png')
            if s[0] != 'running': break
        print('simulation :', json.dumps(await st()))
        await pg.screenshot(path='test/p3_end.png')
        kills1 = await pg.evaluate("JSON.stringify(__breach.killLog.filter(k=>k[0]==='running').map(k=>k[1]+':'+k[2]))")
        await pg.keyboard.press('KeyN')
        for t in range(16):
            await pg.wait_for_timeout(1000)
            if (await st())[0] != 'replay': break
        kills2 = await pg.evaluate("JSON.stringify(__breach.killLog.filter(k=>k[0]==='replay').map(k=>k[1]+':'+k[2]))")
        print("rediffusion identique :", kills1 == kills2, kills1, kills2)
        # 3. assaut joué : vous êtes Alpha ; GO au clavier
        await pg.keyboard.press('KeyR'); await pg.wait_for_timeout(300)
        await pg.evaluate("__breach.panelAction('play:0')"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='test/p4_live.png')
        print('équipe en attente :', await st())
        await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(800)
        print('après GO :', (await st())[4])
        print('errors', errs)
        await b.close()
asyncio.run(main())
