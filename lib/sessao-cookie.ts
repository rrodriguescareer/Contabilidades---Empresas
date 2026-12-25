import type { NextRequest, NextResponse } from 'next/server';
import { DIAS_DE_SESSAO, type Frasco } from './bd';
import { origemDoPedido } from './bd/origem';

/* O cookie da sessão, um só para o IRS e o portal Empresas.
 *
 * Em produção é do domínio .rr-contabilidade.com: quem entra num está dentro do
 * outro. Fora dele (no computador, por exemplo) fica só do próprio endereço.
 * Leva um código aleatório que nenhum script consegue ler. A gestão tem o seu
 * próprio cookie e não se mistura com este.
 *
 * Este ficheiro é igual no IRS e no portal Empresas. */

export const COOKIE = 'rr_sessao';
const DOMINIO = 'rr-contabilidade.com';
const VALIDADE = DIAS_DE_SESSAO * 86_400;

export function dominioDoCookie(host: string | null | undefined) {
  const h = (host || '').split(':')[0].toLowerCase();
  return h === DOMINIO || h.endsWith(`.${DOMINIO}`) ? `.${DOMINIO}` : undefined;
}
export function opcoesDoCookie(host: string | null | undefined, segundos = VALIDADE) {
  const dominio = dominioDoCookie(host);
  return { path: '/', sameSite: 'lax' as const, httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: segundos, ...(dominio ? { domain: dominio } : {}) };
}

type Cabecalhos = { get(nome: string): string | null };
type Loja = { get(nome: string): { value: string } | undefined; set(nome: string, valor: string, opcoes: object): unknown };

/** O cookie visto pelas páginas e ações do servidor. */
export function frascoDaPagina(loja: Loja, cabecalhos: Cabecalhos): Frasco {
  return {
    ler: () => loja.get(COOKIE)?.value,
    gravar: (codigo, segundos) => {
      try { loja.set(COOKIE, codigo, opcoesDoCookie(cabecalhos.get('host'), segundos)); }
      catch { /* a desenhar uma página não se escrevem cookies: trata o proxy */ }
    },
    ip: () => origemDoPedido(cabecalhos),
  };
}

/** No proxy: prolonga o cookie e apaga os do servidor antigo (sb-…). */
export function acertarCookies(pedido: NextRequest, resposta: NextResponse, prolongar: string | null) {
  if (prolongar) resposta.cookies.set(COOKIE, prolongar, opcoesDoCookie(pedido.headers.get('host')));
  for (const { name } of pedido.cookies.getAll()) {
    if (!name.startsWith('sb-')) continue;
    resposta.headers.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; Secure; SameSite=Lax`);
    resposta.headers.append('Set-Cookie', `${name}=; Path=/; Domain=.rr-contabilidade.com; Max-Age=0; Secure; SameSite=Lax`);
  }
  return resposta;
}
