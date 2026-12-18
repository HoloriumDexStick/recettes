"""
Tests automatiques de l'appli « Mes recettes & ma semaine ».

Ils ouvrent l'appli dans un vrai navigateur (Chrome via Playwright), en taille
téléphone et en taille ordi, et vérifient les parcours importants.

Lancer :   cd tests && ./run.sh            (voir tests/README.md)
"""
import datetime
import json
import os
import pathlib
import socket
import subprocess
import sys
import time

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
HERE = pathlib.Path(__file__).resolve().parent
NODE = HERE / "node_modules"
PHONE = {"viewport": {"width": 390, "height": 844}, "has_touch": True, "is_mobile": True}
DESKTOP = {"viewport": {"width": 1366, "height": 860}}
STATE_KEY = "mes-recettes-v1"


# ---------------------------------------------------------------- outillage
@pytest.fixture(scope="session")
def base_url():
    """Sert le dossier de l'appli sur un port libre, le temps des tests."""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"],
                            cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    yield f"http://127.0.0.1:{port}/"
    proc.terminate()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        exe = os.environ.get("CHROME")  # facultatif : chemin d'un Chrome installé
        b = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
        yield b
        b.close()


class App:
    """Petit pilote de l'appli : ouvre une page vierge et garde les erreurs JS."""

    def __init__(self, browser, base_url, device=PHONE, **ctx):
        self.ctx = browser.new_context(**device, **ctx)
        self.page = self.ctx.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.base = base_url

    def open(self, path=""):
        self.page.goto(self.base + path)
        self.page.wait_for_timeout(400)
        return self

    def start_with_recipes(self, packs=("quotidien",)):
        """Premier lancement : ajoute des recettes de départ et ferme les bandeaux."""
        pg = self.page
        pg.click(".hint [data-act=packs]")
        for k in packs:
            pg.click(f"[data-act=addPack][data-k='{k}']")
        pg.click("#overlay [data-act=close]")
        pg.click("[data-act=hideHint]")
        for s in ("snoozeCloud", "snoozeInstall"):
            if pg.query_selector(f"[data-act={s}]"):
                pg.click(f"[data-act={s}]")
        return self

    def fill_week(self):
        self.page.click("[data-act=ideas]")
        self.page.click("[data-act=runIdeas]")
        self.page.wait_for_timeout(300)
        self.page.evaluate("document.getElementById('toast').classList.remove('on','undo')")
        return self

    def state(self):
        return json.loads(self.page.evaluate(f"localStorage.getItem('{STATE_KEY}')"))

    def set_state(self, js_body):
        """Modifie les données enregistrées (s = l'état) puis recharge."""
        self.page.evaluate(f"()=>{{const s=JSON.parse(localStorage.getItem('{STATE_KEY}')); {js_body}; localStorage.setItem('{STATE_KEY}',JSON.stringify(s));}}")
        self.page.reload()
        self.page.wait_for_timeout(400)

    def close_modal(self):
        if self.page.query_selector("#overlay"):
            self.page.click("#overlay .mhead [data-act=close]")
            self.page.wait_for_timeout(150)

    def close(self):
        errors = self.errors
        self.ctx.close()
        assert errors == [], f"Erreurs JavaScript : {errors}"


@pytest.fixture
def phone(browser, base_url):
    app = App(browser, base_url, PHONE).open()
    yield app
    app.close()


@pytest.fixture
def desktop(browser, base_url):
    app = App(browser, base_url, DESKTOP).open()
    yield app
    app.close()


MONDAY_KEY_JS = """(off=>{const m=new Date(); m.setDate(m.getDate()-(m.getDay()+6)%7+7*off);
  return m.getFullYear()+'-'+String(m.getMonth()+1).padStart(2,'0')+'-'+String(m.getDate()).padStart(2,'0')})"""


def week_key(app, offset=0):
    return app.page.evaluate(f"{MONDAY_KEY_JS}({offset})")


