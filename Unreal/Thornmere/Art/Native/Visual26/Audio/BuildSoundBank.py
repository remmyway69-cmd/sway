"""Thornmere's original acoustic sketches. Run with Python 3; no sample files or packages required."""
import math
import random
import struct
import wave
from array import array
from pathlib import Path

TAU = math.tau
S = math.sin
E = math.exp
RATE = 32000
RNG = random.Random(26)
HERE = Path(__file__).resolve().parent
CUES = ('Build', 'Complete', 'Gather', 'Sword', 'Bow', 'Raid',
        'Win', 'Loss', 'Muster', 'Order', 'Day', 'StepGrass', 'StepRun', 'Trade', 'Hurt', 'Ambience')


def silence(seconds):
    return array('f', [0.0]) * round(seconds * RATE)


def layer(track, start, seconds, shape, gain):
    pos = round(start * RATE)
    size = min(round(seconds * RATE), len(track) - pos)
    for i in range(size):
        t = i / RATE
        track[pos + i] += gain * shape(t) * min(1.0, (size-i-1)/(RATE*.009))


def burst(track, start, seconds, gain, low, high, peak, decay):
    """One band of turbulent air or material fracture. Limit bandwidth before mixing."""
    a = 1 - E(-TAU*high/RATE)
    b = 1 - E(-TAU*low/RATE)
    hi = lo = 0.
    def hiss(t):
        nonlocal hi,lo
        hi += a * (RNG.uniform(-1,1) - hi)
        lo += b * (hi - lo)
        return (hi-lo)*min(1., t/peak)**1.45 * E(-max(0,t-peak)/decay)
    layer(track,start,seconds,hiss,gain)


def modes(track, start, root, gain, decay, harmonics):
    """Individually damped resonances with a finite attack."""
    for ratio, level, sustain in harmonics:
        hz, life = root * ratio, sustain * decay
        phase = RNG.random()*TAU
        layer(track,start,min(life*7,3.5),
              lambda t: S(phase+TAU*hz*t)*E(-t/life)*(1-E(-t*1900)),gain*level)


def hammer(track, start, hz, gain):
    burst(track,start,.085,gain*1.73,600,6900,.0008,.012)
    burst(track,start,.12,gain*.85,90,1900,.0012,.021)
    modes(track,start,hz,gain,.055,
          ((.52,.29,1.04),(1,.58,.64),(1.68,.31,.58),(3.25,.31,.41),(7.41,.16,.39)))


def bronze(track, start, hz, gain, decay=.48):
    burst(track,start,.07,gain*.4,900,8400,.0015,.005)
    modes(track,start,hz,gain,decay,((.5,.21,1.05),(1,.48,.86),(1.005,.21,.8),
          (1.196,.18,.47),(1.5,.14,.61),(2,.25,.45),(2.73,.14,.27),(3.76,.085,.18)))


def lute(track,start,hz,gain):
    burst(track,start,.05,gain*.48,1000,8500,.001,.010)
    modes(track,start,hz,gain,.32,((1,.68,1),(2.003,.22,.62),(3.011,.28,.43),
                                   (4.018,.085,.8),(5.022,.09,.25),(7.035,.081,.17)))


def horn(track,start,hz,gain,length):
    """A restrained hunting horn with lip swell, onset scoop and breath."""
    burst(track,start,length,.083*gain,400,1800,.05,length*.42)
    def note(t):
        edge = max(0.,length-t)
        env = (1-E(-t*24))*min(1.,edge/(length*.28))**1.4
        phi = TAU*hz*(t+.00083*E(-t*35))+.036*S(TAU*4.3*t)+.048*S(TAU*1.7*t)
        brass = .6*S(phi)+.33*S(2*phi+.08)+.21*S(3*phi)+.12*S(4*phi)+.085*S(5*phi+.13)
        return env*(.53*brass+.26*math.tanh(brass*2.3)+.097*S(6*phi)+.055*S(7*phi))*(.93+.045*S(TAU*3.9*t))
    layer(track,start,length,note,gain)


