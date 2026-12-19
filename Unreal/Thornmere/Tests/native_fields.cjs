// Independent arithmetic proxy, not an Unreal test. Run with node Tests/native_fields.cjs.
function checkFields() {
    "use strict";
    let checks = 0;
    function check(ok, msg) {
        if (!ok) throw Error(msg);
        ++checks;
    }
    const clamp = x => Math.min(100, Math.max(0, x));
    const phase = day => Math.floor((day - 1) / 5) % 4;
    function mix(v) {
        v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
        v = Math.imul(v ^ (v >>> 15), 0x846ca68b);
        return (v ^ (v >>> 16)) >>> 0;
    }
    function sky(seed, day) {
        const p = phase(day);
        if ((day - 1) % 5 === 0) return ["Clear", "Dry", "Rain", "Frost"][p];
        const r = mix(seed ^ Math.imul(day, 0x9e3779b9)) % 100;
        if (p === 0) return r < 35 ? "Rain" : r < 50 ? "Mist" : "Clear";
        if (p === 1) return r < 45 ? "Dry" : r < 60 ? "Rain" : "Clear";
        if (p === 2) return r < 40 ? "Rain" : r < 65 ? "Mist" : "Clear";
        return r < 55 ? "Frost" : r < 75 ? "Mist" : "Clear";
    }
    const power = water => water < 35 ? 0 : water < 65 ? 1 : 2;
    // Double precision proxy. Only the starter clearing has bank=hill=0 by construction.
    function plot(seed, x, y, bank=0, hill=0) {
        const a = i => 2*Math.PI*(mix(seed ^ i) & 0xffffff)/16777215;
        const water = 50 + 25*Math.sin(.0012*x+.0008*y+a(1)) + 20*Math.cos(.0014*y-.0004*x+a(2)) + 25*bank-30*hill;
        const soil = 50 + 25*Math.sin(.0014*y+.0004*x+a(3)) + 20*Math.cos(.0013*x-.0005*y+a(4)) + 12*bank-25*hill;
        return [clamp(Math.round(soil)),clamp(Math.round(water))];
    }
    function food([soil,water], supply, seed, day) {
        const wetting = d => ({Rain:16,Mist:6,Dry:-18,Frost:-8,Clear:0})[sky(seed,d)];
        const m = clamp(water + wetting(day) + (day===1 ? 0 : wetting(day-1)/2));
        const factor = m < 30 ? -2 : m < 50 ? -1 : m < 65 ? 0 : m <= 85 ? 1 : -1;
        const soilDelta = soil < 35 ? -1 : soil >= 65 ? 1 : 0;
        return Math.max(phase(day)===3 ? 2 : 4,
            [7,7,8,3][phase(day)]+soilDelta+factor+(m<65 ? Math.min(supply,1-factor) : 0));
    }
    const sites = [[0,-750,850],[-1500,-300,550],[1500,-300,550],[-1150,1400,550],[600,1200,650]];
    const ring = [];
    for (let k=1; k<=10; ++k) for (let i=0; i<12; ++i) {
        const angle=(i+k*.35)*Math.PI/6;
        const x=600+340*k*Math.cos(angle), y=1200+340*k*Math.sin(angle);
        if (Math.hypot(x,y)>2400 || Math.hypot(x-600,y-1200)>2000) continue;
        if (sites.some(([a,b,r])=>Math.hypot(x-a,y-b)<220+r)) continue;
        ring.push([x,y]);
    }
    check(ring.length===14,"starter geometry changed");
    check([34,35,64,65].map(power).join()==="0,1,1,2","drilling boundaries");
    const supplyAt = (wells) => Math.max(0,...wells.map(([d,w,completion])=>
        d<=2000 && completion>=.999 ? power(w) : 0));
    check(supplyAt([[2000,35,1],[2001,85,1],[1000,90,.998]])===1,"reach or worksite");
    check(supplyAt([[1980,65,1],[1990,65,1]])===2,"stacking");
    check(supplyAt([])===0,"destroyed");
    const counts={Clear:0,Rain:0,Mist:0,Dry:0,Frost:0}, examples=[];
    let minWells=99, noStrong=0, benefit=0, extra=0, wetPenalty=0;
    const ranges = {D4:[99,0],D7:[99,0],D4Well:[99,0],D7Well:[99,0],winter:[99,0],other:[99,0]};
    function record(key,value) {
        const r=ranges[key]; r[0]=Math.min(r[0],value); r[1]=Math.max(r[1],value);
    }
    function early(seed, land, supply, posts=0) {
        let pop=8, stock=18;
        const out=[];
        for (let d=2; d<=7; ++d) {
            const harvest=land ? food(land,supply,seed,d) : 0;
            const consume=Math.max(2,Math.ceil(pop/4));
            stock=Math.min(80,Math.max(0,stock+harvest+3*posts+2-consume));
            if (d%2===0 && stock>=8 && pop<12) { ++pop; stock-=3; }
            if (d===4 || d===7) out.push(stock);
        }
        return out;
    }
    check(early(1,null,0).join()==="10,4","control");
    const seeds=[...Array.from({length:4096},(_,i)=>i+1),96143,438125,-301274,0,-2147483648,2147483647];
    for (const seed of seeds) {
        const land=plot(seed,600,1200);
        const wells=ring.map(([x,y])=>[Math.round(x),Math.round(y),plot(seed,x,y)[1]]).filter(w=>power(w[2]));
        minWells=Math.min(minWells,wells.length);
        if(!wells.some(w=>w[2]>=65)) ++noStrong;
        check(wells.length>0,"starter well seed "+seed);
        const use=power(wells[0][2]);
        const plain=early(seed,land,0), irrigated=early(seed,land,use);
        check(plain[0]>=22 && plain[1]>=28 && irrigated[0]>=plain[0] && irrigated[1]>=plain[1],"opening");
        record("D4",plain[0]);record("D7",plain[1]);
        record("D4Well",irrigated[0]);record("D7Well",irrigated[1]);
        const bank=plot(seed,600,1200,1), hill=plot(seed,600,1200,0,1);
        check(land.every((x,i)=>hill[i]<=x && bank[i]>=x),"bank and hill response");
        const neighbour=plot(seed,650,1200);
        check(land.every((x,i)=>Math.abs(x-neighbour[i])<=4),"0.5 m continuity");
        let yearGain=0;
        for (let day=1;day<=40;++day) {
            const s=sky(seed,day); ++counts[s];
            const dry=food(land,0,seed,day), weak=food(land,1,seed,day), strong=food(land,2,seed,day);
            const cold=phase(day)===3;
            record(cold?"winter":"other",dry);
            check(dry>=(cold?2:4) && dry<=weak && weak<=strong && strong<=dry+2 && strong<=(cold?5:10),"bounds");
            const saved=JSON.parse(JSON.stringify({seed,day,land,use}));
            check(s===sky(saved.seed,saved.day) && food(land,use,seed,day+1)===food(saved.land,saved.use,saved.seed,saved.day+1),"replay");
            if (day<=20) yearGain+=food(land,use,seed,day)-dry;
            if (s==="Rain" && dry<food([land[0],55],0,seed,day)) ++wetPenalty;
        }
        if(yearGain>0) ++benefit;
        extra+=yearGain;
        if ([1,42,96143,438125,-301274].includes(seed)) examples.push({seed,land,wells:wells.length,
            first:wells[0],strong:wells.find(w=>w[2]>=65)||null,plain,irrigated,yearGain,
            days:Array.from({length:10},(_,i)=>sky(seed,i+1)).join(" ")});
    }
    for (const count of Object.values(counts)) check(count>0,"weather coverage");
    check(wetPenalty>0,"wet sites vary");
    check(food([50,95],2,1,11)<food([50,60],0,1,11),"saturation");
    check(food([20,25],0,1,6)===4 && food([20,25],2,1,6)===6,"dry relief");
    check(40-12-8-14-6===0 && 12-8-2===2,"starter budget");
    const paid=(plots,civilians,posts)=>plots.slice(0,Math.floor(civilians/2)).reduce((a,b)=>a+b,0)+posts*3;
    check(paid([5,8],1,0)===0 && paid([5,8],3,0)===5 && paid([5,8],4,2)===19,"saved priority and attendance");
    check(early(1,[61,84],0,1)[0]===early(1,[61,84],0)[0]+9,"one post across three rolls");
    check(food([10,5],0,1,16)===2 && food([10,5],2,1,16)===2,"winter floor absorbs bonus");
    // First Watch skips days 2-3, defers arrivals and has no well.
    // Independent literal fixtures, including Day 4 moisture. The classic
    // stream is not seeded by sky(), so test both possible payouts.
    const cases = [
        [438125,44,43,"Rain","Clear",51,31],
        [73,80,52,"Clear","Rain",68,33],
        [1019,64,50,"Rain","Rain",74,32],
        [4109,46,88,"Rain","Rain",100,30],
        [87211,55,87,"Rain","Clear",95,30]
    ];
    const dawn = crop => 28-2*5 + 2*3 + crop + 2 - Math.ceil(8/4);
    check(dawn(8)===32 && dawn(10)===34,"classic no rain and rain");
    for(const [seed,soil,water,third,fourth,moist,expected] of cases) {
        const site=plot(seed,600,1200);
        check(site[0]===soil && site[1]===water,"fixture survey");
        check(sky(seed,3)===third && sky(seed,4)===fourth,"fixture sky");
        check(clamp(water+(third==="Rain"?8:0)+(fourth==="Rain"?16:0))===moist,"fixture moisture");
        check(dawn(food(site,0,seed,4))===expected,"fixture food "+seed);
    }
    // Model the existence gate before attempting record validation and staging.
    function choose(f,c,o,request="title") {
        const fields=request==="activeFields" || (request==="title" && f.length>0);
        const pair=fields ? f : request==="original" || request==="activeImport" || !c.length ? o : c;
        return pair.filter(x=>x && x.format===(fields?27161:2601) && (fields || !x.wells) && x.ok)
            .sort((a,b)=>b.revision-a.revision).find(x=>x.staged);
    }
    const old={format:2601,wells:0,ok:true,revision:123,staged:true};
    const copy={...old,revision:1}, now={format:27161,wells:1,ok:true,revision:3,staged:true};
    check(choose([now],[copy],[old])===now && choose([],[copy],[old])===copy && choose([],[],[old])===old,"priority");
    check(choose([now],[copy],[old],"classic")===copy && choose([now],[copy],[old],"original")===old,"title override");
    check(choose([now],[copy],[old],"activeClassic")===copy && !choose([],[copy],[old],"activeFields"),"active profile");
    check(choose([now],[copy],[old],"activeImport")===old,"stay on the imported source until saved");
    check(!choose([copy],[copy],[old]) && !choose([],[now],[old]) && !choose([],[],[now]),"wrong slots");
    check(!choose([null],[copy],[old]) && !choose([],[{...old,wells:1}],[old]),"reject damaged pair");
    check(choose([now,{...now,revision:4,staged:false}],[copy],[old])===now,"rollback");
    check(!choose([{...now,staged:false}],[copy],[old]),"staging cannot switch profiles");
    // Design-space check independent of the compiled HUD cursor harness.
    const screens=[[1280,720],[1920,1080],[1600,900],[3440,1440],[3840,2160],
        [1024,768],[2742,1222],[2560,1440],[800,600]];
    for(const [w,h] of screens) {
        const scale=Math.min(w/1440,h/850), mid=w/scale/2, height=h/scale;
        const left=i=>mid+(i===6?-562:-402+134*i);
        const target=(x,fields)=>Array.from({length:fields?7:6},(_,i)=>i)
            .findIndex(i=>x>=left(i) && x<left(i)+130);
        check(left(6)>0 && left(6)+130<mid-426,"Z clear of shelf");
        check(target(left(6)+65,false)===-1 && target(left(6)+65,true)===6,"Z gated");
        for(let i=0;i<7;++i) {
            const x=left(i);
            check(target(x,true)===i && target(x+129,true)===i && target(x+130,true)===-1,"open right edge");
            if(i<6) check(target(x+65,false)===i,"classic centre");
        }
        for(const offset of [226,189]) {
            const surveyTop=height-offset-62;
            check(surveyTop>178+186+4*26 && surveyTop+58<height-offset,"queue and cost clearance");
        }
    }
    const destination=(newerA,protectedSlot)=>protectedSlot==="A" ? "B" : protectedSlot==="B" ? "A" : newerA ? "B" : "A";
    check(destination(true,"B")==="A" && destination(false,"A")==="B","protect recovered partner");
    for (const speed of [0,.5,1,2,4]) {
        let day=5,t=.95,awards=0;
        for (let f=0;f<600;++f) {
            t+=Math.min(.1,1/60)*speed/180;
            if (t>=1) {t-=1; ++day; ++awards;}
            if (f===99) ({day,t}=JSON.parse(JSON.stringify({day,t})));
        }
        check(awards===(speed>=1?1:0) && day===5+awards,"scaled single rollover");
    }
    return {checks,cases,viewports:screens.length,seeds:seeds.length,ring:ring.length,minWells,noStrong,counts,ranges,
        benefit,meanGain:extra/seeds.length,examples};
}

console.log(JSON.stringify(checkFields(), null, 2));