# ---------------------------------------------------------------- démarrage
@pytest.mark.parametrize("device,dark", [(PHONE, False), (DESKTOP, False), (PHONE, True)])
def test_les_4_onglets_s_ouvrent_sans_erreur(browser, base_url, device, dark):
    app = App(browser, base_url, device, color_scheme="dark" if dark else "light").open()
    app.start_with_recipes(("quotidien", "saison")).fill_week()
    titles = []
    for tab in ("semaine", "recettes", "courses", "compte"):
        app.page.click(f"[data-tab={tab}]")
        titles.append(app.page.inner_text("#title"))
    assert titles == ["Ma semaine", "Mes recettes", "Mes courses", "Mon compte"]
    app.close()


def test_recettes_de_depart_et_idees(phone):
    phone.start_with_recipes(("quotidien", "saison"))
    assert len(phone.state()["recipes"]) == 21
    phone.fill_week()
    assert "14 repas" in phone.page.inner_text(".baln summary")


# ---------------------------------------------------------------- courses
def test_un_ingredient_commun_a_deux_recettes_ne_fait_qu_une_ligne(phone):
    phone.start_with_recipes()
    phone.set_state("""const a=s.recipes[0], b=s.recipes[1];
        a.ingredients=[{q:'1',u:'',n:'Oignon'}]; b.ingredients=[{q:'2',u:'',n:'Oignons'}];
        const k=(%s)(0); s.weeks[k]={plan:{'0-midi':{rid:a.id,p:a.portions},'1-soir':{rid:b.id,p:b.portions}},checked:{},extras:[]}""" % MONDAY_KEY_JS)
    phone.page.click("[data-tab=courses]")
    lines = [t for t in phone.page.locator(".si .nm").all_inner_texts() if "Oignon" in t]
    assert len(lines) == 1, lines
    assert lines[0].startswith("3")


def test_meme_ingredient_avec_des_unites_differentes_sur_une_ligne(phone):
    phone.start_with_recipes()
    phone.set_state("""const a=s.recipes[0], b=s.recipes[1];
        a.ingredients=[{q:'1',u:'kg',n:'Pommes de terre'}]; b.ingredients=[{q:'4',u:'',n:'Pommes de terre'}];
        const k=(%s)(0); s.weeks[k]={plan:{'0-midi':{rid:a.id,p:a.portions},'1-soir':{rid:b.id,p:b.portions}},checked:{},extras:[]}""" % MONDAY_KEY_JS)
    phone.page.click("[data-tab=courses]")
    lines = [t for t in phone.page.locator(".si .nm").all_inner_texts() if "Pommes de terre" in t]
    assert len(lines) == 1 and "+" in lines[0], lines
    phone.page.click("[data-act=check] >> nth=0")
    assert phone.page.locator(".si.done").count() == 1


def test_cocher_un_article_ne_fait_pas_clignoter_la_page(phone):
    phone.page.click("[data-tab=courses]")
    phone.page.fill("#extraInput", "Lait")
    phone.page.keyboard.press("Enter")
    phone.page.wait_for_timeout(400)
    phone.page.evaluate("window.__anim=0; document.addEventListener('animationstart',()=>window.__anim++,true)")
    phone.page.click("[data-act=checkExtra] >> nth=0")
    phone.page.wait_for_timeout(400)
    assert phone.page.evaluate("window.__anim") == 0


def test_dicter_des_articles(browser, base_url):
    app = App(browser, base_url, PHONE)
    app.ctx.add_init_script("""for(const n of ['SpeechRecognition','webkitSpeechRecognition'])
      Object.defineProperty(window,n,{configurable:true,writable:true,value:class{ start(){ setTimeout(()=>{
        this.onresult&&this.onresult({results:[[{transcript:'du lait, des œufs et papier toilette'}]]}); this.onend&&this.onend(); },50);} stop(){} }});""")
    app.open("#courses")
    app.page.click("[data-act=dictate]")
    app.page.wait_for_timeout(300)
    extras = [x["text"] for x in app.state()["weeks"][week_key(app)]["extras"]]
    assert extras == ["Lait", "Œufs", "Papier toilette"]
    app.close()


