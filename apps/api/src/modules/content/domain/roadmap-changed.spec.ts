import { roadmapChanged } from './roadmap-changed';

const map = {
  lanes: [{ id: 'devops', title: 'DevOps', summary: null }],
  nodes: [{ id: 'a', lane: 'devops', row: 0 }],
  edges: [],
};

describe('roadmapChanged', () => {
  it('is false for the same map with keys in another order (JSONB)', () => {
    const fromDb = {
      edges: [],
      nodes: [{ row: 0, lane: 'devops', id: 'a' }],
      lanes: [{ summary: null, title: 'DevOps', id: 'devops' }],
    };
    expect(roadmapChanged(map, fromDb)).toBe(false);
  });

  it('is true when a value or the order of nodes changes', () => {
    expect(roadmapChanged(map, { ...map, nodes: [{ id: 'a', lane: 'devops', row: 1 }] })).toBe(
      true,
    );
    const two = { ...map, nodes: [...map.nodes, { id: 'b', lane: 'devops', row: 1 }] };
    expect(roadmapChanged(two, { ...two, nodes: [...two.nodes].reverse() })).toBe(true);
  });

  it('treats a missing map like null: the first map is a change, none and none is not', () => {
    expect(roadmapChanged(map, null)).toBe(true);
    expect(roadmapChanged(null, undefined)).toBe(false);
  });
});
