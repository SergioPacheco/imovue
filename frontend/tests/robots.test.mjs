import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { isCrawlAllowed } from '../scripts/robots-policy.mjs'
const robots = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')
test('map crawler can read noindex on clean and public filtered URLs', () => {
  for (const url of ['/mapa','/mapa?uf=SC&cidade=Florianopolis','/mapa?uf=SC&precoMax=300000&sort=precoVenda,asc','/mapa?uf=SC&descontoMin=40&scoreMin=80']) assert.equal(isCrawlAllowed(robots,url),true,url)
})
test('catalog permutations and raw datasets remain excluded from crawling', () => {
  for (const url of ['/imoveis?uf=SC&cidade=Florianopolis','/imoveis?sort=precoVenda,asc','/data/SC.json','/dashboard','/favoritos']) assert.equal(isCrawlAllowed(robots,url),false,url)
  assert.equal(isCrawlAllowed(robots,'/estado/sc/florianopolis'),true)
})
