"""Original looping score for Thornmere. Requires numpy, scipy, FFmpeg with Vorbis."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
SR = 32000
root = Path(__file__).resolve().parents[1] / 'Content' / 'Valley'
# Voicings in D Dorian. One understated 6/8 bar per harmony.
D=(38,45,50,53,57,62); G=(43,50,55,59,62,67); A=(45,52,57,60,64,69)
F=(41,48,53,57,60,65); C=(36,43,48,52,55,62); B=(34,41,46,50,53,60)
E=(40,47,52,55,59,64); S=(33,40,45,50,52,57)
def render(name,tempo,chords,airs,road):
    rng=np.random.default_rng(728+int(road))
    pulse=60/tempo/3
    duration=pulse*6*len(chords)
    length=round(SR*duration)
    score=np.zeros((length+SR*10,2))
    def voice(beat,midi,beats,amp,kind,pan):
        hz=440*2**((midi-69)/12)
        start=max(0,round(SR*(beat*pulse+rng.uniform(-.009,.009))))
        dur=beats*pulse
        t=np.arange(round((dur+(2 if kind=='harp' else 1.6))*SR))/SR
        ph=2*np.pi*t*hz
        if kind=='harp':
            wave=sum(np.cos(ph*j*(1+.000054*j*j))*a*np.exp(-t*(.63+.23*j))
                     for j,a in enumerate([1,.46,.32,.16,.055,.09,.07,.02],1))
            wave*=np.minimum(1,t*240)*np.exp(-np.maximum(0,t-dur)*3)
        elif kind=='pipe':
            phi=ph+.15*np.sin(t*30)*np.clip(t*2,0,1)+.6*np.exp(-t*50)
            breath=sosfilt(butter(2,[950,3700],fs=SR,btype='bandpass',output='sos'),rng.normal(0,1,len(t)))
            wave=(np.sin(phi)+.14*np.sin(2*phi)+.1*np.sin(3*phi)+.043*breath)
            wave*=np.minimum(1,t/.15)*np.exp(-np.maximum(0,t-dur)*5.5)*(1+.035*np.cos(31*t))
        else:
            wave=0
            for cent in (-7,-2,4,9):
                phi=ph*2**(cent/1200)+rng.random()*6.28+.12*np.sin(t*(25+rng.random()*6))
                wave+=sum(np.sin(phi*j)*a for j,a in enumerate([1,.45,.24,.17,.11,.085,.03],1))*.42
            wave*=np.sin(np.minimum(1,t/1.12)*np.pi*.5)**2*np.exp(-np.maximum(0,t-dur)*1.95)
        score[start:start+len(t)]+=wave[:,None]*amp*np.sqrt([1-pan,pan])
    for b,ch in enumerate(chords):
        base=b*6
        for i in (0,1,3):
            voice(base,ch[i],6.1,[.168,.096,0,.066][i],'bow',[.32,.68,.48,.5][i])
        order=([1,3,4,2,5,4],[0,2,4,3,4,2],[2,4,5,3,4,2],[1,4,3,2,5,3])[b%4]
        for j,key in enumerate(order):
            if j not in (0,3) and rng.random() < (.25 if road else .39): continue
            voice(base+j,ch[key]+(12 if key<=1 else 0),3.8,(.24 if j in (0,3) else .145)*rng.uniform(.77,1.08),'harp',.27+rng.random()*.42)
        if b in airs:
            for tick,n,d in airs[b]:voice(base+tick,n,d,.139,'pipe',.58)
    wet=np.zeros_like(score)
    for ch in range(2):
        t=np.arange(3*SR)/SR
        ir=sosfilt(butter(2,4600,fs=SR,output='sos'),rng.normal(0,1,len(t)))*np.exp(-t*2.55)
        ir[:1120]=0
        ir/=np.linalg.norm(ir)
        wet[:,ch]=fftconvolve(score[:,ch],ir)[:len(score)]
    mix=.75*score+.36*wet
    mix[:len(mix)-length]+=mix[length:]
    mix=mix[:length]
    mix=np.tanh(mix*(.136/np.std(mix)))
    print(name,round(duration,2),'s, peak',round(abs(mix).max(),3))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libvorbis','-q:a','2',str(root/(name+'.ogg'))],input=mix.astype('<f4').tobytes(),check=True)
render('hearthsong',56,[D,D,C,G,D,F,C,S,D,F,G,G,A,C,D,D,F,C,G,A,F,G,S,D,D,C,G,F,E,S,D,D],{
    1:[(3,69,2),(5,72,.9)],2:[(0,74,3.9),(4,72,1.5)],3:[(0,71,2),(2,67,3)],4:[(0,65,4.5)],
    8:[(1,62,2),(3,65,2.4)],9:[(0,69,4.5)],10:[(0,67,2),(2,69,1),(3,71,2.6)],
    11:[(0,74,4.8)],12:[(1,72,2),(3,69,2)],13:[(0,67,3.9),(4,64,1.5)],14:[(0,62,5)],
    19:[(2,69,2),(4,72,1.6)],20:[(0,77,3.6),(4,76,1.5)],21:[(0,74,3.2),(4,71,1.4)],
    22:[(0,69,3.2),(4,67,1.6)],23:[(0,65,4)],27:[(3,69,2.5)],28:[(0,67,2),(2,64,3)],29:[(0,62,3),(3,64,2)],30:[(0,62,5)]},False)
render('oldroad',65,[D,F,B,C,D,A,G,S,D,C,F,G,A,C,D,D,B,F,C,C,G,D,A,S,D,C,B,F,G,A,D,D],{
    0:[(0,74,2.5),(3,69,2)],1:[(0,72,2),(2,69,3)],2:[(0,65,3),(3,62,2)],3:[(0,64,4.4)],
    5:[(3,64,2),(5,69,.8)],6:[(0,67,2),(2,71,1),(3,74,2)],7:[(0,76,3),(3,74,2.5)],
    8:[(0,69,4)],13:[(0,72,4.5)],14:[(0,69,3),(3,65,1.5)],15:[(0,62,4)],
    17:[(2,69,2),(4,72,1.5)],18:[(0,76,3.5),(4,74,1.5)],19:[(0,72,4.5)],
    20:[(0,71,2),(3,67,2)],21:[(0,69,3),(4,65,1.5)],22:[(0,64,4)],23:[(0,62,3)],
    26:[(0,65,2),(2,69,1),(3,70,2.3)],27:[(0,72,3),(3,69,2)],28:[(1,67,3)],29:[(0,64,3),(3,69,2.7)],30:[(0,62,4)]},True)
