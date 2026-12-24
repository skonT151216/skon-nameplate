"""PDF에 그려진 명패의 실제 크기(mm)를 잰다. 기준: 194.93 x 80.93"""
import sys, numpy as np, pypdfium2 as p
doc = p.PdfDocument(sys.argv[1]); pg = doc[0]; w, h = [v * 25.4 / 72 for v in pg.get_size()]
a = np.array(pg.render(scale=254 / 72 * 2, grayscale=True).to_pil()).astype(int); k = 20
d = a < 200
cols = np.where(d[int(12*k):int(260*k)].mean(0) > .8)[0] / k
rows = np.where(d[:, int(20*k):int(190*k)].mean(1) > .95)[0] / k
W = cols.max() - cols.min(); top = rows.min(); bot = rows[(rows > top + 70) & (rows < top + 85)].max(); H = bot - top
print(f"용지 {w:.1f}x{h:.1f}mm, 쪽수 {len(doc)}, 명패 가로 {W:.2f}mm 세로 {H:.2f}mm, 왼쪽 {cols.min():.2f} 위 {top:.2f}")
sys.exit(0 if abs(W - 194.93) < .5 and abs(H - 80.93) < .5 and len(doc) == 2 else 1)
