// Relais d'import de recettes pour l'appli « Mes recettes ».
// Il lit la page d'une recette (Marmiton, 750g, blogs…) et renvoie les données
// structurées (schema.org/Recipe) que ces sites publient pour Google.
// Déployé sur Cloudflare Workers (offre gratuite).

const ALLOWED_ORIGINS = ["https://holoriumdexstick.github.io"];
const MAX_IMAGE = 2_000_000; // 2 Mo

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Vary": "Origin",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });

    const target = new URL(request.url).searchParams.get("url") || "";
    let url;
    try { url = new URL(target); } catch { return json({ error: "Lien invalide" }, 400); }
    if (url.protocol !== "https:" && url.protocol !== "http:") return json({ error: "Lien invalide" }, 400);
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(url.hostname)) return json({ error: "Lien invalide" }, 400);

    let html;
    try {
      const r = await fetch(url.toString(), { headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Mobile Safari/537.36", "Accept-Language": "fr-FR,fr;q=0.9" }, redirect: "follow" });
      if (!r.ok) return json({ error: `La page répond ${r.status}` }, 502);
      html = await r.text();
    } catch { return json({ error: "Page injoignable" }, 502); }

    const recipe = findRecipe(html);
    if (!recipe) return json({ error: "Aucune recette reconnue sur cette page" }, 404);

    const out = {
      name: clean(recipe.name),
      portions: parseInt(String(Array.isArray(recipe.recipeYield) ? recipe.recipeYield[0] : recipe.recipeYield || "").match(/\d+/)?.[0] || "0", 10),
      prep: isoMin(recipe.prepTime),
      cook: isoMin(recipe.cookTime),
      ingredients: (recipe.recipeIngredient || recipe.ingredients || []).map(clean).filter(Boolean),
      steps: steps(recipe.recipeInstructions),
      source: url.toString(),
      image: null,
    };

    // Photo : renvoyée directement pour éviter les blocages du navigateur
    const img = imageUrl(recipe.image);
    if (img) {
      try {
        const ir = await fetch(new URL(img, url).toString());
        const type = ir.headers.get("content-type") || "";
        const buf = await ir.arrayBuffer();
        if (ir.ok && type.startsWith("image/") && buf.byteLength < MAX_IMAGE) out.image = `data:${type.split(";")[0]};base64,${b64(buf)}`;
      } catch {}
    }
    return json(out);
  },
};

function findRecipe(html) {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const b of blocks) {
    let data;
    try { data = JSON.parse(b.trim()); } catch { continue; }
    const found = walk(data);
    if (found) return found;
  }
  return null;
}
function walk(node) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) { for (const n of node) { const f = walk(n); if (f) return f; } return null; }
  const t = node["@type"];
  if (t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"))) return node;
  for (const k of ["@graph", "mainEntity", "itemListElement"]) { const f = walk(node[k]); if (f) return f; }
  return null;
}
function steps(ins) {
  const out = [];
  const add = (x) => {
    if (!x) return;
    if (typeof x === "string") { x.split(/\n+/).map(clean).filter(Boolean).forEach((s) => out.push(s)); return; }
    if (Array.isArray(x)) { x.forEach(add); return; }
    if (x["@type"] === "HowToSection") { add(x.itemListElement); return; }
    add(x.text || x.name);
  };
  add(ins);
  return out;
}
function imageUrl(img) {
  if (!img) return null;
  if (typeof img === "string") return img;
  if (Array.isArray(img)) return imageUrl(img[0]);
  return img.url || img.contentUrl || null;
}
function isoMin(d) {
  const m = String(d || "").match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  return m ? (+(m[1] || 0)) * 1440 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
}
function clean(s) {
  return String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, " ").trim();
}
function b64(buf) {
  let s = ""; const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
