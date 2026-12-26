"""Optional local Chromium smoke test of the actual built Shift 07 UI."""
import ssl
import subprocess
import tempfile
from argparse import ArgumentParser
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


@contextmanager
def serve_dist():
    dist = Path(__file__).resolve().parents[1] / "dist"
    if not (dist / "game.js").is_file():
        raise RuntimeError("Run npm run build first.")
    with tempfile.TemporaryDirectory(prefix="shift07-https-") as directory:
        key = Path(directory) / "key.pem"
        cert = Path(directory) / "cert.pem"
        subprocess.run(
            ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
             "-keyout", str(key), "-out", str(cert), "-days", "1",
             "-subj", "/CN=localhost"],
            check=True, capture_output=True,
        )
        handler = partial(SimpleHTTPRequestHandler, directory=str(dist))
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.load_cert_chain(cert, key)
            server.socket = context.wrap_socket(server.socket, server_side=True)
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                yield f"https://127.0.0.1:{server.server_port}/"
            finally:
                server.shutdown()
                worker.join()



def test(browser, mobile, url, screenshots):
    viewport={'width':390,'height':844} if mobile else {'width':1200,'height':900}
    page=browser.new_page(ignore_https_errors=True,viewport=viewport,has_touch=mobile,is_mobile=mobile,device_scale_factor=2 if mobile else 1)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    expect(page.locator('#game')).to_be_visible(timeout=20000)
    expect(page.locator('#startup')).to_be_hidden()
    def text(id):return page.locator('#'+id).inner_text()
    def press(id):
        loc=page.locator('#'+id)
        if mobile:loc.tap()
        else:loc.click()
    def wait_at(name):
        expect(page.locator('#place')).to_have_text({'panel':'PANEL','hx':'HX','pump':'POMPA','sensor':'PEMANCAR'}[name],timeout=40000)
        expect(page.locator('#use')).to_be_enabled(timeout=40000)
    def walk(name):
        press('pin-'+name);wait_at(name)
    def meter():
        scene=page.locator('#scene');scene.scroll_into_view_if_needed()
        b=scene.bounding_box()
        # Positions from screenshots at fixed tested viewports; use real pointer/touch, not JS event injection.
        x,y=(217,111) if mobile else (598,186)
        if mobile:page.touchscreen.tap(b['x']+x,b['y']+y)
        else:page.mouse.click(b['x']+x,b['y']+y)
    def read_with_button():press('flow-read')
    def record(pattern):
        expect(page.locator('#flow-pair')).to_contain_text(pattern,timeout=5000)
        expect(page.locator('#flow-state')).to_contain_text('Bukan bacaan langsung')
    initial=text('temp')
    assert 'Belum diukur' in text('flow-pair')
    assert not page.locator('#flow-read').is_visible()
    if not mobile:
        page.keyboard.press('q');assert 'Belum diukur' in text('flow-pair')
    # Real flowmeter tap while distant only walks; no sample or repair.
    meter();wait_at('pump')
    assert 'Belum diukur' in text('flow-pair')
    assert 'Pulihkan aliran normal' in text('use')
    meter();record('0,94 kg/s')
    assert 'Pulihkan aliran normal' in text('use')
    assert 'Belum ada tindakan' in text('trend-action')
    before_count = page.locator("#log li").count()
    if not mobile:
        page.keyboard.press("q")
    else:
        read_with_button()
    record("0,94 kg/s")
    expect(page.locator("#log li")).to_have_count(before_count + 1)
    # Probe and wrong transmitter intervention cannot correct the restriction.
    walk('hx');press('use')
    walk('sensor');press('use')
    assert 'Bukan bacaan langsung' in text('flow-state')
    walk('panel');press('use');assert 'SHIFT SELESAI' not in text('alarm')
    assert '0,94 kg/s' in text('flow-pair')
    walk('pump');press('use')
    expect(page.locator('#flow-state')).to_contain_text('sebelum perubahan pompa')
    assert '0,94 kg/s' in text('flow-pair')
    expect(page.locator('#tool-detail')).to_contain_text('2,00 kg/s',timeout=60000)
    read_with_button();record('2,00 kg/s')
    expect(page.locator('#alarm')).to_have_text('OUTLET DALAM BATAS',timeout=60000)
    page.wait_for_timeout(3500)
    walk('hx');press('use');walk('panel');press('use')
    expect(page.locator('#alarm')).to_have_text('SHIFT SELESAI',timeout=5000)
    assert '2,00 kg/s' in text('flow-pair')
    # Second round: identical panel but actual normal flow.
    press('new');wait_at('panel')
    assert text('temp')==initial,(text('temp'),initial)
    assert 'Belum diukur' in text('flow-pair')
    walk('pump');meter();record('2,00 kg/s')
    assert 'Naikkan aliran uji' in text('use')
    press('use')
    expect(page.locator('#flow-state')).to_contain_text('sebelum perubahan pompa')
    expect(page.locator('#tool-detail')).to_contain_text('2,45 kg/s',timeout=60000)
    read_with_button();record('2,45 kg/s')
    press('use')
    expect(page.locator('#flow-state')).to_contain_text('sebelum perubahan pompa')
    expect(page.locator('#tool-detail')).to_contain_text('2,00 kg/s',timeout=60000)
    meter();record('2,00 kg/s')
    walk('hx');press('use');walk('panel');press('use')
    assert 'SHIFT SELESAI' not in text('alarm')
    walk('sensor');press('use')
    assert 'Bukan bacaan langsung' in text('flow-state')
    expect(page.locator('#alarm')).to_have_text('OUTLET DALAM BATAS',timeout=60000)
    page.wait_for_timeout(3500)
    walk('hx');press('use');walk('panel');press('use')
    expect(page.locator('#alarm')).to_have_text('SHIFT SELESAI',timeout=5000)
    assert not errors,errors
    if screenshots:
        page.screenshot(path=str(screenshots/('final-mobile.png' if mobile else 'final-desktop.png')),full_page=True)
    print(('mobile touch emulation' if mobile else 'desktop')+' passed both scenarios, physical meter, optional record, wrong actions and verified handover',flush=True)
    page.close()
def main():
    parser=ArgumentParser(description="Exercise both Shift 07 cases over local HTTPS (desktop and mobile touch emulation).")
    parser.add_argument("--chrome",help="Optional local Chromium/Chrome executable; otherwise use Playwright Chromium.")
    parser.add_argument("--screenshots",type=Path,help="Optional output directory for screenshots.")
    args=parser.parse_args()
    if args.screenshots:args.screenshots.mkdir(parents=True,exist_ok=True)
    with serve_dist() as url, sync_playwright() as p:
        browser=p.chromium.launch(executable_path=args.chrome,headless=True,args=[
            "--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        try:
            test(browser,False,url,args.screenshots)
            test(browser,True,url,args.screenshots)
        finally:
            browser.close()


if __name__=="__main__":
    main()
