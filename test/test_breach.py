import asyncio, math
from playwright.async_api import async_playwright
AIM = """([x,z,tx,ty,tz]) => { const B=__breach; B.rig.position.set(x,0,z);
  const dx=tx-x, dz=tz-z, dy=ty-1.65; B.rig.rotation.y=Math.atan2(-dx,-dz); B.camera.rotation.x=Math.atan2(dy,Math.hypot(dx,dz)); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/breach/dist/breach.html'); await pg.wait_for_timeout(700)
        await pg.evaluate("__breach.act('primary'); document.getElementById('intro').style.display='none'")
        await pg.wait_for_timeout(300); await pg.screenshot(path='test/a_ready.png')
        st = lambda: pg.evaluate("[__breach.state, __breach.ammo, __breach.enemies.filter(e=>e.active&&e.alive).length]")
        async def shoot_enemy(x,z,i):
            ex,ez = await pg.evaluate(f"[__breach.enemies[{i}].x,__breach.enemies[{i}].z]")
            await pg.evaluate(AIM,[x,z,ex,1.3,ez]); await pg.wait_for_timeout(70)
            await pg.evaluate("__breach.act('primary')"); await pg.wait_for_timeout(70)
        # --- 1. victoire scriptée avec Alpha (monde prévisible) ; réflexes ralentis pour le robot de test
        await pg.evaluate("__breach.setReact(10); __breach.act('resetAll')"); await pg.wait_for_timeout(100)
        await pg.evaluate("__breach.act('primary')")
        for i in [0,1,2]: await shoot_enemy(-5,-5,i)
        print('ouest', await st(), await pg.evaluate('[__breach.endInfo, __breach.tick, __breach.enemies.map(e=>+e.react.toFixed(2))]'))
        for i in [3,4,5]: await shoot_enemy(-0.5,-5.2,i)
        print('centre', await st())
        await pg.evaluate("__breach.act('reload')"); await pg.wait_for_timeout(1400)
        for i in [6,7,8,9]: await shoot_enemy(4,-5.3,i)
        await pg.wait_for_timeout(200)
        print('fin', await st(), await pg.evaluate('[__breach.endInfo, __breach.tick, __breach.enemies.map(e=>[e.alive,+e.x.toFixed(1),+e.z.toFixed(1)])]'))
        await pg.evaluate("__breach.act('validate')"); await pg.wait_for_timeout(7000)
        print('rediffusion', await st()); print(await pg.evaluate('JSON.stringify(__breach.killLog)'))
        await pg.screenshot(path='test/b_replay.png')
        # --- 2. flash
        await pg.evaluate("__breach.act('resetAll')"); await pg.wait_for_timeout(100)
        await pg.evaluate("__breach.act('primary')"); await pg.wait_for_timeout(100)
        await pg.evaluate("__breach.enemies.forEach(e=>e.react=99)")
        await pg.evaluate("__breach.throwAt([-5,1.6,-5.4],[-0.5,2,6])"); await pg.wait_for_timeout(1250)
        await pg.screenshot(path='test/c_flash_fly.png')
        await pg.wait_for_timeout(500)
        print('stun', await pg.evaluate("__breach.enemies.map(e=>+e.stun.toFixed(1))"))
        await pg.screenshot(path='test/c_flash.png')
        # --- 3. assaut final : renforts
        await pg.evaluate("__breach.act('resetAll')"); await pg.wait_for_timeout(100)
        for _ in range(2):
            await pg.evaluate("__breach.act('primary')"); await pg.wait_for_timeout(200)
            await pg.evaluate("__breach.act('hold')"); await pg.wait_for_timeout(100)
            await pg.evaluate("__breach.act('validate')"); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/d_charlie_ready.png')
        await pg.evaluate("__breach.act('primary')"); await pg.wait_for_timeout(100)
        await pg.evaluate("__breach.enemies.forEach(e=>e.react=99)")
        await shoot_enemy(-5,-5,0)  # garde
        await pg.wait_for_timeout(7500)
        print('renforts', await pg.evaluate("__breach.enemies.filter(e=>e.reinf).map(e=>[e.active,+e.x.toFixed(1),+e.z.toFixed(1)])"), await st())
        await pg.evaluate("__breach.act('go')"); await pg.wait_for_timeout(300)
        print('ghosts', await pg.evaluate("__breach.actors.map(a=>[a.waiting,a.alive])"))
        await pg.screenshot(path='test/e_assault.png')
        print('errors', errs)
        await b.close()
asyncio.run(main())
