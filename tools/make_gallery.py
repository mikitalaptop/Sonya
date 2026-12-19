"""Кладёшь оригиналы в gallery/originals/, запускаешь: python tools/make_gallery.py
Скрипт сделает gallery/full (1600px) и gallery/thumb (400px) и соберёт gallery/photos.json.
Подписи можно потом дописать в поле "cap" прямо в photos.json. Нужен Pillow: pip install pillow"""
import json, os, datetime
from PIL import Image, ImageOps
try:  # фото с iPhone (.heic): pip install pillow-heif
    from pillow_heif import register_heif_opener; register_heif_opener()
except ImportError:
    pass
G = os.path.join(os.path.dirname(__file__), "..", "gallery")
src = os.path.join(G, "originals")
for d in ("full", "thumb"): os.makedirs(os.path.join(G, d), exist_ok=True)
out = []
for i, name in enumerate(sorted(os.listdir(src)), 1):
    if not name.lower().endswith((".jpg", ".jpeg", ".png", ".heic", ".webp")): continue
    p = os.path.join(src, name)
    im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
    ex = Image.open(p).getexif().get_ifd(0x8769) if hasattr(Image.Image, "getexif") else {}
    raw = ex.get(36867) if ex else None
    date = datetime.datetime.strptime(raw, "%Y:%m:%d %H:%M:%S") if raw else datetime.datetime.fromtimestamp(os.path.getmtime(p))
    n = f"{i:03d}.jpg"
    for d, size, q in (("full", 1600, 80), ("thumb", 400, 72)):
        c = im.copy(); c.thumbnail((size, size)); c.save(os.path.join(G, d, n), quality=q, optimize=True, progressive=True)
    out.append({"full": f"gallery/full/{n}", "thumb": f"gallery/thumb/{n}", "date": date.date().isoformat(), "cap": ""})
out.sort(key=lambda x: x["date"])
json.dump(out, open(os.path.join(G, "photos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"Готово: {len(out)} фото")