# ---------------------------------------------------------------- navigation
def test_le_bouton_retour_ferme_la_fenetre_puis_revient_a_semaine(phone):
    phone.start_with_recipes()
    phone.page.click("[data-tab=recettes]")
    phone.page.click(".rmain >> nth=0")
    assert phone.page.query_selector("#overlay")
    phone.page.go_back()
    phone.page.wait_for_timeout(300)
    assert not phone.page.query_selector("#overlay")
    assert phone.page.inner_text("#title") == "Mes recettes"
    phone.page.go_back()
    phone.page.wait_for_timeout(300)
    assert phone.page.inner_text("#title") == "Ma semaine"


def test_le_rechargement_garde_l_onglet(phone):
    phone.page.click("[data-tab=courses]")
    phone.page.reload()
    phone.page.wait_for_timeout(400)
    assert phone.page.inner_text("#title") == "Mes courses"


def test_raccourcis_clavier_sur_ordi(desktop):
    desktop.start_with_recipes()
    desktop.page.keyboard.press("2")
    desktop.page.wait_for_timeout(300)
    assert desktop.page.inner_text("#title") == "Mes recettes"
    desktop.page.keyboard.press("/")
    desktop.page.wait_for_timeout(200)
    assert desktop.page.evaluate("document.activeElement.id") == "recSearch"


def test_pas_de_clavier_automatique_sur_telephone(phone):
    phone.start_with_recipes()
    phone.page.locator("[data-act=slot][data-d='3'][data-s='soir']:visible").tap()
    phone.page.wait_for_timeout(300)
    assert phone.page.evaluate("document.activeElement.tagName") != "INPUT"
    phone.close_modal()
    phone.page.locator("[data-act=goNotes]").tap()
    phone.page.wait_for_timeout(300)
    assert phone.page.inner_text("#overlay h2") == "Notes de la semaine"
    assert phone.page.evaluate("document.activeElement.tagName") != "INPUT"


def test_la_fenetre_garde_le_focus_clavier_sur_ordi(desktop):
    desktop.start_with_recipes()
    desktop.page.keyboard.press("2")
    desktop.page.focus(".rmain")
    desktop.page.keyboard.press("Enter")
    for _ in range(40):
        desktop.page.keyboard.press("Tab")
    assert desktop.page.evaluate("document.activeElement.closest('.modal')!==null")


# ---------------------------------------------------------------- planning
def test_glisser_un_repas_a_la_souris(desktop):
    desktop.start_with_recipes()
    pg = desktop.page
    pg.click(".cell[data-d='0'][data-s='midi']")
    pg.click("#overlay .pick >> nth=0")
    desktop.close_modal()
    a = pg.locator(".cell[data-d='0'][data-s='midi']").bounding_box()
    c = pg.locator(".cell[data-d='2'][data-s='soir']").bounding_box()
    pg.mouse.move(a["x"] + 30, a["y"] + 30)
    pg.mouse.down()
    pg.mouse.move(c["x"] + 40, c["y"] + 40, steps=12)
    pg.mouse.up()
    pg.wait_for_timeout(300)
    plan = desktop.state()["weeks"][week_key(desktop)]["plan"]
    assert "2-soir" in plan and "0-midi" not in plan
    assert not pg.query_selector("#overlay")


def _touch(app):
    cdp = app.ctx.new_cdp_session(app.page)
    return lambda typ, x=0, y=0: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": [] if typ == "touchEnd" else [{"x": x, "y": y}]})


