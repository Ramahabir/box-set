"""Build a single-file local edition. Python 3.10+, standard library only."""
from pathlib import Path
import base64, sys, json
root=Path(__file__).resolve().parent
app=root/'app'
mp=root/'hands'/'mediapipe'
files={
 'hat':(app/'santa-hat.png','image/png'),
 'font':(root/'fonts'/'DMSerifDisplay-Regular.ttf','font/ttf'),
 'song':(root/'sound'/'loop.mp3','audio/mpeg'),
 'worker':(app/'tracking.js','text/javascript'),
 'sdk':(mp/'vision_bundle.mjs','text/javascript'),
 'loader':(mp/'wasm'/'vision_wasm_internal.js','text/javascript'),
 'wasm':(mp/'wasm'/'vision_wasm_internal.wasm','application/wasm'),
 'hands':(mp/'hand_landmarker.task','application/octet-stream'),
 'face':(mp/'face_landmarker.task','application/octet-stream'),
 'segment':(mp/'selfie_segmenter_landscape.tflite','application/octet-stream')
}
def read(path):return path.read_text(encoding='utf-8-sig')
def text(n):return read(app/n)
def pack():
  licenses='\n\n'.join(read(f) for f in [mp/'ATTRIBUTION.txt',mp/'LICENSE',mp/'NOTICE',root/'fonts'/'OFL.txt'])
  asset_data={name:[mime,base64.b64encode(path.read_bytes()).decode()] for name,(path,mime) in files.items()}
  asset_data['credits']=['text/plain',base64.b64encode(licenses.encode()).decode()]
  return 'const BIN='+json.dumps(asset_data,separators=(',',':'))+';'
def build(destination,debug=''):
  out=text('index.html').replace('/*STYLES*/',text('main.css'))
  sources=['assets.js','print.js','render.js','gestures.js','christmas.js','main.js']
  js='\n'.join(text(f) for f in sources)
  out=out.replace('/*APP*/',pack()+'\n'+js+'\n'+debug)
  Path(destination).write_text(out,encoding='utf-8')
  print(destination,len(out))
if __name__=='__main__':
  build(sys.argv[1] if len(sys.argv)>1 else root/'Box Set.html')

