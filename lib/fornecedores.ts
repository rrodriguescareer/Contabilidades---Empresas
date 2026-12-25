import 'server-only';

/* Entrar com o Google ou a Apple. Os botões «Continuar com» só aparecem para
   os fornecedores ligados. Nenhum está: falta registar a aplicação em cada um
   e guardar aqui as credenciais. */
export type Fornecedor = 'google' | 'apple';

export async function fornecedoresAtivos(): Promise<Fornecedor[]> {
  return [];
}