def effect(name):
    durations = {'StepGrass':.35,'StepRun':.29,'Trade':1.24,'Hurt':.56,'Order':.34,'Build':.77,'Gather':.96,'Complete':2.3,'Sword':.98,'Bow':.82,
                 'Day':2.58,'Raid':2.94,'Win':4.32,'Loss':4.66,'Muster':1.2}
    mix = silence(durations[name])
    if name in ('StepGrass', 'StepRun'):
        fast = name == 'StepRun'
        heel = .012 if fast else .026
        toe = heel + (.047 if fast else .084)
        # Grasses sweep against leather before the heel lands. Brief, sparse
        # high-frequency crackles avoid a continuous spray of white noise.
        burst(mix,.001,.23,.32,620,3750,heel+.024,.072)
        burst(mix,heel,.16,.86 if fast else .68,61,590,.011,.026 if fast else .038)
        burst(mix,toe,.18,.49,320,2370,.018,.044)
        for j in range(13):
            start = RNG.triangular(.002,.188,heel+.018)
            burst(mix,start,.046,RNG.uniform(.035,.126),1150,6150,.004,RNG.uniform(.004,.016))
        def sole(t):
            freq = 93 if fast else 122
            return S(TAU*(freq*t+.82*(1-E(-t*49))))*(1-E(-t*295))*E(-t*38)
        layer(mix,heel,.155,sole,.55 if fast else .32)
        if fast:
            modes(mix,.116,1774,.035,.016,((1,.34,1.4),(1.53,.22,.9),(2.31,.17,.66)))
    elif name == 'Trade':
        # A cart wheel strains over cobbles, then a small purse hits the table.
        for t,hz in ((.002,133),(.111,169),(.226,112),(.348,162)):
            hammer(mix,t,hz,.30)
        burst(mix,.008,.42,.54,69,670,.078,.21)
        def creak(t):
            phase=TAU*(368*t+42*t*t)+1.4*S(57*t)+.16*S(432*t)
            return (S(phase)+.23*S(phase*2.03)+.19*S(phase*3))*S(math.pi*t/.226)**2
        layer(mix,.027,.226,creak,.056)
        hammer(mix,.431,212,.63)
        burst(mix,.43,.28,.42,770,4600,.03,.048)
        for t,hz,gain in ((.439,1973,.38),(.504,2431,.32),(.566,2098,.29),
                          (.66,2858,.23),(.756,2414,.16),(.817,2230,.095)):
            modes(mix,t,hz,gain,.085,((.48,.27,.93),(1,.45,1.21),(1.52,.28,.87),
                     (1.56,.17,.77),(2.23,.11,.45),(3.74,.052,.29)))
            burst(mix,t,.016,gain*.65,1820,9200,.0013,.003)
    elif name == 'Hurt':
        # A damped body impact under a cloth scuff and a short exhalation.
        burst(mix,.002,.124,.91,94,1590,.003,.022)
        burst(mix,.012,.18,1.12,46,433,.009,.048)
        layer(mix,.004,.19,lambda t: S(TAU*(71*t+1.02*(1-E(-t*55))))*
              (1-E(-t*760))*E(-t*27),.69)
        burst(mix,.028,.203,.31,510,3580,.028,.058)
        burst(mix,.061,.42,.37,290,1380,.081,.061)
        burst(mix,.064,.35,.14,1870,4020,.069,.066)
    elif name == 'Build':
        hammer(mix,.016,171,.84)
        hammer(mix,.197,231,.62)
        hammer(mix,.439,188,.98)
        burst(mix,.473,.23,.24,210,4900,.011,.049)
    elif name == 'Gather':
        for i in range(12):
            burst(mix,RNG.uniform(.003,.44),.14,RNG.uniform(.04,.22),870,6500,.009,.035)
        hammer(mix,.31,143,.68)
        hammer(mix,.534,200,.46)
        burst(mix,.54,.34,.38,180,2300,.03,.081)
    elif name == 'Sword':
        burst(mix,.001,.31,1.02,320,2300,.107,.046)
        burst(mix,.061,.18,.40,1800,8700,.067,.038)
        burst(mix,.166,.083,1.16,900,11100,.0011,.014)
        modes(mix,.166,831.,.55,.21,((.4,.42,.42),(1,.26,.76),(1.64,.38,.81),
              (2.31,.33,.96),(2.348,.28,.77),(3.96,.33,.62),(6.213,.14,.32),(8.38,.074,.18)))
    elif name == 'Bow':
        burst(mix,.001,.095,.76,830,8300,.0017,.013)
        burst(mix,.03,.33,.47,320,3600,.086,.079)
        for partial in range(1,7):
            layer(mix,.002,.43,lambda t: E(-t*(12+partial*1.3))*
                  S(partial*TAU*(243*t+.22*(1-E(-t*46)))+.06*S(260*t))*
                  (1-E(-t*1200)),.21/partial)
        layer(mix,.05,.26,lambda t: S(TAU*(1720*t-1100*t*t))*
              S(math.pi*t/.26)**2,.028)
        hammer(mix,.407,116,.31)
    elif name == 'Order':
        hammer(mix,.001,364,.42)
        modes(mix,.049,684,.18,.062,((1,.77,.78),(2.9,.22,.45)))
    elif name == 'Muster':
        hammer(mix,.006,163,.6)
        for t,h in ((.084,1048),(.128,1652),(.21,1312)):
            bronze(mix,t,h,.25,.12)
        horn(mix,.216,293.66,.40,.56)
    elif name == 'Complete':
        hammer(mix,.014,266,.42)
        for i,f in enumerate((392,493.88,587.33)):
            lute(mix,.075+.091*i,f,.56)
        bronze(mix,.256,784,.33,.48)
    elif name == 'Day':
        bronze(mix,.02,392,.7,.56)
        bronze(mix,.67,587.33,.62,.47)
    elif name == 'Raid':
        for start,hz,duration in ((.02,146.83,.56),(.65,146.83,.48),(1.14,196,1.37)):
            horn(mix,start,hz,.85,duration)
            horn(mix,start+.027,hz*.993,.46,duration*.97)
        for t in (.005,.325,.64,.96,1.13):
            hammer(mix,t,94,.58)
    elif name == 'Win':
        for i,hz in enumerate((196,293.66,392,493.88,587.33,784)):
            lute(mix,.02+i*.225,hz,.68)
        for i,hz in enumerate((293.66,392,493.88,587.33)):
            horn(mix,.04+.447*i,hz,.54,.45 if i<3 else 1.32)
        horn(mix,1.4,392,.32,1.31)
        bronze(mix,1.436,784,.49,.63)
        bronze(mix,1.88,587.33,.34,.59)
    elif name == 'Loss':
        for i,hz in enumerate((293.66,261.63,233.08,196)):
            lute(mix,.015+i*.57,hz,.39)
            horn(mix,.09+i*.57,hz*.5,.30,.523 if i<3 else 1.46)
        bronze(mix,.03,392,.65,.83)
        bronze(mix,1.79,293.66,.47,.94)
    # Short exterior reflections, with a longer hillside response for horns.
    for offset, amount in ((.033,.084),(.057,.064),(.129,.133 if name in ('Raid','Win','Loss') else .032)):
        n=round(offset*RATE)
        for i in range(n,len(mix)):
            mix[i] += amount*mix[i-n]
    # Short fade at both boundaries.
    for i in range(round(.022*RATE)):
        mix[-i-1] *= i/(.022*RATE)
        if i < 18: mix[i]*=i/18
    return [mix]


