import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AgentMemory } from '../../src/ai/agentMemory';
import { recallRelevant } from '../../src/ai/decisionPlanner';
import type { MemoryRecord, SimulationSnapshot } from '../../src/ai/interfaces';

test('40 agent memory workload is bounded and isolated; save/load is compatible',()=>{
  const memory=new AgentMemory();
  for(let i=0;i<120;i++) for(let a=0;a<40;a++) memory.addMemory({
    agentId:'agent-'+a,day:1,timestampSimMinutes:i,kind:'conversation',summary:'event-'+i,importance:5
  });
  const saved=memory.exportAll();
  assert.equal(saved.length,4000);
  for(let a=0;a<40;a++){
    const own=memory.getRecentMemories('agent-'+a,200);
    assert.equal(own.length,100);
    assert.equal(own[0].summary,'event-119');
    assert.equal(own[99].summary,'event-20');
    assert.ok(own.every(m=>m.agentId==='agent-'+a));
  }
  const restored=new AgentMemory();
  restored.importAll(saved);
  assert.deepEqual(restored.exportAll(),saved);
  const read=restored.getRecentMemories('agent-0',1);
  read[0].summary='changed';
  assert.equal(restored.getRecentMemories('agent-0',1)[0].summary,'event-119');
  restored.clearAgentMemories('agent-0');
  assert.equal(restored.exportAll().length,3900);
  assert.equal(restored.addMemory({agentId:'agent-0',day:2,timestampSimMinutes:0,kind:'task',summary:'new',importance:5}).id,'mem-4801');
  assert.equal(restored.getRecentMemories('agent-1',0).length,0);
});

test('context recall ranks recent and important memories while excluding other agents',()=>{
  const snapshot:SimulationSnapshot={day:7,simMinutes:600,agents:[],activeMeetingRoomId:null};
  const seed:MemoryRecord={id:'old',agentId:'a',day:2,timestampSimMinutes:600,kind:'conversation',summary:'meeting',importance:5,relatedAgentIds:['b']};
  const fresh={...seed,id:'fresh',day:7};
  const important={...fresh,id:'important',importance:10};
  const foreign={...important,id:'foreign',agentId:'c'};
  const future={...important,id:'future',day:8};
  assert.deepEqual(recallRelevant('a',snapshot,[seed,fresh,important,foreign,future],{peerId:'b'}).map(m=>m.id),['important','fresh','old']);
});
