'use strict';
const $=id=>document.getElementById(id);
function readStorage16(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch(_){return fallback}}
function putStorage16(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch(_){alert('Browser storage is unavailable. Your changes could not be saved.');return false}}
let house16=identityClean13(readStorage16('thornmere.identity13',identityDefault13)),saved16=readStorage16('thornmere.5.realm.auto',null);
const sections16=['homeMenu','newMenu','identityMenu','settingsMenu'];
function show16(id){for(const section of sections16)$(section).hidden=section!==id;$(id).querySelector('button,a,input')?.focus()}
drawCrest13($('menuCrest'),house16);
if(saved16?.schema===3&&saved16.realm){
 $('continueLink').firstChild.textContent='Continue dynasty · Day '+(Number(saved16.day)||1)+' ';
}
$('newButton').onclick=()=>show16('newMenu');
$('identityButton').onclick=()=>show16('identityMenu');
$('settingsButton').onclick=()=>show16('settingsMenu');
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{show16('homeMenu');drawCrest13($('menuCrest'),house16)});
document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{
 if(saved16?.realm&&!confirm('Begin a fresh dynasty? The current autosave and spring checkpoint will be replaced.'))return;
 const field=$('mapSeedInput22'),value=field.value.trim(),seed=typeof parseMapSeed22==='function'?parseMapSeed22(value):null;
 if(value&&seed===null){field.setCustomValidity('Enter a whole number from 0 to 4294967295.');field.reportValidity();return}
 field.setCustomValidity('');
 location.href='./?mode=realm&v=23&start='+b.dataset.start+(seed===null?'':'&seed='+seed)
});
$('mapSeedInput22').oninput=()=> $('mapSeedInput22').setCustomValidity('');
$('rollSeed22').onclick=()=>{$('mapSeedInput22').value=String(randomMapSeed22());$('mapSeedInput22').setCustomValidity('')};
const form16=$('identityForm');
for(const [key,options] of Object.entries({crest:crestIcons13,outfit:lordOutfits13,skin:skinTones13,hair:['Brown','Black','Fair','Red','Grey','White','Shaved']})){
 options.forEach((option,i)=>form16.elements[key].add(new Option(option,i)));
}
for(const key of Object.keys(house16))form16.elements[key].value=house16[key];
function readHouse16(){const raw=Object.fromEntries(new FormData(form16));for(const k of ['crest','outfit','skin','hair'])raw[k]=Number(raw[k]);return identityClean13(raw)}
form16.oninput=()=>drawCrest13($('menuCrest'),readHouse16());
form16.onsubmit=e=>{e.preventDefault();const next=readHouse16();if(putStorage16('thornmere.identity13',next)){house16=next;putStorage16('thornmere.identityPending16',next);show16('homeMenu')}};
const prefs16=readStorage16('thornmere.sound',{}),sf16=$('settingsForm');
sf16.elements.volume.value=Math.round((typeof prefs16.volume==='number'?Math.min(1,Math.max(0,prefs16.volume)):.55)*100);
for(const key of ['music','nature','muted'])sf16.elements[key].checked=key==='muted'?!!prefs16[key]:prefs16[key]!==false;
sf16.onsubmit=e=>{e.preventDefault();if(putStorage16('thornmere.sound',{volume:Number(sf16.elements.volume.value)/100,music:sf16.elements.music.checked,nature:sf16.elements.nature.checked,muted:sf16.elements.muted.checked}))show16('homeMenu')};
document.addEventListener('keydown',e=>{if(e.key==='Escape')show16('homeMenu')});
