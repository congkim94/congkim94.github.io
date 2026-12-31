"""Puts the pictures of the cat (cat.py) on one sheet, eight across: cat_sheet.py <folder> <file>"""
import sys,glob
from PIL import Image,ImageEnhance
folder,file=sys.argv[1:]; all_=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(folder+'/cat[0-9][0-9].png'))]; w,h=all_[0].size
sheet=Image.new('RGBA',(w*8,h*-(-len(all_)//8)))
for i,one in enumerate(all_): sheet.paste(one,(i%8*w,i//8*h))
sheet=Image.merge('RGBA',(*ImageEnhance.Brightness(sheet.convert('RGB')).enhance(1.22).split(),sheet.getchannel('A'))) # or it is lost on the dark panel
sheet.save(file,quality=78,alpha_quality=88,method=6); print(len(all_),(w,h),sheet.size)
