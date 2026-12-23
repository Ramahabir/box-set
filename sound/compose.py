"""Four bars of original soul music synthesized with NumPy and SciPy."""
import subprocess, pathlib, math
import numpy as np
from scipy import signal
from scipy.io import wavfile
import imageio_ffmpeg as ff
D = pathlib.Path(__file__).resolve().parent
F = 44100
N = F * 217 // 15       # 217/15 seconds.
T = N / (16 * F)
TAU = np.pi * 2
R = np.random.default_rng(26061993)
def noise(t):
    return R.normal(size=t.shape)
def f(m):
    return 440 * 2**((m-69)/12)
def filt(a, cut, kind='lowpass', n=2):
    return signal.sosfilt(signal.butter(n, cut, kind, fs=F, output='sos'), a,axis=0)
def bpf(x, lo, hi):
    return filt(x, [lo, hi], 'bandpass')
def times(d):
    return np.arange(int(F*d))/F
def env(t,dec=.5,att=.003):
    return np.exp(-t/dec)*(-np.expm1(-t/att))
def off(t,hold,rel):
    return np.exp(-np.maximum(t-hold,0)/rel)
def bus():
    return np.zeros((N,2),float)
def add(track, beat, sound, vol, pan=0, ms=0):
    start=round((beat*T+ms*.001)*F)%N
    stereo=sound[:,None]*vol*np.array([np.sqrt(1-pan),np.sqrt(1+pan)])
    k=min(len(sound),N-start)
    track[start:start+k]+=stereo[:k]
    track[:len(sound)-k]+=stereo[k:]
def wob(track,ms,lfo,depth):
    i=np.arange(N)
    out=np.empty_like(track)
    for c in [0,1]:
        where=i-(ms+depth*np.sin(TAU*lfo*i/N+c*np.pi/2))*F/1000
        out[:,c]=np.interp(where,i,track[:,c],period=N)
    return out
def fxroom(x,dur,gain,hicut,locut):
    t=times(dur)
    room=np.zeros_like(x)
    for ch in [0,1]:
        ir=noise(t)*env(t,dur/6,.016)
        ir/=np.sqrt((ir*ir).sum())
        ir=filt(filt(ir,hicut),locut,'highpass')
        room[:,ch]=np.fft.irfft(np.fft.rfft(x[:,ch]) * np.fft.rfft(ir,n=N),n=N)
    return x+room*gain
def echo(x,lvl,tm):
    return x+lvl*np.roll(x[:,::-1],int(tm*F*T),axis=0)+(lvl*.65)**2*np.roll(x,int(tm*2*F*T),axis=0)
def flutter(t):
    return np.sin(2*np.pi*(t*1.77+R.random()))*.0006 + np.sin(2*np.pi*t*6.1)*.00024
def sine(phase):
    return np.sin(phase)
def piano(m,vel,length):
    t=times(length+1.3)
    hz=f(m)*(1+R.normal(0,.0009))
    ph=TAU*hz*np.cumsum(1+flutter(t))/F
    # A fundamental, a tine impact and a complex second partial.
    mod=(.11+vel**2*(.88*np.exp(-t/.12)+.23*np.exp(-t/1.25)))
    a=sine(ph+mod*sine(ph*2.002+.07))+.28*sine(ph*2.0004+.22)*np.exp(-t/.75)
    a+=.17*sine(3.002*ph+.13)*np.exp(-t/.45)
    a+=.15*vel*sine(1.002*6.02*ph+mod*np.sin(2*ph))*np.exp(-t/.2)
    a+=.046*sine(ph*7.18)*np.exp(-t/.055)
    a+=.24*filt(noise(t),2400)*np.exp(-t/.012)
    a*=env(t,2.4, .004)*off(t,length,.17)*(.78+.22*np.exp(-t/.23))
    a+=.018*filt(noise(t),1200)*np.exp(-np.abs(t-length)/.012)
    return np.tanh(a*1.17)*vel
ep=bus()
first=[55,58,62,65]
two=[53,56,60,64]
dom=[53,59,63,68]
minor=[51,55,58,62,67]
four=[56,60,63,67]
five=[56,60,62,67]
def chord(b,notes,hold,v):
    for k,m in enumerate(notes):
        vel=v*R.uniform(.86,1.07)
        pan=np.clip((m-60)/37+R.uniform(-.14,.14),-.6,.6)
        add(ep,b,piano(m,vel,hold*T+R.uniform(-.024,.02)),.101,pan,ms=R.normal(9,5)+k*6)
