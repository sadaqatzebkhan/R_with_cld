// lib/tree.js
// Everything here is derived on the fly from `fatherId` relationships in the
// people list, so admin edits are reflected immediately - nothing about the
// tree shape is hard-coded.

function byId(people) {
  const map = new Map();
  people.forEach((p) => map.set(p.id, p));
  return map;
}

function children(people, id) {
  return people
    .filter((p) => p.fatherId === id)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

function roots(people) {
  return people
    .filter((p) => !p.fatherId)
    .sort((a, b) => (a.generation || 0) - (b.generation || 0));
}

function buildNode(people, person) {
  return {
    id: person.id,
    fullName: person.fullName,
    generation: person.generation,
    branch: person.branch,
    subBranch: person.subBranch,
    status: person.status,
    verified: person.verified,
    photo: person.photo,
    children: children(people, person.id).map((c) => buildNode(people, c)),
  };
}

function fullTree(people) {
  return roots(people).map((r) => buildNode(people, r));
}

function ancestors(people, id) {
  const map = byId(people);
  const chain = [];
  let cur = map.get(id);
  if (!cur) return chain;
  while (cur.fatherId) {
    const father = map.get(cur.fatherId);
    if (!father) break;
    chain.push(father);
    cur = father;
  }
  return chain;
}

function descendants(people, id) {
  const result = [];
  const stack = [...children(people, id)];
  while (stack.length) {
    const node = stack.shift();
    result.push(node);
    stack.push(...children(people, node.id));
  }
  return result;
}

function siblings(people, id) {
  const map = byId(people);
  const person = map.get(id);
  if (!person || !person.fatherId) return [];
  return children(people, person.fatherId).filter((p) => p.id !== id);
}

module.exports = { children, roots, buildNode, fullTree, ancestors, descendants, siblings, byId };
