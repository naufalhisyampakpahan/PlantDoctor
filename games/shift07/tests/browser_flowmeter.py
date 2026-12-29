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
    def assert_away(closed=False):
        expect(page.locator('#panel-view')).to_be_hidden()
        expect(page.locator('#panel-away')).to_be_visible()
        for id in ('temp','trend','probe-pair','flow-pair','trend-response'):
            expect(page.locator('#'+id)).to_be_hidden()
        expect(page.locator('#alarm')).to_have_text('SHIFT SELESAI' if closed else 'LIHAT PANEL')
    def wait_at(name, closed=False):
        expect(page.locator('#place')).to_have_text({'panel':'PANEL','hx':'HX','pump':'POMPA','sensor':'PEMANCAR'}[name],timeout=40000)
        if closed:
            expect(page.locator('#use')).to_be_disabled()
        else:
            expect(page.locator('#use')).to_be_enabled(timeout=40000)
        if name=='panel':
            expect(page.locator('#panel-view')).to_be_visible()
            expect(page.locator('#panel-away')).to_be_hidden()
            expect(page.locator('#temp')).to_be_visible()
        else:
            assert_away(closed)
    def walk(name, closed=False):
        press('pin-'+name);wait_at(name,closed)
    def return_panel(verify_travel=True, closed=False):
        assert_away(closed)
        press('return-panel')
        # Distant returns require travel; very short routes may already have
        # arrived by the time a browser automation call has returned.
        if verify_travel:
            expect(page.locator('#use')).to_be_disabled()
            expect(page.locator('#panel-view')).to_be_hidden()
        wait_at('panel',closed)
    def meter():
        scene=page.locator('#scene');scene.scroll_into_view_if_needed()
        b=scene.bounding_box()
        # Positions from screenshots at fixed tested viewports; use real pointer/touch, not JS event injection.
        x,y=(217,111) if mobile else (598,186)
        if mobile:page.touchscreen.tap(b['x']+x,b['y']+y)
        else:page.mouse.click(b['x']+x,b['y']+y)
    def read_with_button():press('flow-read')
    def local_record(pattern):
        expect(page.locator('#message')).to_contain_text(pattern,timeout=5000)
        assert_away()
    def record(pattern):
        expect(page.locator('#flow-pair')).to_be_visible()
        expect(page.locator('#flow-pair')).to_contain_text(pattern,timeout=5000)
        expect(page.locator('#flow-state')).to_contain_text('Bukan bacaan langsung')
    initial=text('temp')
    assert 'Belum diukur' in text('flow-pair')
    assert not page.locator('#flow-read').is_visible()
    if not mobile:
        page.keyboard.press('q');assert 'Belum diukur' in text('flow-pair')
    # Manual departures must also close the dashboard, not only station pins.
    if not mobile:
        page.keyboard.down('d')
        try:
            assert_away()
            expect(page.locator('#use')).to_be_disabled()
            page.keyboard.press('e')  # no equipment action during movement
            expect(page.locator('#place')).not_to_have_text('PANEL',timeout=5000)
        finally:
            page.keyboard.up('d')
        assert 'Belum ada tindakan' in text('log')
        return_panel(verify_travel=False)
    # Real pointer button activation (touch on mobile); keyboard activation
    # of the same control must also leave the panel and block its actions.
    press('right')
    expect(page.locator('#place')).not_to_have_text('PANEL',timeout=5000)
    assert_away()
    return_panel(verify_travel=False)
    if not mobile:
        page.locator('#right').focus();page.keyboard.press('Enter')
        expect(page.locator('#place')).not_to_have_text('PANEL',timeout=5000)
        assert_away()
        return_panel(verify_travel=False)
    # Real tap/click on an unoccupied floor tile well away from the console.
    scene=page.locator('#scene');scene.scroll_into_view_if_needed()
    b=scene.bounding_box()
    x,y=(150,205) if mobile else (450,370)
    if mobile:page.touchscreen.tap(b['x']+x,b['y']+y)
    else:page.mouse.click(b['x']+x,b['y']+y)
    assert_away()
    expect(page.locator('#use')).to_be_disabled()
    expect(page.locator('#place')).not_to_have_text('PANEL',timeout=5000)
    assert 'Belum ada tindakan' in text('log')
    return_panel()
    # A distant tap walks to the instrument, then a deliberate tap measures.
    meter();wait_at('pump')
    assert 'Belum ada tindakan' in text('log')
    assert 'Pulihkan aliran normal' in text('use')
    meter();local_record('0,94 kg/s')
    # Hidden telemetry is absent from the accessibility tree as well.
    tree=page.locator('body').aria_snapshot()
    assert 'INDIKASI PANEL · °C' not in tree
    assert 'Flowmeter pompa terakhir' not in tree
    assert 'Jalan kembali ke panel' in tree
    if screenshots:
        page.screenshot(path=str(screenshots/('field-mobile.png' if mobile else 'field-desktop.png')),full_page=True)
    assert 'Pulihkan aliran normal' in text('use')
    before_count = page.locator("#log li").count()
    if not mobile:
        page.keyboard.press("q")
    else:
        read_with_button()
    local_record('0,94 kg/s')
    expect(page.locator("#log li")).to_have_count(before_count + 1)
    # Interrupt a return on the way; the panel stays locked until arrival.
    press('return-panel');expect(page.locator('#use')).to_be_disabled();assert_away()
    press('pin-sensor');wait_at('sensor');assert_away()
    return_panel();record('0,94 kg/s')
    assert 'Belum ada tindakan' in text('trend-action')
    # Probe and wrong transmitter intervention cannot correct the restriction.
    walk('hx');press('use')
    walk('sensor');press('use')
    return_panel();record('0,94 kg/s')
    press('use');assert 'SHIFT SELESAI' not in text('alarm')
    # Repair at pump; the panel is not available from the floor.
    walk('pump');press('use');assert_away()
    return_panel()
    expect(page.locator('#flow-state')).to_contain_text('sebelum perubahan pompa')
    assert '0,94 kg/s' in text('flow-pair')
    walk('pump')
    expect(page.locator('#tool-detail')).to_contain_text('2,00 kg/s',timeout=60000)
    read_with_button();local_record('2,00 kg/s')
    return_panel();record('2,00 kg/s')
    expect(page.locator('#alarm')).to_have_text('OUTLET DALAM BATAS',timeout=60000)
    assert text('temp')!=initial
    expect(page.locator('#trend-response')).to_contain_text('Indikasi sebelum')
    expect(page.locator('#trend-action')).to_contain_text('Pompa ke mode normal')
    page.wait_for_timeout(3500)
    walk('hx');press('use');return_panel();press('use')
    expect(page.locator('#alarm')).to_have_text('SHIFT SELESAI',timeout=5000)
    assert '2,00 kg/s' in text('flow-pair')
    # Second round: identical panel but actual normal flow.
    press('new');wait_at('panel')
    assert text('temp')==initial,(text('temp'),initial)
    assert 'Belum diukur' in text('flow-pair')
    walk('pump');meter();local_record('2,00 kg/s')
    assert 'Naikkan aliran uji' in text('use')
    press('use');assert_away()
    return_panel()
    expect(page.locator('#flow-state')).to_contain_text('sebelum perubahan pompa')
    walk('pump')
    expect(page.locator('#tool-detail')).to_contain_text('2,45 kg/s',timeout=60000)
    read_with_button();local_record('2,45 kg/s')
    press('use');assert_away()
    return_panel()
    expect(page.locator('#flow-state')).to_contain_text('sebelum perubahan pompa')
    walk('pump')
    expect(page.locator('#tool-detail')).to_contain_text('2,00 kg/s',timeout=60000)
    meter();local_record('2,00 kg/s')
    walk('hx');press('use');return_panel();press('use')
    assert 'SHIFT SELESAI' not in text('alarm')
    walk('sensor');press('use');return_panel();record('2,00 kg/s')
    expect(page.locator('#alarm')).to_have_text('OUTLET DALAM BATAS',timeout=60000)
    page.wait_for_timeout(3500)
    walk('hx');press('use');return_panel();press('use')
    expect(page.locator('#alarm')).to_have_text('SHIFT SELESAI',timeout=5000)
    # A completed shift has frozen process time, even if the avatar walks.
    final_panel=(text('temp'), page.locator('#trend').get_attribute('points'), text('log'))
    walk('pump',closed=True)
    expect(page.locator('#panel-away-detail')).to_contain_text('Shift sudah selesai')
    expect(page.locator('#flow-read')).to_be_disabled()
    return_panel(closed=True)
    assert (text('temp'),page.locator('#trend').get_attribute('points'),text('log'))==final_panel
    assert not errors,errors
    if screenshots:
        page.screenshot(path=str(screenshots/('final-mobile.png' if mobile else 'final-desktop.png')),full_page=True)
    print(('mobile touch emulation' if mobile else 'desktop')+' passed both scenarios, local-only panel, physical meter, field records, wrong actions and verified handover',flush=True)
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