chord(0,first,1.5,.85)
chord(1.53,first,.33,.58)
chord(2.27,[53,55,58,62],1.38,.76)
chord(3.78,two,1.58,.83)
chord(5.52,two,.3,.52)
chord(6,dom,1.08,.82)
chord(7.3,[53,59,63,65],.4,.63)
chord(7.79,minor,1.63,.84)
chord(9.55,[55,58,62,67],.36,.59)
chord(10.26,[51,55,58,62,65],1.43,.72)
chord(11.78,four,1.32,.79)
chord(13.26,four,.48,.64)
chord(13.77,five,.78,.83)
chord(14.77,[56,59,62,65],.68,.72)
ep=ep*.79+wob(ep,6.8,9,.45)*.21
ep*=.94+np.sin(np.arange(N)[:,None]*TAU*65/N+[0,np.pi])*.12
ep=fxroom(ep,1.65,.235,3800,230)
ep=1.145*filt(ep,5800)
bs=bus()
def pluck(b,m,hold,vel=1,slide=0):
    d=hold*T*1.06
    t=times(d+.5)
    ph=TAU*np.cumsum(f(m+.22*np.exp(-t/.023)+slide*np.exp(-t/.038)))/F
    a=0
    for k,g in enumerate([1,.48,.25,.115,.061,.02,.034,.038,.017,.015],1):
        a+=g*np.sin(ph*k*(1+.000021*k*k)+.017*k)*np.exp(-t*(k-1)*1.25)
    a+=.14*bpf(noise(t),660,2700)*np.exp(-t/.028)
    a=np.tanh(a*.93)*env(t,2,.0035)*off(t,d,.055)
    add(bs,b,a,.31*vel,ms=R.normal(8,4))
for n in [
 (0,39,1.21,1,-.45),(1.52,46,.16,.79),(1.79,50,.16,.59),(2.26,39,.87,.96),(3.29,41,.14,.73),(3.55,39,.17,.57),
 (3.79,38,1.21,1,-.7),(5.29,44,.18,.77),(5.54,43,.23,.64),(5.99,31,.76,1.07),(7.03,43,.175,.62),(7.29,35,.38,.72),
 (7.79,36,1.42,1.08,.5),(9.53,43,.16,.77),(9.8,46,.14,.62),(10.28,36,.84,1),(11.29,38,.15,.68),(11.55,39,.19,.64),
 (11.79,41,.84,1,-.39),(12.79,29,.25,.93),(13.29,36,.19,.82),(13.54,35,.16,.65),(13.79,34,.79,1.1),
 (14.78,46,.18,.78),(15.28,41,.21,.79,-.69),(15.55,38,.25,.84)]:
    pluck(*n)
bs=filt(bs*.945,31,'highpass')
# Soft electric guitar with hammer-ons, vibrato, mute noise, and thirds.
gtr=bus()
def lick(b,m,hold,v=1,bend=0,pan=.16):
    t=times(hold*T+.7)
    freq=f(m+bend*np.exp(-t/.037)+.035*np.sin(t*TAU*5.55)*np.clip((t-.18)/.125,0,1)+flutter(t)*14)
    ph=TAU*np.cumsum(freq)/F
    sig=0
    for k,g in enumerate([1,.7,.34,.18,.027,.073,.074,.021,.038],1):
        sig+=g*sine(k*ph*(1+.000031*k*k)+.058*k)*np.exp(-t*(k-1)*1.4)
    sig+=.44*bpf(noise(t),1450,4200)*np.exp(-t/.008)
    sig=np.tanh(.76*sig)
    a=filt(sig,3500)*env(t,.75,.0021)*off(t,hold*T,.062)
    add(gtr,b,a,v*.115,pan,ms=R.normal(23,4))
for n in [
(.55,67,.165,.93,-1),(.79,70,.19,.78), (1.022,72,.38,.8,-2),(1.53,70,.82,.85),(1.54,62,.81,.51,0,-.3),
(3.29,67,.18,.66),(3.54,65,.99,.86,.2),(3.55,62,.94,.52,0,-.25),
(5.28,68,.21,.72),(5.55,72,.17,.6),(5.8,74,.125,.63), (6.04,75,.68,.88,-1),
(6.8,74,.16,.71),(7.04,71,.36,.79),
(7.81,72,.89,.85,-2),(7.82,63,.8,.6,0,-.28),
(9.55,67,.18,.84,-.5),(9.8,70,.18,.78),(10.05,72,.42,.82,-2),(10.52,70,.18,.8),(10.77,67,.49,.8),
(11.8,68,.39,.89,-1),(12.29,72,.18,.73),(12.55,75,.48,.79),(12.56,67,.49,.56,0,-.28),
(13.28,72,.22,.66),(13.55,70,.84,.86),(13.56,62,.79,.56,0,-.26),
(14.81,68,.24,.69),(15.3,65,.22,.83),(15.54,62,.31,.63)]:
    lick(*n)
gtr=echo(gtr*1.095,.24,.75)
gtr=fxroom(gtr,1.84,.26,4600,320)
gtr=gtr*.88+wob(gtr,14.7,15,.61)*.12
kk=bus()
sd=bus()
tops=bus()
def kick(b,v):
    t=times(.63)
    p=TAU*(48*t+57*.033*(1-np.exp(-t/.033))+126*.004*(1-np.exp(-t/.004)))
    a=(np.sin(p+.17)+.09*np.sin(p*2+.64))*env(t,.118,.0012)
    a+=bpf(noise(t),1370,4450)*env(t,.005,.00036)*.24
    add(kk,b,np.tanh(a*1.45),v*.506,ms=R.normal(1,3))
