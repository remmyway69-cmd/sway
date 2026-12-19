"""Offline validation of the original V26 native sound bank."""
import ast, math, re, runpy, sys, wave
from array import array
from pathlib import Path

root = Path(__file__).resolve().parents[1]
audio = root/'Art/Native/Visual26/Audio'
bank = runpy.run_path(str(audio/'BuildSoundBank.py'))
native = (root/'Source/Thornmere/Native/TMNativeSound.cpp').read_text()
assert set(re.findall(r'\{TEXT\("([A-Za-z]+)"\),',native)) == set(bank['CUES'])
ast.parse((root/'Editor/RepairNativeAudio26.py').read_text())
for cue in bank['CUES']:
    with wave.open(str(audio/('TM26_'+cue+'.wav'))) as clip:
        assert clip.getsampwidth()==2 and clip.getframerate()==32000
        channels = clip.getnchannels()
        assert channels==(2 if cue=='Ambience' else 1)
        frames=clip.getnframes()
        data=array('h',clip.readframes(frames))
        if sys.byteorder=='big': data.byteswap()
        assert len(data)==channels*frames and frames>5000
        peak=max(abs(min(data)),max(data))
        rms=math.sqrt(sum(x*x for x in data)/len(data))
        assert 300<rms<20000 and 10000<peak<30000,(cue,rms,peak)
        if channels==1:
            assert data[0]==0 and data[-1]==0
        else:
            for channel in range(channels):
                signal = data[channel::channels]
                joint = abs(signal[0]-signal[-1])
                assert joint < max(abs(a-b) for a,b in zip(signal,signal[1:]))
        print(f'{cue:10} {frames/32000:5.2f}s  peak {peak:5}  RMS {rms:.0f}')
print('Audio bank ready for native import.')