def test_glisser_un_repas_au_doigt(phone):
    phone.start_with_recipes().fill_week()
    pg = phone.page
    pg.evaluate("document.getElementById('day-0').scrollIntoView({behavior:'instant'})")
    pg.wait_for_timeout(300)
    src = pg.locator("#day-0 .meal.filled >> nth=0")
    name = src.inner_text().split("\n")[1]
    dst = pg.locator("#day-0 .meal:not(.filled) >> nth=0")
    slot = dst.get_attribute("data-s")
    a, c = src.bounding_box(), dst.bounding_box()
    T = _touch(phone)
    x0, y0, x1, y1 = a["x"] + 60, a["y"] + a["height"] / 2, c["x"] + 60, c["y"] + c["height"] / 2
    T("touchStart", x0, y0); pg.wait_for_timeout(550)
    for k in range(1, 13):
        T("touchMove", x0 + (x1 - x0) * k / 12, y0 + (y1 - y0) * k / 12); pg.wait_for_timeout(16)
    T("touchEnd"); pg.wait_for_timeout(400)
    assert name in pg.inner_text(f"#day-0 .meal[data-s='{slot}']")
    assert not pg.query_selector("#overlay")


def test_appui_long_sans_bouger_ouvre_le_repas_et_defiler_ne_deplace_rien(phone):
    phone.start_with_recipes().fill_week()
    pg = phone.page
    pg.evaluate("document.getElementById('day-0').scrollIntoView({behavior:'instant'})")
    pg.wait_for_timeout(300)
    a = pg.locator("#day-0 .meal.filled >> nth=0").bounding_box()
    x, y = a["x"] + 60, a["y"] + a["height"] / 2
    T = _touch(phone)
    T("touchStart", x, y); pg.wait_for_timeout(600); T("touchEnd"); pg.wait_for_timeout(400)
    assert pg.query_selector("#overlay")
    phone.close_modal()
    before = json.dumps(phone.state()["weeks"])
    T("touchStart", x, y)
    for k in range(8):
        T("touchMove", x, y - 20 * k); pg.wait_for_timeout(16)
    T("touchEnd"); pg.wait_for_timeout(300)
    assert json.dumps(phone.state()["weeks"]) == before
    assert not pg.query_selector(".dragghost, #overlay")


def test_nombre_de_personnes_par_defaut(desktop):
    desktop.start_with_recipes()
    pg = desktop.page
    pg.keyboard.press("4")
    pg.click("[data-act=persOn]")
    pg.click("[data-act=persSet][data-k=wk][data-v='1']")   # semaine : 3
    pg.click("[data-act=persSet][data-k=we][data-v='1']")   # week-end : 3
    pg.click("[data-act=persSet][data-k=we][data-v='1']")   # week-end : 4
    pg.keyboard.press("1")
    for d, s in (("0", "midi"), ("5", "soir")):
        pg.click(f".cell[data-d='{d}'][data-s='{s}']")
        pg.click("#overlay .pick >> nth=0")
        desktop.close_modal()
    plan = desktop.state()["weeks"][week_key(desktop)]["plan"]
    assert plan["0-midi"]["p"] == 3 and plan["5-soir"]["p"] == 4


def test_rappel_a_prevoir_la_veille(phone):
    phone.start_with_recipes()
    phone.set_state("""const r=s.recipes[0]; r.remind='faire mariner la viande';
        const t=(new Date().getDay()+6)%%7; const k=(%s)(t<6?0:1);
        s.weeks[k] ||= {plan:{},checked:{},extras:[]}; s.weeks[k].plan[(t<6?t+1:0)+'-soir']={rid:r.id,p:2}""" % MONDAY_KEY_JS)
    text = phone.page.inner_text(".remind")
    assert "Demain soir" in text and "faire mariner la viande" in text
    phone.page.click("[data-act=remindOk]")
    assert not phone.page.query_selector(".remind")


def test_historique_des_repas_passes(desktop):
    desktop.start_with_recipes()
    desktop.set_state("""const k=(%s)(-1); s.weeks[k]={plan:{'2-midi':{rid:s.recipes[0].id,p:2}},checked:{},extras:[]}""" % MONDAY_KEY_JS)
    desktop.page.click("[data-act=history]")
    body = desktop.page.inner_text("#overlay .mbody")
    assert "1 repas" in body


def test_les_points_sous_les_jours_ne_montrent_que_les_repas_prevus(phone):
    phone.start_with_recipes()
    assert sum(phone.page.evaluate("[...document.querySelectorAll('.strip .dots')].map(d=>d.children.length)")) == 0


