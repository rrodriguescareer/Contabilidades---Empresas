import { NextResponse, type NextRequest } from 'next/server';
import { renovarSessao, sessaoDoCodigo } from './lib/bd';
import { configuration } from './lib/public-config';
import { COOKIE, acertarCookies } from './lib/sessao-cookie';

const EMPRESA = /^\/app\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/|$)/i;

/** A sessão do cookie, conferida na base. Se a base não responder, deixa-se
    seguir: a página trata do erro, em vez de se mandar a pessoa entrar de novo. */
async function lerSessao(pedido: NextRequest) {
  const codigo = pedido.cookies.get(COOKIE)?.value;
  if (!codigo) return { sessao: null, prolongar: null };
  try {
    const sessao = await sessaoDoCodigo(codigo);
    if (sessao?.renovar) await renovarSessao(sessao.id);
    return { sessao, prolongar: sessao?.renovar ? codigo : null };
  } catch (e) {
    console.error(JSON.stringify({ event: 'rr_proxy_sessao', erro: String((e as Error)?.message || e) }));
    return { sessao: undefined, prolongar: null };
  }
}

export async function proxy(request: NextRequest) {
  if (!configuration()) return NextResponse.next({ request });
  // Quem autoriza mesmo é o portal_empresas, com as regras da base de dados.
  const { sessao, prolongar } = await lerSessao(request);

  // Na entrada: com a sessão de outra plataforma já ativa, segue direto.
  // (Com um erro na entrada — conta bloqueada, sem acesso — fica-se nela.)
  if (request.nextUrl.pathname === '/entrar') {
    if (!sessao || request.nextUrl.searchParams.has('erro')) return acertarCookies(request, NextResponse.next({ request }), null);
    const pedido = request.nextUrl.searchParams.get('destino') || '';
    const seguir = request.nextUrl.clone();
    const [caminho, procura = ''] = (/^\/(?![\/\\])[^\\\s]*$/.test(pedido) ? pedido : '/app').split('?');
    seguir.pathname = caminho;
    seguir.search = procura;
    return acertarCookies(request, NextResponse.redirect(seguir), prolongar);
  }

  // Sem sessão, corta aqui, antes de a página começar a ser enviada.
  if (sessao === null) {
    const entrada = request.nextUrl.clone();
    const destino = request.nextUrl.pathname + request.nextUrl.search;
    entrada.pathname = '/entrar';
    entrada.search = '';
    if (destino && destino !== '/entrar') entrada.searchParams.set('destino', destino);
    const saida = NextResponse.redirect(entrada);
    saida.headers.set('Cache-Control', 'private, no-store');
    return acertarCookies(request, saida, null);
  }

  const response = NextResponse.next({ request });
  // A última empresa aberta, para a entrada seguinte ir direta a ela.
  const empresa = EMPRESA.exec(request.nextUrl.pathname)?.[1];
  if (empresa && request.cookies.get('rr_empresa')?.value !== empresa) {
    response.cookies.set('rr_empresa', empresa, { path: '/', maxAge: 365 * 24 * 60 * 60, sameSite: 'lax', httpOnly: true, secure: process.env.NODE_ENV === 'production' });
  }
  response.headers.set('Cache-Control', 'private, no-store');
  return acertarCookies(request, response, prolongar);
}
export const config = { matcher: ['/app', '/app/:path*', '/nova-password', '/sem-acesso', '/entrar', '/verificar', '/seguranca', '/seguranca/:path*', '/conta'] };
