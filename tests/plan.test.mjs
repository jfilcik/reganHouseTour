import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canMove, parsePlan, wallParts } from '../src/plan.ts'

const demo = JSON.parse(await readFile(new URL('../public/plans/demo.json', import.meta.url), 'utf8'))

test('demo revision validates and supports multiple floors', () => {
  const plan = parsePlan(demo)
  assert.equal(plan.units, 'm')
  assert.equal(plan.floors.length, 2)
})

test('door gaps permit movement but walls and windows block it', () => {
  const { walls } = parsePlan(demo).floors[0]
  assert.equal(canMove(6, 1.5, walls), true)
  assert.equal(canMove(6, 3, walls), false)
  assert.equal(canMove(2, 0, walls), false)
  const divider = walls.find(wall => wall.id === 'g-middle')
  assert.ok(wallParts(divider).some(part => part.bottom > 0 && part.start === 1))
})

test('invalid and overlapping openings are rejected', () => {
  const plan = structuredClone(demo)
  plan.floors[0].walls[0].openings[1].offset = 2
  assert.throws(() => parsePlan(plan), /opening/)
  plan.floors[0].walls[0].openings[1].offset = 20
  assert.throws(() => parsePlan(plan), /opening/)
})

test('duplicate IDs and unsafe model paths are rejected', () => {
  const plan = structuredClone(demo)
  plan.floors[0].rooms[1].id = plan.floors[0].rooms[0].id
  assert.throws(() => parsePlan(plan), /unique id/)
  plan.floors[0].rooms[1].id = 'unique'
  plan.floors[0].fixtures[0].model = 'https://example.com/model.glb'
  assert.throws(() => parsePlan(plan), /fixture/)
})