# ---------------------------------------------------------------- recettes
def test_remplacer_un_ingredient(phone):
    phone.start_with_recipes()
    phone.set_state("s.recipes[0].ingredients=[{q:'20',u:'cl',n:'Crème fraîche'},{q:'3',u:'',n:'Œufs'}]")
    phone.page.click("[data-tab=recettes]")
    phone.page.fill("#recSearch", phone.state()["recipes"][0]["name"])
    phone.page.click(".rmain >> nth=0")
    phone.page.click("[data-act=subs][data-k='1']")
    text = phone.page.inner_text("#subs-1")
    assert "150 g Compote de pommes" in text and "Bananes écrasées" in text


@pytest.mark.skipif(not (NODE / "tesseract.js").exists(), reason="npm install dans tests/ pour tester la lecture de photo")
def test_lire_une_recette_en_photo(browser, base_url):
    from make_photo import make_recipe_photo
    photo = make_recipe_photo(HERE / "recette-test.jpg")
    app = App(browser, base_url, DESKTOP)
    mapping = {"https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/": NODE / "tesseract.js/dist",
               "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0/": NODE / "tesseract.js-core",
               "https://cdn.jsdelivr.net/npm/@tesseract.js-data/fra@1.0.0/": NODE / "@tesseract.js-data/fra"}

    def route(r):
        for prefix, folder in mapping.items():
            if r.request.url.startswith(prefix):
                f = folder / r.request.url[len(prefix):].split("?")[0]
                ct = "application/wasm" if f.suffix == ".wasm" else "application/javascript" if f.suffix == ".js" else "application/octet-stream"
                return r.fulfill(path=str(f), headers={"content-type": ct, "access-control-allow-origin": "*"}) if f.exists() else r.fulfill(status=404)
        return r.continue_()
    app.ctx.route("https://cdn.jsdelivr.net/**", route)
    app.open()
    app.page.keyboard.press("2")
    app.page.keyboard.press("n")
    app.page.set_input_files("#ocrFile", str(photo))
    app.page.wait_for_function("/C'est lu|pas marché|pas réussi/.test(document.querySelector('#ocrMsg')?.textContent||'')", timeout=120000)
    assert app.page.input_value("#rName") == "Quiche aux poireaux"
    ings = app.page.evaluate("[...document.querySelectorAll('#ings .irow .in')].map(i=>i.value).filter(Boolean)")
    assert len(ings) >= 5
    app.close()


# ---------------------------------------------------------------- hors ligne & accessibilité
def test_l_appli_marche_hors_ligne(browser, base_url):
    app = App(browser, base_url, PHONE).open()
    app.page.wait_for_timeout(1500)
    app.page.reload()
    app.page.wait_for_timeout(800)
    assert app.page.evaluate("!!navigator.serviceWorker.controller")
    app.ctx.set_offline(True)
    app.page.reload()
    app.page.wait_for_timeout(1200)
    assert app.page.inner_text("#title") == "Ma semaine"
    assert app.page.locator("nav.tabs button").count() == 4
    app.close()


@pytest.mark.skipif(not (NODE / "axe-core").exists(), reason="npm install dans tests/ pour le contrôle d'accessibilité")
@pytest.mark.parametrize("dark", [False, True])
def test_accessibilite(browser, base_url, dark):
    axe = (NODE / "axe-core/axe.min.js").read_text()
    app = App(browser, base_url, PHONE, color_scheme="dark" if dark else "light").open()
    app.start_with_recipes(("quotidien", "saison")).fill_week()
    problems = {}

    def check(where):
        app.page.wait_for_timeout(500)  # laisse finir les petites animations
        app.page.add_script_tag(content=axe)
        v = app.page.evaluate("async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa']})).violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).slice(0,3).join(' | '))")
        if v:
            problems[where] = v
    check("semaine")
    for tab in ("recettes", "courses", "compte"):
        app.page.click(f"[data-tab={tab}]")
        check(tab)
    app.page.click("[data-tab=recettes]")
    app.page.click(".rmain >> nth=0")
    check("fiche recette")
    assert problems == {}
    app.close()
