"""Decode the actual printed A4 QR using installed libzbar via ctypes.
Software only: no physical camera/device claim. Requires PyMuPDF and libzbar.
"""
import ctypes as C, ctypes.util, fitz, sys, pathlib, json
lib=C.CDLL(ctypes.util.find_library('zbar') or 'libzbar.so.0')
def setup(name,restype,args):
 f=getattr(lib,name);f.restype=restype;f.argtypes=args;return f
ptr=C.c_void_p
scanner_create=setup('zbar_image_scanner_create',ptr,[])
scanner_destroy=setup('zbar_image_scanner_destroy',None,[ptr])
image_create=setup('zbar_image_create',ptr,[])
image_destroy=setup('zbar_image_destroy',None,[ptr])
image_format=setup('zbar_image_set_format',None,[ptr,C.c_ulong])
image_size=setup('zbar_image_set_size',None,[ptr,C.c_uint,C.c_uint])
image_data=setup('zbar_image_set_data',None,[ptr,ptr,C.c_ulong,ptr])
scan=setup('zbar_scan_image',C.c_int,[ptr,ptr])
first=setup('zbar_image_first_symbol',ptr,[ptr])
next_sym=setup('zbar_symbol_next',ptr,[ptr])
sym_type=setup('zbar_symbol_get_type',C.c_int,[ptr])
sym_data=setup('zbar_symbol_get_data',ptr,[ptr])
sym_len=setup('zbar_symbol_get_data_length',C.c_uint,[ptr])
def decode(pix):
 assert pix.n==1 and pix.stride==pix.width
 data=C.create_string_buffer(pix.samples)
 scanner=scanner_create();image=image_create()
 try:
  image_format(image,int.from_bytes(b'Y800','little'))
  image_size(image,pix.width,pix.height);image_data(image,C.cast(data,ptr),len(pix.samples),None)
  n=scan(scanner,image);out=[];sym=first(image)
  while sym:
   out.append((sym_type(sym),C.string_at(sym_data(sym),sym_len(sym))))
   sym=next_sym(sym)
  return n,out
 finally:
  image_destroy(image);scanner_destroy(scanner)
dir=pathlib.Path(sys.argv[1]);d=fitz.open(dir/'station-current.pdf');assert len(d)==1;p=d[0]
assert abs(p.rect.width-595.3)<1 and abs(p.rect.height-841.9)<2
squares=[item['rect'] for item in p.get_drawings() if abs(item['rect'].width-119)<2 and abs(item['rect'].height-119)<2]
assert len(squares)==1,squares
rect=squares[0];size_mm=rect.width*25.4/72
assert 41.5<size_mm<42.5
out=[]
for dpi in [100,150,300]:
 pix=p.get_pixmap(dpi=dpi,colorspace=fitz.csGRAY,alpha=False);n,symbols=decode(pix)
 assert n==1 and symbols==[(64,b'ST-K7')],(dpi,n,symbols)
 out.append({'dpi':dpi,'pixels':[pix.width,pix.height],'symbols':n,'type':'QR','payload':'ST-K7'})
 if dpi==300:pix.save(dir/'station-gray-300.png')
crop=p.get_pixmap(dpi=300,colorspace=fitz.csGRAY,alpha=False,clip=fitz.Rect(rect.x0-3,rect.y0-3,rect.x1+3,rect.y1+3))
assert min(crop.samples)==0 and max(crop.samples)==255
assert decode(crop)==(1,[(64,b'ST-K7')])
crop.save(dir/'station-gray-crop.png')
for n in ['learner-current','teacher-current']:
 doc=fitz.open(dir/(n+'.pdf'));text=' '.join(' '.join(pg.get_text().split()) for pg in doc)
 assert all(abs(pg.rect.width-595.3)<1 and abs(pg.rect.height-841.9)<2 for pg in doc)
 for code in ['EX-01','EX-02','EX-03']:assert code in text
 answer_tokens=['Синяя папка','номер 24','время 10:30','А не знает время','Предположение не является установленным фактом']
 if n=='learner-current':
  assert all(t not in text for t in answer_tokens);assert text.count('Ответ:')==3;assert 'Ориентир:' not in text
 else:assert all(t in text for t in answer_tokens);assert text.count('Ориентир:')==3
 print('PASS A4',n,len(doc),'pages, learner placeholders / teacher answers separated')
report={'A4_mm':[round(p.rect.width*25.4/72,2),round(p.rect.height*25.4/72,2)],'QR_print_mm':round(size_mm,2),'full_page_grayscale':out,'crop_pixels':[crop.width,crop.height],'crop_payload':'ST-K7','physical_camera_tested':False}
(dir/'station-decode.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('PASS libzbar software QR: actual A4 PDF,',round(size_mm,2),'mm, full gray 100/150/300dpi and crop, payload exactly ST-K7 only')
