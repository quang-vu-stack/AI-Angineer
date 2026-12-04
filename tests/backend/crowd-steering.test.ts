import {test} from 'node:test';
import assert from 'node:assert/strict';
import {steerAlongWaypoint,CROWD_CLEARANCE} from '../../src/navigation/crowdSteering';
import {segmentIntersectsObstacle} from '../../src/navigation/collision';
import type {AgentEntity} from '../../src/agents/types';
type Position=AgentEntity['position'];
const walker=(id:string,x:number,z:number)=>({id,position:[x,0,z] as Position});

test('empty corridor preserves waypoint and movement budget',()=>{
 const a=walker('a',0,-4.9);
 const goal:Position=[2.5,0,-4.9];
 const step=steerAlongWaypoint(a,goal,0.5,[a]);
 assert.deepEqual(step.position,[0.5,0,-4.9]);
 assert.equal(step.arrived,false);
 assert.deepEqual(steerAlongWaypoint(a,goal,3,[a]),{position:goal,arrived:true});
});

test('walking agent cannot snap through an occupied goal or sweep through a peer',()=>{
 const a=walker('a',0,-4.9),b=walker('b',1,-4.9);
 const step=steerAlongWaypoint(a,b.position,2,[a,b]);
 assert.equal(step.arrived,false);
 assert.ok(Math.hypot(step.position[0]-b.position[0],step.position[2]-b.position[2])>=CROWD_CLEARANCE-1e-8);
 const crossing=steerAlongWaypoint(a,[2.5,0,-4.9],3,[a,b]);
 assert.equal(crossing.arrived,false);
});

test('solid wall prevents direct movement and overlapping agents may move apart',()=>{
 const a=walker('a',-4,-4.9);
 const goal:Position=[-4,0,-2.8];
 const step=steerAlongWaypoint(a,goal,4,[a]);
 assert.equal(step.arrived,false);
 assert.equal(segmentIntersectsObstacle(a.position[0],a.position[2],step.position[0],step.position[2],0.18),null);
 const x=walker('x',0,-4.9),y=walker('y',0.1,-4.9);
 const escape=steerAlongWaypoint(x,[-2,0,-4.9],0.5,[x,y]);
 assert.ok(escape.position[0]<0);
});

test('40 logical walkers: steps remain finite, bounded and do not enter peers',()=>{
 const agents=Array.from({length:40},(_,i)=>walker('a'+i,-16+(i%20)*1.5,i<20?-4.9:4.9));
 for(const a of agents){
  const start=[...a.position] as Position;
  const step=steerAlongWaypoint(a,[start[0]+0.7,0,start[2]],0.7,agents);
  assert.ok(step.position.every(Number.isFinite));
  assert.ok(Math.hypot(step.position[0]-start[0],step.position[2]-start[2])<=0.7+1e-8);
  for(const b of agents)if(a.id!==b.id)
   assert.ok(Math.hypot(step.position[0]-b.position[0],step.position[2]-b.position[2])>=CROWD_CLEARANCE-1e-8);
  a.position=step.position;
 }
});
