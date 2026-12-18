"""Fabrique une photo de recette imprimée, pour tester la lecture de photo."""
import glob
from PIL import Image, ImageDraw, ImageFont


def make_recipe_photo(path):
    fonts = [f for f in glob.glob("/usr/share/fonts/**/*.ttf", recursive=True) if "DejaVuSerif.ttf" in f or "LiberationSerif-Regular" in f]
    font = ImageFont.truetype(fonts[0], 34) if fonts else ImageFont.load_default()
    big = ImageFont.truetype(fonts[0], 48) if fonts else font
    img = Image.new("RGB", (1200, 1300), (250, 247, 240))
    d = ImageDraw.Draw(img)
    y = 60
    d.text((80, y), "Quiche aux poireaux", font=big, fill=(20, 20, 20)); y += 100
    d.text((80, y), "Pour 6 personnes", font=font, fill=(20, 20, 20)); y += 80
    d.text((80, y), "Ingrédients", font=big, fill=(20, 20, 20)); y += 80
    for line in ["1 pâte brisée", "3 poireaux", "3 oeufs", "20 cl de crème fraîche", "100 g de gruyère râpé", "Sel, poivre"]:
        d.text((100, y), "- " + line, font=font, fill=(20, 20, 20)); y += 55
    y += 30
    d.text((80, y), "Préparation", font=big, fill=(20, 20, 20)); y += 80
    for line in ["1. Émincer les poireaux et les faire fondre 15 min.", "2. Battre les oeufs avec la crème.", "3. Verser sur la pâte et cuire 35 min à 180°C."]:
        d.text((100, y), line, font=font, fill=(20, 20, 20)); y += 55
    img.rotate(1.5, fillcolor=(250, 247, 240)).save(path, quality=88)
    return path
