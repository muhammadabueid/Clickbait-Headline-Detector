import io, json, sys
from playwright.sync_api import sync_playwright
B="http://127.0.0.1:4173"; errors=[]
CSV=b'id,headline\n1,You Won\'t Believe What Happened Next\n2,\n3,Central bank keeps interest rates unchanged\n4,"Hello, 21 things you need"\n5,=HYPERLINK("http://x")\n'
def check(c,m):
    print(("PASS " if c else "FAIL ")+m); 
    if not c: errors.append(m)
with sync_playwright() as p:
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1366,"height":850}); pg=ctx.new_page()
    logs=[]; pg.on("console",lambda m: logs.append(m.text) if m.type=="error" else None); pg.on("pageerror",lambda e: logs.append(str(e)))
    import time, urllib.request
    for _ in range(30):  # wait until the backend has loaded the model
        try:
            if b'"model_loaded":true' in urllib.request.urlopen(B + "/api/health").read(): break
        except Exception: pass
        time.sleep(1)
    # landing
    pg.goto(B); pg.wait_for_selector("text=Understand Them"); pg.wait_for_selector("text=Notebook-reported"); pg.screenshot(path="01_landing.png",full_page=True)
    check(pg.locator("text=97.44%").count()>0,"landing shows notebook-reported F1 from API")
    # dashboard empty
    pg.goto(B+"/dashboard"); pg.wait_for_selector("text=No analyses yet"); pg.screenshot(path="02_dashboard_empty.png")
    check(pg.locator("text=No analyses yet").is_visible(),"dashboard empty state")
    # analyze
    pg.goto(B+"/analyze"); pg.click("button:has-text('Analyze')"); check(pg.locator("text=Enter a headline to analyze.").is_visible(),"empty validation")
    pg.fill("#headline","21 Things Only Cat Owners Will Understand"); pg.click("button:has-text('Analyze')")
    pg.wait_for_selector("text=Result"); pg.screenshot(path="03_analyze_cb.png")
    check(pg.locator("text=not a probability").is_visible(),"score explained"); check(pg.locator("main >> text=%").count()==0,"no confidence % shown")
    pg.click("button:has-text('Clear')"); pg.fill("#headline","Central bank keeps interest rates unchanged in quarterly meeting"); pg.click("button:has-text('Analyze')")
    pg.wait_for_selector("text=classifies this headline as non-clickbait"); pg.screenshot(path="04_analyze_ncb.png")
    # batch
    pg.goto(B+"/batch"); pg.set_input_files("input[type=file]",files=[{"name":"h.csv","mimeType":"text/csv","buffer":CSV}])
    pg.wait_for_selector("text=Detected automatically"); pg.click("button:has-text('Analyze file')"); pg.wait_for_selector("text=Rows that could not be analyzed"); pg.screenshot(path="05_batch.png",full_page=True)
    check(pg.locator("text=Row 2: Missing or empty headline").is_visible(),"skipped row reported")
    with pg.expect_download() as d: pg.click("button:has-text('Export CSV')")
    txt=open(d.value.path(),encoding="utf-8-sig").read(); check("'=HYPERLINK" in txt and "model_score" in txt,"export CSV neutralises formulas"); 
    # bad file
    pg.click("button:has-text('Start over')"); pg.set_input_files("input[type=file]",files=[{"name":"x.txt","mimeType":"text/plain","buffer":b"hi"}]); pg.wait_for_selector("text=Only .csv files are accepted."); check(True,"non-csv rejected")
    # history
    pg.goto(B+"/history"); pg.wait_for_selector("td >> text=Central bank"); pg.screenshot(path="06_history.png")
    n=pg.locator("tbody tr").count(); check(n>=5,f"history rows persisted ({n})")
    pg.fill("input[aria-label=Search]","cat owners"); pg.wait_for_timeout(700); check(pg.locator("tbody tr").count()==1,"history search")
    pg.fill("input[aria-label=Search]",""); pg.wait_for_timeout(600)
    pg.locator("tbody tr").first.locator("button[aria-label^=Delete]").click(); pg.wait_for_selector("text=Record deleted."); check(True,"delete one")
    # dashboard populated + model
    pg.goto(B+"/dashboard"); pg.wait_for_selector("text=Activity"); pg.wait_for_timeout(800); pg.screenshot(path="07_dashboard.png",full_page=True)
    pg.goto(B+"/model"); pg.wait_for_selector("text=Newly measured on this artifact"); pg.wait_for_timeout(800); pg.screenshot(path="08_model.png",full_page=True)
    check(pg.locator("text=Provenance unverified").is_visible(),"provenance warning visible"); check(pg.locator("text=97.41%").count()>0 and pg.locator("text=97.44%").count()>0,"reported & measured both shown separately")
    pg.goto(B+"/about"); pg.wait_for_selector("text=Current limitations")
    # clear history w/ confirm
    pg.goto(B+"/history"); pg.wait_for_selector("tbody tr"); pg.click("button:has-text('Clear history')"); pg.wait_for_selector("[role=alertdialog]")
    pg.click("[role=alertdialog] button:has-text('Cancel')"); check(pg.locator("tbody tr").count()>0,"cancel keeps history")
    # arabic RTL
    pg.goto(B+"/analyze"); pg.click("button:has-text('العربية')"); pg.wait_for_selector("text=تحليل العنوان")
    check(pg.evaluate("document.documentElement.dir")=="rtl","html dir=rtl"); pg.fill("#headline","10 Reasons You Need This"); pg.click("button:has-text('حلّل')"); pg.wait_for_selector("text=النتيجة"); pg.screenshot(path="09_analyze_ar.png")
    pg.goto(B+"/"); pg.wait_for_selector("text=لا تكتفِ"); pg.screenshot(path="10_landing_ar.png")
    # mobile
    m=br.new_context(viewport={"width":390,"height":844},is_mobile=True).new_page(); m.goto(B+"/analyze"); m.wait_for_selector("text=Headline analysis"); m.fill("#headline","You Won't Believe This"); m.click("button:has-text('Analyze')"); m.wait_for_selector("text=Result")
    check(m.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"),"mobile: no horizontal overflow (analyze)"); m.screenshot(path="11_mobile.png",full_page=True)
    m.goto(B+"/history"); m.wait_for_selector("tbody tr"); m.click("button[aria-label='Open menu']"); m.wait_for_selector(".fixed >> text=Dashboard"); m.screenshot(path="12_mobile_menu.png")
    rest=[l for l in logs if "ERR_NAME_NOT_RESOLVED" not in l and "415" not in l]; print("ALL LOGS:",logs); check(not rest,"no console errors besides offline font fetch: "+str(rest))
    br.close()
print("FAILURES:",errors); sys.exit(1 if errors else 0)