def ambience():
    """A stereo 24-second loop. The last 1.5 seconds crossfade into the head."""
    n = round(24*RATE)
    fade = round(1.5*RATE)
    sides = [silence(25.5),silence(25.5)]
    for channel, side in enumerate(sides):
        # Independent low wind and high water on the two banks.
        drift = [(.76+.13*S(TAU*i/240 + channel*.8)+.18*S(TAU*i/89)) for i in range(256)]
        low = high = water = 0.
        for i in range(len(side)):
            x = RNG.uniform(-1.,1.)
            high += .106*(x-high)
            low += .017*(high-low)
            water += .52*(x-water)
            j,r = divmod(i,RATE//10)
            gust = drift[j] + (drift[j+1]-drift[j])*r/(RATE//10)
            side[i] = .33*(high-low)*gust**2 + (.009 + channel*.005)*(water-high)
        for _ in range(61):
            burst(side,RNG.uniform(.06,24),.65,RNG.uniform(.009,.042),1700,7250,
                  RNG.uniform(.023,.16),RNG.uniform(.059,.193))
        for t in (3.45,3.75,4.22,17.8,18.27):
            hammer(side,t+channel*.001,170+RNG.randrange(38),.018+.014*channel)
    for start,hz,pan,notes in ((1.89,2170,.26,3),(6.93,2840,.85,2),(12.54,1870,.15,4),
                                (14.65,2540,.73,2),(21.86,2060,.37,3)):
        for j in range(notes):
            f=hz*(1.+RNG.uniform(-.092,.138))
            duration=RNG.uniform(.111,.237)
            glide = RNG.uniform(-.32,.218)
            def call(t):
                u = t/duration
                phase=TAU*f*(t+glide*u*t*.5)+1.05*S(TAU*19*t)
                return S(math.pi*u)**2 * (S(phase)+.078*S(2*phase))
            gain=RNG.uniform(.057,.088)
            for k,side in enumerate(sides):
                layer(side,start+k*.00013,duration,call,gain*(.33+.67*(pan if k else 1-pan)))
            start+=duration+RNG.uniform(.041,.17)
    for a in sides:
        for i in range(fade):
            u=i/fade
            a[i]=a[n+i]*math.cos(math.pi*.5*u)+a[i]*S(math.pi*.5*u)
        del a[n:]
    return sides


def generate(directory=HERE, requested=CUES):
    RNG.seed(26)
    for name in CUES:
        if name not in requested: continue
        RNG.seed('Thornmere/26/'+name)
        tracks=ambience() if name=='Ambience' else effect(name)
        peak=max(max(abs(min(a)),max(a)) for a in tracks)
        assert peak > .001
        frames=array('h')
        scale = 25300./peak
        for group in zip(*tracks):
            frames.extend(round(x*scale) for x in group)
        if struct.pack('=H',1) != struct.pack('<H',1):
            frames.byteswap()
        with wave.open(str(Path(directory)/('TM26_'+name+'.wav')), 'wb') as file:
            file.setparams((len(tracks),2,RATE,0,'NONE','not compressed'))
            file.writeframes(frames.tobytes())


if __name__ == '__main__':
    generate()
