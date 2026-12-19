'use strict';
const assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),q=require('../Content/Valley/quicknet17.js');
const code='C-12345678901234567890',pvp='P-ABCDEF12345678901234';
assert.equal(q.quickRoom17(code).mode,'coop');assert.equal(q.quickRoom17(pvp).mode,'duel');assert(!q.quickRoom17('X-123'));
const link=q.quickLink17(pvp,'duel','https://example.net/game/?menu=1&v=16');
assert.equal(q.quickRoom17('<'+link+'>').code,pvp);assert(link.includes('online=pvp')&&link.includes('v=19')&&!link.includes('menu='));
const conn=new EventEmitter();conn.open=true;conn.dataChannel={bufferedAmount:0};conn.send=x=>conn.sent=x;conn.close=()=>conn.emit('close');
const a=q.quickAdapter17(conn),msgs=[];let opens=0,closes=0;
conn.emit('data','early');a.onopen=()=>opens++;a.onmessage=e=>msgs.push(e.data);a.onclose=()=>closes++;
a.start();a.start();conn.emit('data','later');conn.emit('data',{});conn.emit('data','x'.repeat(30001));
assert.equal(opens,1);assert.deepEqual(msgs,['early','later']);a.send('hello');assert.equal(conn.sent,'hello');a.close();assert.equal(closes,1);
console.log('PASS · separate private co-op/PvP codes and shared links, queued and ordered adapter messages, packet bounds and close.')
