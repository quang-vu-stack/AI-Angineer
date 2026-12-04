import type { IMemorySystem, MemoryRecord } from './interfaces';

/** Bounded per-agent index; preserves the existing save format and global insertion order. */
export class AgentMemory implements IMemorySystem {
  private records = new Map<string, MemoryRecord>();
  private byAgent = new Map<string, string[]>();
  private sequence = 0n;

  private append(record: MemoryRecord): void {
    const ids = this.byAgent.get(record.agentId) ?? [];
    ids.push(record.id);
    this.byAgent.set(record.agentId, ids);
    this.records.set(record.id, record);
    if (ids.length > 100) this.records.delete(ids.shift()!);
  }

  addMemory(input: Omit<MemoryRecord, 'id'>): MemoryRecord {
    const record: MemoryRecord = {...input, importance: Math.max(1, Math.min(10, input.importance)), id: 'mem-' + (++this.sequence)};
    this.append(structuredClone(record));
    return structuredClone(record);
  }

  getRecentMemories(agentId: string, limit = 10): MemoryRecord[] {
    const ids = this.byAgent.get(agentId) ?? [];
    const count = Math.min(ids.length, Math.max(0, Math.floor(limit)));
    return structuredClone(ids.slice(ids.length - count).reverse().map(id => this.records.get(id)!));
  }

  clearAgentMemories(agentId: string): void {
    for (const id of this.byAgent.get(agentId) ?? []) this.records.delete(id);
    this.byAgent.delete(agentId);
  }

  exportAll(): MemoryRecord[] { return structuredClone([...this.records.values()]); }

  importAll(records: MemoryRecord[]): void {
    const counts = new Map<string, number>();
    const ids = new Set<string>();
    const retained: MemoryRecord[] = [];
    let highest = 0n;
    for (let index = records.length - 1; index >= 0; index--) {
      const record = records[index];
      const sequence = /^mem-(\d+)$/.exec(record.id);
      if (sequence) {
        const value = BigInt(sequence[1]);
        if (value > highest) highest = value;
      }
      const count = counts.get(record.agentId) ?? 0;
      if (count >= 100 || ids.has(record.id)) continue;
      retained.push(structuredClone(record));
      counts.set(record.agentId, count + 1);
      ids.add(record.id);
    }
    this.records.clear();
    this.byAgent.clear();
    for (const record of retained.reverse()) this.append(record);
    this.sequence = highest;
  }
}
