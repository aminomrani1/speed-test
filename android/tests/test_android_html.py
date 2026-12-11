#!/usr/bin/env python3
"""تست صفحهٔ تطبیق‌داده‌شده در Chromium headless با محیط شبیه اندروید.
شبکه mock است؛ آدرس مجازی https://appassets.androidplatform.net/index.html مثل خود برنامه سرو می‌شود،
و مسیر /__net/ را همان‌طور که MainActivity انجام می‌دهد با پاسخ mock جواب می‌دهیم.
اجرا:  python3 tests/test_android_html.py   (نیاز: playwright + chromium)"""
import json, re, sys, os
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
HTML = open(os.path.join(HERE, '..', 'app', 'assets', 'index.html'), encoding='utf-8').read()
HOST = 'https://appassets.androidplatform.net'
IP = '135.148.235.195'
UA = ('Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) '
      'Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36')
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
fails = []

def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' — ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)

def run(p, system_tz, ip_tz, shot):
    b = p.chromium.launch(args=['--no-sandbox'])
    ctx = b.new_context(user_agent=UA, viewport={'width': 412, 'height': 915}, device_scale_factor=2,
                        is_mobile=True, has_touch=True, timezone_id=system_tz, locale='fa-IR')
    ctx.add_init_script("window.__dateCalls = 0; window.Android = { openDateSettings(){ window.__dateCalls++; return true; }, version(){ return '1.0'; } };")
    seen = {'net': [], 'direct_blocked': [], 'external': []}
    J = lambda o: dict(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(o))

    def handler(route):
        req = route.request; u = req.url
        if u.startswith(HOST + '/index.html'):
            return route.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML)
        if u.startswith(HOST + '/__net/'):
            seen['net'].append(u[len(HOST):])
            if '/am.i.mullvad.net/' in u:
                return route.fulfill(status=200, content_type='application/json', body=json.dumps({'ip': IP, 'blacklisted': {'blacklisted': False, 'results': [{'name': 'a', 'blacklisted': False}, {'name': 'b', 'blacklisted': False}]}, 'mullvad_exit_ip': False}))
            if '/proxycheck.io/' in u:
                return route.fulfill(status=200, content_type='application/json', body=json.dumps({IP: {'proxy': 'no', 'type': 'Hosting', 'risk': 33}, 'status': 'ok'}))
            if '/ip-api.com/' in u:
                return route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'success', 'mobile': False, 'proxy': False, 'hosting': True}))
            return route.fulfill(status=403, body='{}')
        if re.search(r'//(am\.i\.mullvad\.net|proxycheck\.io|ip-api\.com)/', u):
            seen['direct_blocked'].append(u); return route.abort()       # نباید مستقیم برود
        seen['external'].append(u)
        if 'speed.cloudflare.com/meta' in u:
            return route.fulfill(**J({'clientIp': IP, 'country': 'DE', 'city': 'Falkenstein', 'region': 'Saxony', 'asOrganization': 'Hetzner Online GmbH', 'timezone': ip_tz, 'latitude': 50.47, 'longitude': 12.37}))
        if 'ipinfo.io/json' in u:
            return route.fulfill(**J({'ip': IP, 'org': 'AS24940 Hetzner Online GmbH', 'country': 'DE', 'timezone': ip_tz}))
        if 'ipify' in u:
            return route.fulfill(**J({'ip': IP}))
        if 'api.ipapi.is' in u:
            return route.fulfill(**J({'ip': IP, 'is_datacenter': True, 'is_vpn': False, 'is_proxy': False, 'is_tor': False, 'is_abuser': False, 'is_mobile': False, 'company': {'type': 'hosting', 'abuser_score': '0.0039 (Low)'}, 'asn': {'abuser_score': '0.0013 (Low)'}}))
        if 'cloudflare-dns.com' in u or 'dns.google' in u:
            return route.fulfill(**J({'Status': 3}))
        return route.abort()
    ctx.route('**/*', handler)
    page = ctx.new_page()
    errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(HOST + '/index.html', wait_until='load')
    page.wait_for_timeout(4000)
    r = page.evaluate("""() => { const v = id => { const e = document.getElementById(id); return e ? !e.hidden && getComputedStyle(e).display !== 'none' : null; };
      const t = id => (document.getElementById(id)||{}).textContent;
      return { android: window.ANDROID_APP === true, tzsync: v('tzsync'), st: t('tzsync-st'), run: v('tz-run'), inst: v('tz-install'), cmd: v('tz-cmd'), cmdText: t('tz-cmd'),
        help: t('tzsync-help'), setup: v('tz-setup'), jump: getComputedStyle(document.querySelector('nav.jump')).display, extras: getComputedStyle(document.querySelector('.ipc-extras')).display,
        hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth, auto: [...document.querySelectorAll('#auto li')].map(l => l.textContent), utc: t('m-utc') }; }""")
    page.screenshot(path=os.path.join(OUT, shot + '_top.png'))
    page.screenshot(path=os.path.join(OUT, shot + '_full.png'), full_page=True)
    if r['tzsync']:
        page.locator('#tzsync').screenshot(path=os.path.join(OUT, shot + '_tzsync.png'))
    if r['cmd']:
        page.click('#tz-cmd'); page.wait_for_timeout(200)
    calls = page.evaluate('window.__dateCalls')
    b.close()
    return r, seen, errs, calls

