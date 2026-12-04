import type { AgentEntity } from '../agents/types';
import { isPointInsideObstacle, segmentIntersectsObstacle } from './collision';

type Position = AgentEntity['position'];
type Walker = Pick<AgentEntity, 'id' | 'position'>;
export const CROWD_CLEARANCE = 0.44;
const WALL_CLEARANCE = 0.18;
const EPS = 1e-8;

// Local separation inspired by Yuka's SeparationBehavior. Original implementation,
// constrained to the existing office waypoint graph; no new runtime dependency.
export function steerAlongWaypoint(
  agent: Walker, target: Position, budget: number, neighbors: readonly Walker[],
): {position: Position; arrived: boolean} {
  const [x,y,z] = agent.position;
  const dx=target[0]-x, dz=target[2]-z;
  const dist=Math.hypot(dx,dz);
  const stay=():{position:Position;arrived:boolean}=>({position:[x,y,z],arrived:false});
  if(!Number.isFinite(dist)||!Number.isFinite(budget)||budget<=0)return stay();
  if(dist<EPS)return {position:[x,y,z],arrived:true};
  const step=Math.min(dist,budget);
  const ux=dx/dist, uz=dz/dist;
  const safe=(nx:number,nz:number):boolean=>{
    if(isPointInsideObstacle(nx,nz,WALL_CLEARANCE)
      ||segmentIntersectsObstacle(x,z,nx,nz,WALL_CLEARANCE))return false;
    const vx=nx-x,vz=nz-z,len2=vx*vx+vz*vz;
    for(const other of neighbors){
      if(other.id===agent.id)continue;
      const ox=other.position[0]-x,oz=other.position[2]-z;
      const before=Math.hypot(ox,oz);
      const projection=ox*vx+oz*vz;
      // If spawned/loaded overlapping, allow motion directly away to recover.
      if(before<CROWD_CLEARANCE&&projection<=0)continue;
      const t=Math.max(0,Math.min(1,projection/Math.max(EPS,len2)));
      if(Math.hypot(ox-t*vx,oz-t*vz)<CROWD_CLEARANCE-EPS)return false;
    }
    return true;
  };
  // Prefer the original waypoint path. Try smaller forward steps and right/left
  // sidesteps only when blocked. Never teleport or consume the waypoint early.
  for(const fraction of [1,0.5,0.25]){
    const length=step*fraction;
    for(const angle of [0,Math.PI/6,-Math.PI/6,Math.PI/3,-Math.PI/3]){
      const c=Math.cos(angle),s=Math.sin(angle);
      const nx=x+length*(ux*c-uz*s),nz=z+length*(ux*s+uz*c);
      if(Math.hypot(target[0]-nx,target[2]-nz)>=dist-EPS||!safe(nx,nz))continue;
      const arrived=angle===0&&Math.abs(length-dist)<EPS;
      return {position:arrived?[target[0],y,target[2]]:[nx,y,nz],arrived};
    }
  }
  return stay();
}
