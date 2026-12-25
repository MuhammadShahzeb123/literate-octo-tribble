import sys
from PIL import Image
out,*fs=sys.argv[1:]
im=[Image.open(f).convert('RGB') for f in fs]
h=max(i.height for i in im);w=sum(i.width+12 for i in im)
s=Image.new('RGB',(w,h),(90,90,200));x=0
for i in im:s.paste(i,(x,0));x+=i.width+12
s.save(out)