with sync_playwright() as p:
    print('== سناریوی ۱: ساعت گوشی (Asia/Tehran) با IP (Europe/Berlin) فرق دارد')
    r, seen, errs, calls = run(p, 'Asia/Tehran', 'Europe/Berlin', 'mismatch')
    check('پرچم ANDROID_APP', r['android'])
    check('بدون خطای JS', not errs, errs)
    check('کادر هم‌ساعت‌سازی دیده می‌شود', r['tzsync'] is True)
    check('دکمهٔ تنظیمات تاریخ و ساعت دیده می‌شود', r['cmd'] is True and r['cmdText'] == 'باز کردن تنظیمات تاریخ و ساعت', r['cmdText'])
    check('دکمهٔ ویندوزی tz-run و نصب مخفی‌اند', r['run'] is False and r['inst'] is False)
    check('راهنمای نصب ویندوز مخفی است', r['setup'] is False)
    check('nav.jump و ردیف ۲ مخفی‌اند', r['jump'] == 'none' and r['extras'] == 'none', (r['jump'], r['extras']))
    check('متن راهنما نام منطقه را دارد', 'Europe/Berlin' in (r['help'] or ''), r['help'])
    check('کلیک روی دکمه Android.openDateSettings را یک‌بار صدا می‌زند', calls == 1, calls)
    check('اسکرول افقی ندارد', r['hscroll'] is False)
    check('Mullvad/proxycheck/ip-api از مسیر /__net/ رفتند', len({m.split('/')[3] for m in seen['net']}) == 3, seen['net'])
    check('هیچ‌کدام مستقیم نرفتند', not seen['direct_blocked'], seen['direct_blocked'])
    check('ip-api با http از مسیر /__net/http/ رفت', any(m.startswith('/__net/http/ip-api.com/json/') for m in seen['net']))
    check('نتیجهٔ خودکار پراکسی‌ها در سطرها آمد', any('proxycheck' in x.lower() for x in r['auto']) and any('mullvad' in x.lower() for x in r['auto']), r['auto'])
    print('   سطرهای خودکار:', ' | '.join(r['auto']))
    print('   UTC:', r['utc'], '| وضعیت:', r['st'])

    print('== سناریوی ۲: ساعت گوشی با IP یکی است (Europe/Berlin)')
    r2, seen2, errs2, calls2 = run(p, 'Europe/Berlin', 'Europe/Berlin', 'match')
    check('کادر دیده می‌شود و «هم‌ساعت» می‌گوید', r2['tzsync'] is True and '✓' in (r2['st'] or ''), r2['st'])
    check('دکمه‌ای نشان داده نمی‌شود', r2['cmd'] is False and r2['run'] is False)
    check('بدون خطای JS', not errs2, errs2)

print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: {fails}')
sys.exit(1 if fails else 0)
