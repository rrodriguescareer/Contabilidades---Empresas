import './apoio/ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { configuration } = await import('../lib/public-config.ts');
const { COOKIE, opcoesDoCookie } = await import('../lib/sessao-cookie.ts');

const com = (valor, ver) => {
  const antes = process.env.DATABASE_URL;
  if (valor === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = valor;
  try { ver(configuration()); } finally { if (antes === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = antes; }
};
test('sem DATABASE_URL a aplicação sabe que não tem base', () => com(undefined, (c) => assert.equal(c, false)));
test('só um endereço de PostgreSQL conta', () => {
  com('postgres://rr_app:x@base:5432/rr', (c) => assert.equal(c, true));
  com('postgresql://rr_app:x@base/rr', (c) => assert.equal(c, true));
  com('https://exemplo.pt', (c) => assert.equal(c, false));
});
test('o cookie da sessão não é lido por scripts nem enviado por outros sites', () => {
  const o = opcoesDoCookie('localhost:3000');
  assert.equal(o.httpOnly, true); assert.equal(o.sameSite, 'lax'); assert.equal(o.path, '/');
  assert.equal(o.domain, undefined);
  assert.match(COOKIE, /rr_/);
});
test('a sessão é a mesma no IRS e no portal, e só debaixo de rr-contabilidade.com', async () => {
  const { dominioDoCookie } = await import('../lib/sessao-cookie.ts');
  assert.equal(dominioDoCookie('portal.rr-contabilidade.com'), '.rr-contabilidade.com');
  assert.equal(dominioDoCookie('irs.rr-contabilidade.com:443'), '.rr-contabilidade.com');
  assert.equal(dominioDoCookie('rr-contabilidade.com.evil.pt'), undefined);
  assert.equal(dominioDoCookie('localhost:3003'), undefined);
});