def snare(b,v,pan=-.04):
    t=times(.49)
    a=(.8*sine(TAU*(185*t+.46*(1-np.exp(-t/.012))))+.33*sine(TAU*361*t+.59))*env(t,.057,.0009)
    a+=.34*sine(TAU*t*845)*env(t,.024,.0006)
    a+=1.07*bpf(noise(t),1350,7800)*env(t,.081,.0007)
    for t0 in [.009,.016,.026]:
        a+=.79*bpf(noise(t),740,2850)*env(np.maximum(0,t-t0),.046,.00086)
    add(sd,b,np.tanh(a*1.42),.309*v,pan,ms=R.normal(24,3))
def hat(b,v,d=.04,pan=-.24):
    t=times(.59)
    a=noise(t)*.84
    for k in [4321,5750,7354,7862,9307,11018,12235]:
        a+=.175*np.sign(np.sin(TAU*k*t+R.random()))
    a=bpf(a,5700,14800)*env(t,d,.00049)*off(t,.135,.014)
    add(tops,b,a,.090*v,pan,ms=R.normal(8,5))
def shake(b,v):
    t=times(.21)
    a=bpf(noise(t),6200,13700)*env(t,.031,.022)
    add(tops,b,a,.104*v,.45,ms=R.normal(-4,7))
for bar in range(4):
    o=bar*4
    for b,v in [
      [(0,1),(1.531,.8),(2.275,.97),(2.78,.6),(3.78,.79)],
      [(.54,.61),(1.545,.76),(2,1),(2.78,.64),(3.78,.92)],
      [(.54,.66),(1.54,.85),(2.275,1),(3.78,.85)],
      [(.78,.62),(1.54,.66),(1.78,.84),(2.54,.74),(3.50,.65)]
      ][bar]:
        kick(o+b,v)
    snare(o+1,.93)
    snare(o+3,1.0)
    if bar in [0,2]: snare(o+1.785,.207,.18)
    if bar==1: snare(o+3.55,.26,.18)
    if bar==3: snare(o+3.273,.32,.12); snare(o+3.789,.43,-.24)
    for i in range(8):
        b=o+i*.5+.03*(i%2)
        hat(b,(.56 if i%2==0 else .88)*R.uniform(.83,1.18),.096 if i==7 and bar%2==0 else R.uniform(.024,.043))
        if i in (0,2,5):hat(b+.262,.34,.019)
        shake(b+.267,R.uniform(.49,.94))
        shake(b,.42)
sd=fxroom(.718*filt(sd,7400),.81,.208,5700,370)
tops=fxroom(1.10*tops,.68,.116,7300,960)
# Dust, faint tape hiss.
bed=bpf(R.normal(size=(N,2)),330,9800)*.00133
for j in range(115):
    t=times(.015)
    a=bpf(noise(t),750,4900)*env(t,.0015,.00012)
    add(bed,R.random()*16,a,R.uniform(.001,.035),R.uniform(-1,1))
parts={'keys':ep,'bass':bs,'guitar':gtr,'kick':kk,'snare':sd,'hats':tops,'noise':bed}
def db(x):
    return 20*np.log10(np.maximum(x,1e-12))
def report(n,a):
    print('%s  %.1f dB peak %.1f dB rms'%(n,db(abs(a).max()),db((a*a).mean()**.5)))
for k,v in parts.items():report(k,v)

# Use the kick level only to subtly tuck the accompaniment.

trig=np.abs(kk).mean(axis=1)
duck=np.fft.irfft(np.fft.rfft(trig)*np.fft.rfft(env(times(.4),.072,.002),n=N)/(.072*F),n=N)
mix=(ep+bs+gtr)*(1-duck[:,None]*.91)+kk+sd+tops+bed
mix=mix*.8+wob(mix,0,9,.28)*.2
mix=filt(np.tile(mix,(2,1)),24,'highpass')[N:]
mix=filt(np.tile(mix,(2,1)),15200,'lowpass')[N:]
mix=np.tanh(mix*1.69)
mix*=.84/np.max(abs(mix))
report('Master',mix)
wavfile.write(D/'loop.wav',F,np.int16(mix*32767))
ffmpeg=ff.get_ffmpeg_exe()
subprocess.run([ffmpeg,'-loglevel','error','-y','-i',str(D/'loop.wav'),'-c:a','libmp3lame','-b:a','192k','-metadata','title=Velvet Hours','-metadata','artist=Original instrumental',str(D/'loop.mp3')],check=True)
decoded=subprocess.check_output([ffmpeg,'-loglevel','error','-i',str(D/'loop.mp3'),'-f','f32le','-'])
y=np.frombuffer(decoded,np.float32).reshape(-1,2)
report('Decoded MP3',y)
print(len(y)/F, len(y),N,'peak edge change',abs(y[0]-y[-1]).max(),'p95 regular change',np.percentile(abs(np.diff(y,axis=0)),95))
assert len(y)==N
assert abs(y).max()<1

